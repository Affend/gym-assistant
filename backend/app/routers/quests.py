"""Quest milik user yang login."""

from fastapi import APIRouter, HTTPException, status

from app.deps import CurrentUser, DbSession
from app.models import UserQuest
from app.schemas.quest import QuestOut, TugasOut
from app.services.quests import daily_quest_hari_ini

router = APIRouter(prefix="/quests", tags=["quest"])


def quest_out(q: UserQuest) -> QuestOut:
    return QuestOut(
        id=q.id, tipe=q.tipe, jenis=q.syarat["jenis"], split=q.syarat.get("split"),
        judul=q.judul, deskripsi=q.deskripsi,
        tugas=[TugasOut(**t) for t in q.syarat["tugas"]],
        xp_reward=q.xp_reward, status=q.status, dibuat_ai=q.dibuat_ai,
        tanggal=q.tanggal, berakhir_at=q.berakhir_at,
    )


@router.get("/today", response_model=QuestOut)
def today(user: CurrentUser, db: DbSession):
    """Daily quest hari ini. Dibuat otomatis saat pertama dibuka (beberapa detik kalau pakai AI)."""
    if user.profile is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Isi profil dulu (PUT /me/profile) sebelum menerima quest")
    return quest_out(daily_quest_hari_ini(db, user))
