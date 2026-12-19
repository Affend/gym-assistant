from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel


class PaketOut(BaseModel):
    kode: str
    nama: str
    harga_bulan: int
    harga_tahun: int
    chat_per_hari: int
    fitur: list[str]


class DaftarPaketOut(BaseModel):
    berbayar_aktif: bool     # False = pembayaran belum dikonfigurasi, semua fitur terbuka
    mode_uji: bool           # pembayaran pura-pura (hanya di komputer pengembang)
    kamera_gratis: list[str]
    paket: list[PaketOut]


class PembayaranOut(BaseModel):
    order_id: str
    paket: str
    periode: str
    jumlah: int
    status: str
    metode: str | None
    created_at: datetime
    dibayar_at: datetime | None


class LanggananSayaOut(BaseModel):
    paket: str               # paket yang berlaku sekarang
    berakhir: datetime | None
    chat_per_hari: int
    kamera_semua: bool
    menu_mingguan: bool
    coach_suara: bool
    riwayat: list[PembayaranOut]


class CheckoutIn(BaseModel):
    paket: Literal["premium", "pro"]
    periode: Literal["bulan", "tahun"]


class CheckoutOut(BaseModel):
    order_id: str
    jumlah: int
    url: str


class BahanOut(BaseModel):
    nama: str
    porsi: str
    kalori: int
    protein_g: float


class WaktuMakanOut(BaseModel):
    jam: str
    nama: str
    isi: list[BahanOut]
    kalori: int
    protein_g: int
    catatan: str | None


class MinumOut(BaseModel):
    jam: str
    ml: int
    ket: str


class MenuHariOut(BaseModel):
    tanggal: date
    hari: str
    latihan: str | None
    makan: list[WaktuMakanOut]
    kalori: int
    protein_g: int
    target_minum_ml: int
    minum: list[MinumOut]


class BelanjaOut(BaseModel):
    nama: str
    jumlah: str
    kategori: str


class JadwalMenuOut(BaseModel):
    lengkap: bool
    target_kalori: int
    target_protein_g: int
    hari_ini: date
    hari: list[MenuHariOut]
    belanja: list[BelanjaOut] | None
