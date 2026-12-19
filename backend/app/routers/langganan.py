"""Paket berlangganan, checkout Midtrans, webhook pembayaran, dan jadwal makan & minum."""

import logging

from fastapi import APIRouter, HTTPException, Request, status
from sqlalchemy import select

from app.config import get_settings
from app.deps import CurrentUser, DbSession, OnboardedUser
from app.models import Pembayaran
from app.schemas.langganan import (
    CheckoutIn, CheckoutOut, DaftarPaketOut, JadwalMenuOut, LanggananSayaOut, PaketOut, PembayaranOut,
)
from app.services import langganan as svc
from app.services.menu import jadwal_menu
from app.services.pembatas import batasi

log = logging.getLogger("gym.langganan")
router = APIRouter(tags=["langganan"])


@router.get("/langganan/paket", response_model=DaftarPaketOut)
def daftar_paket():
    s = get_settings()
    return DaftarPaketOut(
        berbayar_aktif=s.berbayar_aktif,
        mode_uji=s.uji_bayar and not s.midtrans_server_key,
        kamera_gratis=list(svc.KAMERA_GRATIS),
        paket=[PaketOut(kode=p.kode, nama=p.nama, harga_bulan=p.harga_bulan, harga_tahun=p.harga_tahun,
                        chat_per_hari=p.chat_per_hari, fitur=list(p.fitur)) for p in svc.PAKET.values()],
    )


@router.get("/langganan/saya", response_model=LanggananSayaOut)
def langganan_saya(user: CurrentUser, db: DbSession):
    p = svc.paket_user(db, user)
    lg = svc.langganan_aktif(db, user)
    riwayat = db.scalars(
        select(Pembayaran).where(Pembayaran.user_id == user.id).order_by(Pembayaran.id.desc()).limit(10)
    ).all()
    return LanggananSayaOut(
        paket=p.kode, berakhir=lg.berakhir if lg and lg.paket == p.kode else None,
        chat_per_hari=p.chat_per_hari, kamera_semua=p.kamera_semua,
        menu_mingguan=p.menu_mingguan, coach_suara=p.coach_suara,
        riwayat=[PembayaranOut.model_validate(b, from_attributes=True) for b in riwayat],
    )


@router.post("/langganan/checkout", response_model=CheckoutOut)
def checkout(body: CheckoutIn, user: CurrentUser, db: DbSession):
    if not get_settings().berbayar_aktif:
        raise HTTPException(status.HTTP_409_CONFLICT, "Semua fitur sedang terbuka gratis — belum perlu berlangganan.")
    batasi(db, (svc.CHECKOUT, str(user.id)), pesan="Terlalu sering membuat pesanan")
    try:
        bayar = svc.buat_pesanan(db, user, body.paket, body.periode)
        url = svc.halaman_bayar(bayar)
    except svc.GagalBayar as e:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, str(e)) from e
    db.commit()
    return CheckoutOut(order_id=bayar.order_id, jumlah=bayar.jumlah, url=url)


@router.post("/langganan/midtrans", status_code=status.HTTP_200_OK)
async def notifikasi_midtrans(request: Request, db: DbSession):
    """Dipanggil server Midtrans (bukan browser). Hanya dipercaya kalau tanda tangannya sah."""
    try:
        data = await request.json()
    except ValueError:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Format tidak dikenal")
    if not isinstance(data, dict) or not svc.tanda_tangan_sah(data):
        log.warning("notifikasi Midtrans dengan tanda tangan tidak sah ditolak")
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Tanda tangan tidak sah")
    try:
        hasil = svc.proses_notifikasi(db, data)
    except svc.GagalBayar as e:
        db.rollback()
        # 200 supaya Midtrans tidak mengulang terus notifikasi yang memang tidak bisa diproses.
        return {"ok": False, "pesan": str(e)}
    db.commit()
    return {"ok": True, "status": hasil}


@router.post("/langganan/uji/{order_id}", response_model=LanggananSayaOut)
def bayar_uji(order_id: str, user: CurrentUser, db: DbSession):
    """Pembayaran pura-pura untuk pengembangan. Mati di Vercel dan saat Midtrans sudah dipasang."""
    s = get_settings()
    if not s.uji_bayar or s.midtrans_server_key:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not Found")
    bayar = db.scalar(select(Pembayaran).where(
        Pembayaran.order_id == order_id, Pembayaran.user_id == user.id).with_for_update())
    if bayar is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Pesanan tidak ditemukan")
    svc.tandai_lunas(db, bayar, "uji")
    db.commit()
    return langganan_saya(user, db)


@router.get("/me/menu", response_model=JadwalMenuOut)
def menu(user: OnboardedUser, db: DbSession):
    """Jadwal makan & minum. Paket Gratis: hari ini saja; Premium/Pro: seminggu + daftar belanja."""
    return jadwal_menu(db, user, lengkap=svc.paket_user(db, user).menu_mingguan)
