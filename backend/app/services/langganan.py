"""
Paket berlangganan, hak akses tiap paket, dan pembayaran lewat Midtrans Snap.

Alur bayar: POST /langganan/checkout membuat baris `pembayaran` (status menunggu) lalu meminta
halaman bayar ke Midtrans → user membayar di halaman Midtrans → Midtrans memanggil
POST /langganan/midtrans (webhook) → tanda tangan dicek → langganan diperpanjang.

Selama pembayaran belum dikonfigurasi (`Settings.berbayar_aktif` False), semua user diperlakukan
seperti Pro, jadi aplikasi tetap terbuka penuh seperti sebelum ada fitur berbayar.
"""

import hashlib
import hmac
import logging
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

import requests
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import Langganan, Pembayaran, User
from app.services.pembatas import HARI, Batas

log = logging.getLogger("gym.langganan")

URUTAN = ("gratis", "premium", "pro")


@dataclass(frozen=True)
class Paket:
    kode: str
    nama: str
    harga_bulan: int
    harga_tahun: int
    chat_per_hari: int
    kamera_semua: bool      # False = hanya gerakan di KAMERA_GRATIS
    menu_mingguan: bool     # jadwal makan & minum 7 hari + daftar belanja
    coach_suara: bool       # AI Coach bersuara saat cek form kamera
    fitur: tuple[str, ...]


PAKET: dict[str, Paket] = {
    "gratis": Paket(
        "gratis", "Gratis", 0, 0, 15, False, False, False,
        ("Katalog & peraga 2D/3D", "Catat latihan, quest, leveling", "Chat Buddy 15 pesan/hari",
         "Cek form kamera 3 gerakan", "Contoh jadwal makan hari ini"),
    ),
    "premium": Paket(
        "premium", "Premium", 39_000, 299_000, 150, True, True, False,
        ("Semua fitur Gratis", "Chat Buddy 150 pesan/hari", "Cek form kamera semua gerakan",
         "Jadwal makan & minum 7 hari", "Daftar belanja mingguan"),
    ),
    "pro": Paket(
        "pro", "Pro Coach", 79_000, 599_000, 300, True, True, True,
        ("Semua fitur Premium", "AI Coach suara: menyemangati & membenarkan gerakan saat latihan",
         "Chat Buddy 300 pesan/hari"),
    ),
}

# Gerakan yang bisa dicek kamera tanpa berlangganan (dicek juga di frontend).
KAMERA_GRATIS = ("Squat", "Push Up", "Plank")

CHECKOUT = Batas("checkout", 10, 3600)


class GagalBayar(Exception):
    """Pesan aman untuk ditampilkan ke user."""


def _sekarang() -> datetime:
    return datetime.now(timezone.utc)


def langganan_aktif(db: Session, user: User) -> Langganan | None:
    lg = db.get(Langganan, user.id)
    return lg if lg is not None and lg.berakhir > _sekarang() else None


def paket_user(db: Session, user: User) -> Paket:
    """Paket yang berlaku sekarang untuk user ini."""
    if not get_settings().berbayar_aktif or user.is_admin:
        return PAKET["pro"]
    lg = langganan_aktif(db, user)
    return PAKET[lg.paket] if lg else PAKET["gratis"]


def batas_chat_harian(paket: Paket) -> Batas:
    # Nama sama untuk semua paket: hitungan hari ini tetap berlanjut kalau user naik paket.
    return Batas("chat-hari", paket.chat_per_hari, HARI)


def harga(paket: str, periode: str) -> int:
    p = PAKET[paket]
    return p.harga_tahun if periode == "tahun" else p.harga_bulan


# --- Checkout -------------------------------------------------------------------------------------

def buat_pesanan(db: Session, user: User, paket: str, periode: str) -> Pembayaran:
    lg = langganan_aktif(db, user)
    if lg and URUTAN.index(lg.paket) > URUTAN.index(paket):
        raise GagalBayar(f"Paket {PAKET[lg.paket].nama}-mu masih aktif sampai {lg.berakhir:%d-%m-%Y}.")
    bayar = Pembayaran(
        order_id=f"GA-{_sekarang():%y%m%d}-{secrets.token_hex(6)}",
        user_id=user.id, paket=paket, periode=periode, jumlah=harga(paket, periode),
    )
    db.add(bayar)
    db.flush()
    return bayar


