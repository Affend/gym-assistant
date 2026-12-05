"""Data referensi dari database (butuh id untuk mencatat latihan)."""

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select

from app.deps import DbSession
from app.models import Exercise
from app.schemas.workout import ExerciseOut

router = APIRouter(tags=["data gym"])


@router.get("/exercises", response_model=list[ExerciseOut])
def daftar_gerakan(db: DbSession, kategori: str | None = None):
    """Daftar gerakan beserta id-nya. Filter: ?kategori=dada (dada, punggung, kaki, bahu, lengan, perut, kardio)."""
    q = select(Exercise).order_by(Exercise.id)
    if kategori:
        q = q.where(Exercise.kategori == kategori.lower())
    rows = db.scalars(q).all()
    if kategori and not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Kategori '{kategori}' tidak ada")
    return [ExerciseOut(id=e.id, nama=e.nama, kategori=e.kategori, set=e.jml_set, rep=e.rep) for e in rows]
