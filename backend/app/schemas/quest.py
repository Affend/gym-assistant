from datetime import date, datetime

from pydantic import BaseModel, Field

from app.schemas.hadiah import HadiahOut


class TugasOut(BaseModel):
    nama: str
    exercise_id: int | None = None
    target_set: int | None = None
    target_rep: str | None = None
    target: int | None = None      # untuk tugas recovery & ujian (menit / langkah / jam / set / gerakan)
    satuan: str | None = None


class ProgresOut(BaseModel):
    nilai: float          # set yang memenuhi syarat / angka yang dilaporkan
    target: float
    tuntas: bool


class QuestOut(BaseModel):
    id: int
    tipe: str                      # daily, penalti, ujian_rank
    jenis: str                     # latihan, recovery, ujian
    split: str | None
    judul: str
    deskripsi: str | None
    tugas: list[TugasOut]
    progres: list[ProgresOut]      # urutannya sama dengan `tugas`
    persen: float
    xp_reward: int
    status: str                    # aktif, selesai, gagal, kadaluarsa
    dibuat_ai: bool
    tanggal: date
    berakhir_at: datetime | None
    selesai_at: datetime | None


class LaporIn(BaseModel):
    tugas: int = Field(ge=0, description="Nomor tugas (mulai dari 0)")
    nilai: float = Field(ge=0, description="Mis. 12 (menit stretching), 8000 (langkah), 7.5 (jam tidur)")


class LaporOut(BaseModel):
    quest: QuestOut
    hadiah: HadiahOut
