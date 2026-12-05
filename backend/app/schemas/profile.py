from datetime import date, datetime
from typing import Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import BaseModel, Field, field_validator

from app.constants import AKTIVITAS

Aktivitas = Literal[tuple(AKTIVITAS)]  # type: ignore[valid-type]

USIA_MIN, USIA_MAX = 13, 100


def hitung_usia(tanggal_lahir: date, hari_ini: date) -> int:
    sudah_ultah = (hari_ini.month, hari_ini.day) >= (tanggal_lahir.month, tanggal_lahir.day)
    return hari_ini.year - tanggal_lahir.year - (0 if sudah_ultah else 1)


class ProfileIn(BaseModel):
    """Data onboarding. Dikirim ulang (PUT) untuk mengubah profil atau mencatat berat terbaru."""

    jenis_kelamin: Literal["pria", "wanita"]
    tanggal_lahir: date
    tinggi_cm: float = Field(ge=100, le=250)
    berat_kg: float = Field(ge=30, le=300)
    aktivitas: Aktivitas = Field(description="sedentari | ringan | sedang | aktif | sangat_aktif")
    program: str = Field(description="key program, mis. bulking, cutting, diet_body_contest")
    zona_waktu: str = "Asia/Jakarta"

    @field_validator("tanggal_lahir")
    @classmethod
    def _usia_wajar(cls, v: date) -> date:
        usia = hitung_usia(v, date.today())
        if not USIA_MIN <= usia <= USIA_MAX:
            raise ValueError(f"usia harus {USIA_MIN}-{USIA_MAX} tahun")
        return v

    @field_validator("zona_waktu")
    @classmethod
    def _zona_valid(cls, v: str) -> str:
        try:
            ZoneInfo(v)
        except (ZoneInfoNotFoundError, ValueError) as e:
            raise ValueError("zona waktu tidak dikenal, contoh: Asia/Jakarta, Asia/Makassar, Asia/Jayapura") from e
        return v


class ProfileOut(BaseModel):
    jenis_kelamin: str
    tanggal_lahir: date
    usia: int
    tinggi_cm: float
    berat_kg: float
    aktivitas: str
    program: str
    zona_waktu: str
    tdee_estimasi: int
    target_kalori_harian: int
    target_protein_harian_g: int


class StatsOut(BaseModel):
    str: int
    end: int
    vit: int
    disc: int


class StatusOut(BaseModel):
    """Isi "Status Window" di dashboard."""

    nama: str
    level: int
    rank: str
    total_xp: int
    xp_di_level_ini: int
    xp_untuk_naik_level: int
    progres_level_persen: float
    rank_berikutnya: str | None
    level_minimal_ujian_rank: int | None
    siap_ujian_rank: bool      # level sudah di batas rank → POST /quests/ujian-rank
    level_terkunci: bool       # XP cukup untuk naik, tapi tertahan sampai lulus Ujian Rank
    stats: StatsOut
    streak_hari: int
    streak_terpanjang: int
    terakhir_aktif: date | None


class AwakeningIn(BaseModel):
    """Kosongkan (null) kalau tidak bisa melakukan tesnya — stat awal tetap diberikan."""

    pushup_maks: int | None = Field(default=None, ge=0, le=200, description="Push-up terbanyak tanpa berhenti")
    plank_detik: int | None = Field(default=None, ge=0, le=1800, description="Plank terlama dalam detik")


class AwakeningOut(BaseModel):
    stat_awal: StatsOut
    status: StatusOut


class XpEventOut(BaseModel):
    sumber: str
    jumlah: int
    keterangan: str | None
    created_at: datetime


class GerakanJadwalOut(BaseModel):
    id: int
    nama: str
    set: int          # sudah dibatasi sesuai rank
    rep: str


class HariJadwalOut(BaseModel):
    indeks: int                    # 0 = Senin
    hari: str
    tanggal: date
    split: str | None              # None = rest day (Recovery Quest)
    gerakan: list[GerakanJadwalOut]
    hari_ini: bool
    jumlah_set: int                # set yang sudah dicatat di tanggal itu
    status_quest: str | None       # status daily quest tanggal itu (kalau sudah dibuka)


class JadwalOut(BaseModel):
    program: str
    deskripsi_program: str
    rank: str
    maks_set: int
    minggu_mulai: date             # Senin minggu ini (zona waktu user)
    hari: list[HariJadwalOut]
