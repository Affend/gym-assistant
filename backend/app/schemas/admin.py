"""Data yang boleh dilihat admin. Password/hash dan isi chat Buddy sengaja tidak pernah ikut."""

import uuid
from datetime import date, datetime
from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints

from app.schemas.auth import RegisterIn


class BuatUserIn(RegisterIn):
    """Sama seperti register; password awal diberikan admin ke user. Akun baru selalu user biasa."""


class CariUserIn(BaseModel):
    cari: Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)] = ""
    halaman: int = Field(default=1, ge=1, le=100_000)
    per_halaman: int = Field(default=20, ge=1, le=100)


class UserAdminOut(BaseModel):
    id: uuid.UUID
    nama: str
    email: str
    is_admin: bool
    created_at: datetime
    program: str | None         # None = belum mengisi profil
    jenis_kelamin: str | None
    usia: int | None
    tinggi_cm: float | None
    berat_kg: float | None
    level: int
    rank: str
    total_xp: int
    streak_hari: int
    terakhir_aktif: date | None
    jumlah_sesi: int            # sesi latihan yang sudah selesai


class DaftarUserOut(BaseModel):
    total: int
    halaman: int
    per_halaman: int
    users: list[UserAdminOut]


class RingkasanAdminOut(BaseModel):
    total_user: int
    user_baru_7_hari: int
    aktif_7_hari: int
    sudah_awakening: int
    total_sesi: int
    per_program: dict[str, int]
