"""
Pembatas laju: menahan tebak-tebakan password, pendaftaran massal, dan pemborosan AI.

Hitungannya di database, bukan di memori, karena di Vercel tiap request bisa dilayani proses berbeda.
Email/IP tidak disimpan mentah — hanya HMAC-nya.
"""

import hashlib
import hmac
import logging
import math
import random
from dataclasses import dataclass

from fastapi import HTTPException, Request, status
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_settings

log = logging.getLogger("gym.keamanan")


@dataclass(frozen=True)
class Batas:
    nama: str
    maks: int
    detik: int


MENIT, JAM, HARI = 60, 3600, 86400

# Operator seluler & WiFi gym memakai satu IP untuk banyak orang, jadi batas per IP sengaja longgar;
# yang ketat adalah batas per pasangan akun + IP.
LOGIN_AKUN_IP = Batas("login-akun-ip", 8, 15 * MENIT)
LOGIN_AKUN = Batas("login-akun", 60, JAM)
LOGIN_IP = Batas("login-ip", 60, 15 * MENIT)
DAFTAR_IP = Batas("daftar-ip", 20, JAM)
GOOGLE_IP = Batas("google-ip", 60, 15 * MENIT)
GANTI_PASSWORD = Batas("ganti-password", 8, 15 * MENIT)
CHAT_MENIT = Batas("chat-menit", 12, MENIT)
CHAT_HARI = Batas("chat-hari", 300, HARI)  # batas harian per paket: services/langganan.py


def ip_klien(request: Request) -> str:
    """IP pengunjung. Header IP hanya dipercaya di Vercel, yang selalu menimpanya; di tempat lain
    header itu bisa dikarang pengirim."""
    if get_settings().di_vercel:
        for nama in ("x-vercel-forwarded-for", "x-real-ip", "x-forwarded-for"):
            if nilai := request.headers.get(nama):
                return nilai.split(",")[0].strip()
    return request.client.host if request.client else "?"


def _kunci(batas: Batas, siapa: str) -> str:
    rahasia = (get_settings().jwt_secret or "").encode()
    return hmac.new(rahasia, f"batas:{batas.nama}:{siapa}".encode(), hashlib.sha256).hexdigest()


# Satu perintah SQL (atomik): request bersamaan tidak bisa sama-sama lolos.
_CATAT = text("""
    INSERT INTO batas_percobaan AS b (kunci, jumlah, habis)
    VALUES (:kunci, 1, now() + make_interval(secs => :detik))
    ON CONFLICT (kunci) DO UPDATE SET
        jumlah = CASE WHEN b.habis <= now() THEN 1 ELSE b.jumlah + 1 END,
        habis  = CASE WHEN b.habis <= now() THEN excluded.habis ELSE b.habis END
    RETURNING jumlah, EXTRACT(EPOCH FROM habis - now())
""")


def batasi(db: Session, *aturan: tuple[Batas, str], pesan: str = "Terlalu banyak percobaan") -> None:
    """Catat satu percobaan untuk tiap aturan; lempar 429 kalau ada yang melewati batas.
    Langsung di-commit supaya tetap terhitung walau request-nya kemudian gagal."""
    lewat: tuple[Batas, float] | None = None
    # Urutan kunci dibuat tetap supaya dua request bersamaan tidak saling menunggu (deadlock).
    for kunci, batas in sorted((_kunci(b, siapa), b) for b, siapa in aturan):
        jumlah, sisa = db.execute(_CATAT, {"kunci": kunci, "detik": batas.detik}).one()
        if jumlah > batas.maks and (lewat is None or sisa > lewat[1]):
            lewat = (batas, float(sisa))
    if random.random() < 0.02:  # sesekali buang hitungan yang sudah lewat
        db.execute(text(
            "DELETE FROM batas_percobaan WHERE kunci IN (SELECT kunci FROM batas_percobaan "
            "WHERE habis < now() LIMIT 500 FOR UPDATE SKIP LOCKED)"
        ))
    db.commit()
    if lewat:
        batas, sisa = lewat
        log.warning("batas %s terlewati", batas.nama)
        tunggu = max(1, math.ceil(sisa))
        lama = f"{tunggu} detik" if tunggu < 90 else (
            f"{math.ceil(tunggu / 60)} menit" if tunggu < 5400 else f"{math.ceil(tunggu / 3600)} jam"
        )
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS, f"{pesan}. Coba lagi dalam {lama}.", {"Retry-After": str(tunggu)}
        )


def batalkan(db: Session, *aturan: tuple[Batas, str]) -> None:
    """Percobaan tadi ternyata sah (mis. login berhasil): jangan ikut dihitung."""
    for kunci in sorted(_kunci(b, siapa) for b, siapa in aturan):
        db.execute(text("UPDATE batas_percobaan SET jumlah = GREATEST(jumlah - 1, 0) WHERE kunci = :k"), {"k": kunci})
    db.commit()


def hapus(db: Session, *aturan: tuple[Batas, str]) -> None:
    for kunci in sorted(_kunci(b, siapa) for b, siapa in aturan):
        db.execute(text("DELETE FROM batas_percobaan WHERE kunci = :k"), {"k": kunci})
    db.commit()
