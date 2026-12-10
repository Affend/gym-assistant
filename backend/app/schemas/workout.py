from datetime import datetime
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints, model_validator

from app.schemas.hadiah import HadiahOut

Rep = Annotated[int, Field(ge=0, le=1000)]
Beban = Annotated[Decimal, Field(ge=0, le=1000, max_digits=6, decimal_places=2)]
Durasi = Annotated[int, Field(ge=0, le=6 * 3600)]


class OtotOut(BaseModel):
    otot: str  # kunci, mis. "paha_depan" (label ada di frontend)
    persen: int  # perkiraan kontribusi; total satu gerakan = 100


class ExerciseOut(BaseModel):
    id: int
    nama: str
    kategori: str
    set: int
    rep: str
    teknik: str | None = None
    alat: str | None = None
    otot: list[OtotOut] = []
    # True = bagian program default (masuk jadwal & daily quest). False = variasi tambahan.
    utama: bool = True


class SesiIn(BaseModel):
    # Kosongkan untuk memakai jadwal program hari ini.
    split_hari: Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)] | None = None
    catatan: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] | None = None


class SetIn(BaseModel):
    exercise_id: int
    rep: Rep | None = None
    beban_kg: Beban | None = None        # kosong = beban badan
    durasi_detik: Durasi | None = None   # untuk plank, kardio, dll.

    @model_validator(mode="after")
    def _ada_isinya(self):
        if not (self.rep or self.durasi_detik):
            raise ValueError("Isi rep atau durasi_detik (minimal salah satu lebih dari 0)")
        return self


class SetUbahIn(BaseModel):
    """Hanya field yang dikirim yang diubah."""

    rep: Rep | None = None
    beban_kg: Beban | None = None
    durasi_detik: Durasi | None = None


class SetOut(BaseModel):
    id: int
    exercise_id: int
    nama: str
    kategori: str
    set_ke: int
    rep: int | None
    beban_kg: float | None
    durasi_detik: int | None
    created_at: datetime


class SesiOut(BaseModel):
    id: int
    mulai: datetime
    selesai: datetime | None
    split_hari: str | None
    catatan: str | None
    sets: list[SetOut]


class SesiRingkasOut(BaseModel):
    id: int
    mulai: datetime
    selesai: datetime | None
    split_hari: str | None
    catatan: str | None
    jumlah_set: int
    volume_kg: float     # total beban x rep


class SetHasilOut(BaseModel):
    set: SetOut
    hadiah: HadiahOut


class SelesaiOut(BaseModel):
    sesi: SesiOut
    hadiah: HadiahOut
