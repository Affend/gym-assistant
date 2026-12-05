from datetime import date, datetime

from pydantic import BaseModel


class TugasOut(BaseModel):
    nama: str
    exercise_id: int | None = None
    target_set: int | None = None
    target_rep: str | None = None
    target: int | None = None      # untuk tugas recovery (menit / langkah / jam)
    satuan: str | None = None


class QuestOut(BaseModel):
    id: int
    tipe: str
    jenis: str                     # "latihan" atau "recovery"
    split: str | None
    judul: str
    deskripsi: str | None
    tugas: list[TugasOut]
    xp_reward: int
    status: str
    dibuat_ai: bool
    tanggal: date
    berakhir_at: datetime | None