def halaman_bayar(bayar: Pembayaran) -> str:
    """Minta halaman bayar Snap ke Midtrans; mengembalikan URL tujuan user."""
    s = get_settings()
    if not s.midtrans_server_key:
        if s.uji_bayar:
            return f"/premium?uji={bayar.order_id}"
        raise GagalBayar("Pembayaran belum tersedia.")
    p = PAKET[bayar.paket]
    body = {
        "transaction_details": {"order_id": bayar.order_id, "gross_amount": bayar.jumlah},
        "item_details": [{
            "id": f"{bayar.paket}-{bayar.periode}", "price": bayar.jumlah, "quantity": 1,
            "name": f"Gym Assistant {p.nama} (1 {bayar.periode})",
        }],
        "callbacks": {"finish": f"{s.alamat_publik}/premium?bayar=selesai"},
        "expiry": {"unit": "hours", "duration": 24},
    }
    try:
        r = requests.post(s.midtrans_snap_url, json=body, auth=(s.midtrans_server_key, ""), timeout=15)
        r.raise_for_status()
        return r.json()["redirect_url"]
    except (requests.RequestException, KeyError, ValueError) as e:
        log.error("gagal membuat transaksi Midtrans: %s", e)
        raise GagalBayar("Halaman pembayaran gagal dibuka. Coba lagi sebentar lagi.") from e


# --- Pelunasan ------------------------------------------------------------------------------------

def _perpanjang(db: Session, bayar: Pembayaran) -> None:
    lama = timedelta(days=365 if bayar.periode == "tahun" else 30)
    lg = db.get(Langganan, bayar.user_id, with_for_update=True)
    sekarang = _sekarang()
    if lg is None:
        db.add(Langganan(user_id=bayar.user_id, paket=bayar.paket, berakhir=sekarang + lama))
        return
    if lg.berakhir > sekarang and lg.paket == bayar.paket:
        lg.berakhir += lama  # beli lagi paket yang sama: masa aktif ditambahkan
    else:
        lg.paket, lg.berakhir = bayar.paket, sekarang + lama  # paket baru / sudah habis: mulai hari ini


def tandai_lunas(db: Session, bayar: Pembayaran, metode: str | None) -> bool:
    """Lunasi sekali saja (notifikasi Midtrans bisa datang berulang). True = baru saja lunas."""
    if bayar.status == "lunas":
        return False
    bayar.status, bayar.metode, bayar.dibayar_at = "lunas", metode, _sekarang()
    _perpanjang(db, bayar)
    return True


def tanda_tangan_sah(data: dict) -> bool:
    """signature_key = SHA512(order_id + status_code + gross_amount + server_key) — dokumentasi Midtrans."""
    kunci = get_settings().midtrans_server_key
    if not kunci:
        return False
    teks = f"{data.get('order_id', '')}{data.get('status_code', '')}{data.get('gross_amount', '')}{kunci}"
    harap = hashlib.sha512(teks.encode()).hexdigest()
    return hmac.compare_digest(harap, str(data.get("signature_key", "")))


def proses_notifikasi(db: Session, data: dict) -> str:
    """Terapkan notifikasi Midtrans yang tanda tangannya sudah sah. Mengembalikan status akhir."""
    bayar = db.scalar(select(Pembayaran).where(Pembayaran.order_id == str(data.get("order_id"))).with_for_update())
    if bayar is None:
        raise GagalBayar("Pesanan tidak dikenal")
    try:
        jumlah = round(float(data.get("gross_amount", "0")))
    except ValueError:
        jumlah = -1
    if jumlah != bayar.jumlah:
        log.warning("jumlah bayar %s tidak cocok untuk %s", data.get("gross_amount"), bayar.order_id)
        raise GagalBayar("Jumlah pembayaran tidak cocok")

    status = data.get("transaction_status")
    if status == "settlement" or (status == "capture" and data.get("fraud_status", "accept") == "accept"):
        tandai_lunas(db, bayar, str(data.get("payment_type") or "")[:40] or None)
    elif status in ("deny", "cancel", "failure") and bayar.status == "menunggu":
        bayar.status = "gagal"
    elif status == "expire" and bayar.status == "menunggu":
        bayar.status = "kedaluwarsa"
    return bayar.status
