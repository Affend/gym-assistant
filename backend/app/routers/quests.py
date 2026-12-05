"""Quest Board: daily quest, quest penalti, dan Ujian Rank milik user yang login."""

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import or_, select

from app.deps import DbSession, OnboardedUser
from app.models import User, UserQuest
from app.schemas.hadiah import hadiah_out
from app.schemas.quest import LaporIn, LaporOut, ProgresOut, QuestOut, TugasOut
from app.services import profile as profile_svc
from app.services.quests import (
    cek_quest_aktif, daily_quest_hari_ini, lapor_recovery, mulai_ujian_rank, persen, progres_quest,
)
from app.services.sistem import mulai_aksi
from app.services.xp import kunci

router = APIRouter(prefix="/quests", tags=["quest"])

URUTAN_TIPE = {"penalti": 0, "daily": 1, "ujian_rank": 2, "dungeon": 3}


def quest_out(db: DbSession, user: User, q: UserQuest) -> QuestOut:
    progres = progres_quest(db, user, q)
    return QuestOut(
        id=q.id, tipe=q.tipe, jenis=q.syarat["jenis"], split=q.syarat.get("split"),
        judul=q.judul, deskripsi=q.deskripsi,
        tugas=[TugasOut(**t) for t in q.syarat["tugas"]],
        progres=[ProgresOut(**p) for p in progres], persen=persen(progres),
        xp_reward=q.xp_reward, status=q.status, dibuat_ai=q.dibuat_ai,
        tanggal=q.tanggal, berakhir_at=q.berakhir_at, selesai_at=q.selesai_at,
    )


def _siapkan_hari_ini(db: DbSession, user: User) -> UserQuest:
    """Rapikan urusan tertunda, pastikan daily quest hari ini ada, lalu cek progresnya."""
    mulai_aksi(db, user)
    db.commit()                      # lepas kunci sebelum (mungkin) menunggu AI membuat quest
    daily = daily_quest_hari_ini(db, user)
    cek_quest_aktif(db, kunci(db, user))   # latihan yang dicatat sebelum quest dibuka tetap dihitung
    db.commit()
    return daily


@router.get("/today", response_model=QuestOut)
def today(user: OnboardedUser, db: DbSession):
    """Daily quest hari ini. Dibuat otomatis saat pertama dibuka (beberapa detik kalau pakai AI)."""
    return quest_out(db, user, _siapkan_hari_ini(db, user))


@router.get("", response_model=list[QuestOut])
def board(user: OnboardedUser, db: DbSession):
    """Quest Board: semua quest aktif + quest hari ini (termasuk yang sudah selesai/gagal)."""
    _siapkan_hari_ini(db, user)
    hari = profile_svc.hari_ini(user.profile.zona_waktu)
    daftar = db.scalars(select(UserQuest).where(
        UserQuest.user_id == user.id,
        or_(UserQuest.status == "aktif", UserQuest.tanggal == hari),
    )).all()
    daftar = sorted(daftar, key=lambda q: (URUTAN_TIPE.get(q.tipe, 9), q.id))
    return [quest_out(db, user, q) for q in daftar]


@router.post("/{quest_id}/lapor", response_model=LaporOut)
def lapor(quest_id: int, body: LaporIn, user: OnboardedUser, db: DbSession):
    """Laporkan tugas Recovery Quest (rest day), mis. tugas 0 = stretching 12 menit."""
    aksi = mulai_aksi(db, user)
    q = db.get(UserQuest, quest_id, populate_existing=True)
    if q is None or q.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Quest tidak ditemukan")
    lapor_recovery(db, aksi, q, body.tugas, body.nilai)
    db.commit()
    return LaporOut(quest=quest_out(db, user, q), hadiah=hadiah_out(aksi))


@router.post("/ujian-rank", response_model=QuestOut, status_code=status.HTTP_201_CREATED)
def ujian_rank(user: OnboardedUser, db: DbSession):
    """Mulai Ujian Rank (terbuka saat level mencapai batas rank). Kalau sudah berjalan, ujian itu yang dikembalikan."""
    aksi = mulai_aksi(db, user)
    q = mulai_ujian_rank(db, aksi)
    db.commit()
    return quest_out(db, user, q)
