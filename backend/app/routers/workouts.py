"""
Workout Logger: mulai sesi → catat set → selesaikan sesi.
Setiap aksi yang memberi XP mengembalikan `hadiah` untuk pop-up di frontend.
"""

from fastapi import APIRouter, HTTPException, Response, status
from sqlalchemy import func, select

from app.deps import DbSession, OnboardedUser
from app.models import Exercise, User, WorkoutSession, WorkoutSet
from app.schemas.hadiah import HadiahOut, hadiah_out
from app.schemas.workout import (
    SelesaiOut, SesiIn, SesiOut, SesiRingkasOut, SetHasilOut, SetIn, SetOut, SetUbahIn,
)
from app.services import workouts as svc
from app.services.sistem import mulai_aksi

router = APIRouter(prefix="/workouts", tags=["catat latihan"])


def _sesi(db: DbSession, user: User, sesi_id: int) -> WorkoutSession:
    sesi = db.get(WorkoutSession, sesi_id)
    if sesi is None or sesi.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Sesi latihan tidak ditemukan")
    return sesi


def _set(db: DbSession, sesi: WorkoutSession, set_id: int) -> WorkoutSet:
    ws = db.get(WorkoutSet, set_id)
    if ws is None or ws.session_id != sesi.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Set tidak ditemukan di sesi ini")
    return ws


def _set_out(ws: WorkoutSet, ex: Exercise) -> SetOut:
    return SetOut(
        id=ws.id, exercise_id=ex.id, nama=ex.nama, kategori=ex.kategori, set_ke=ws.set_ke, rep=ws.rep,
        beban_kg=float(ws.beban_kg) if ws.beban_kg is not None else None,
        durasi_detik=ws.durasi_detik, created_at=ws.created_at,
    )


def sesi_out(db: DbSession, sesi: WorkoutSession) -> SesiOut:
    rows = db.execute(
        select(WorkoutSet, Exercise).join(Exercise, WorkoutSet.exercise_id == Exercise.id)
        .where(WorkoutSet.session_id == sesi.id).order_by(WorkoutSet.id)
    ).all()
    return SesiOut(
        id=sesi.id, mulai=sesi.mulai, selesai=sesi.selesai, split_hari=sesi.split_hari,
        catatan=sesi.catatan, sets=[_set_out(ws, ex) for ws, ex in rows],
    )


@router.post("", response_model=SesiOut, status_code=status.HTTP_201_CREATED)
def mulai(body: SesiIn, user: OnboardedUser, db: DbSession, response: Response):
    """Mulai sesi latihan. Kalau masih ada sesi yang berjalan, sesi itu yang dikembalikan (200)."""
    aksi = mulai_aksi(db, user)
    sesi, baru = svc.mulai_sesi(db, aksi, body.split_hari, body.catatan)
    db.commit()
    if not baru:
        response.status_code = status.HTTP_200_OK
    return sesi_out(db, sesi)


@router.get("", response_model=list[SesiRingkasOut])
def riwayat(user: OnboardedUser, db: DbSession, limit: int = 20):
    limit = max(1, min(limit, 100))
    rows = db.execute(
        select(
            WorkoutSession,
            func.count(WorkoutSet.id),
            func.coalesce(func.sum(WorkoutSet.beban_kg * WorkoutSet.rep), 0),
        )
        .outerjoin(WorkoutSet, WorkoutSet.session_id == WorkoutSession.id)
        .where(WorkoutSession.user_id == user.id)
        .group_by(WorkoutSession.id)
        .order_by(WorkoutSession.mulai.desc())
        .limit(limit)
    ).all()
    return [
        SesiRingkasOut(id=s.id, mulai=s.mulai, selesai=s.selesai, split_hari=s.split_hari,
                       catatan=s.catatan, jumlah_set=n, volume_kg=float(volume))
        for s, n, volume in rows
    ]


@router.get("/aktif", response_model=SesiOut | None)
def aktif(user: OnboardedUser, db: DbSession):
    """Sesi yang sedang berjalan (null kalau tidak ada)."""
    sesi = svc.sesi_terbuka(db, user)
    return sesi_out(db, sesi) if sesi else None


@router.get("/{sesi_id}", response_model=SesiOut)
def detail(sesi_id: int, user: OnboardedUser, db: DbSession):
    return sesi_out(db, _sesi(db, user, sesi_id))


@router.post("/{sesi_id}/sets", response_model=SetHasilOut, status_code=status.HTTP_201_CREATED)
def tambah_set(sesi_id: int, body: SetIn, user: OnboardedUser, db: DbSession):
    """Catat satu set. Quest yang syaratnya terpenuhi langsung selesai (lihat `hadiah.quest_selesai`)."""
    aksi = mulai_aksi(db, user)
    sesi = _sesi(db, user, sesi_id)
    ws = svc.tambah_set(db, aksi, sesi, body.exercise_id, body.rep, body.beban_kg, body.durasi_detik)
    db.commit()
    return SetHasilOut(set=_set_out(ws, db.get(Exercise, ws.exercise_id)), hadiah=hadiah_out(aksi))


@router.patch("/{sesi_id}/sets/{set_id}", response_model=SetHasilOut)
def ubah_set(sesi_id: int, set_id: int, body: SetUbahIn, user: OnboardedUser, db: DbSession):
    aksi = mulai_aksi(db, user)
    sesi = _sesi(db, user, sesi_id)
    ws = svc.ubah_set(db, aksi, sesi, _set(db, sesi, set_id), body.model_dump(exclude_unset=True))
    db.commit()
    return SetHasilOut(set=_set_out(ws, db.get(Exercise, ws.exercise_id)), hadiah=hadiah_out(aksi))


@router.delete("/{sesi_id}/sets/{set_id}", response_model=HadiahOut)
def hapus_set(sesi_id: int, set_id: int, user: OnboardedUser, db: DbSession):
    """Hapus set (hanya selama sesi berjalan). XP set itu dikoreksi; quest yang sudah selesai tetap selesai."""
    aksi = mulai_aksi(db, user)
    sesi = _sesi(db, user, sesi_id)
    svc.hapus_set(db, aksi, sesi, _set(db, sesi, set_id))
    db.commit()
    return hadiah_out(aksi)


@router.post("/{sesi_id}/selesai", response_model=SelesaiOut)
def selesai(sesi_id: int, user: OnboardedUser, db: DbSession):
    """Selesaikan sesi: XP sesi, rekor pribadi (PR), kenaikan STR/END."""
    aksi = mulai_aksi(db, user)
    sesi = _sesi(db, user, sesi_id)
    svc.selesaikan_sesi(db, aksi, sesi)
    db.commit()
    return SelesaiOut(sesi=sesi_out(db, sesi), hadiah=hadiah_out(aksi))


@router.delete("/{sesi_id}", response_model=HadiahOut)
def batalkan(sesi_id: int, user: OnboardedUser, db: DbSession):
    """Batalkan sesi yang masih berjalan beserta semua set-nya."""
    aksi = mulai_aksi(db, user)
    svc.hapus_sesi(db, aksi, _sesi(db, user, sesi_id))
    db.commit()
    return hadiah_out(aksi)
