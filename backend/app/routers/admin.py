"""Halaman admin: ringkasan, data pengguna, dan membuat akun pengguna baru. Semua wajib admin."""

import logging
from datetime import timedelta

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError

from app import clock
from app.deps import AdminUser, DbSession
from app.models import BodyMeasurement, PlayerStats, Program, User, UserProfile, WorkoutSession
from app.schemas.admin import BuatUserIn, CariUserIn, DaftarUserOut, RingkasanAdminOut, UserAdminOut
from app.schemas.profile import hitung_usia
from app.security import hash_password
from app.services.profile import hari_ini

log = logging.getLogger("gym.keamanan")
router = APIRouter(prefix="/admin", tags=["admin"])


def _query_user():
    """Satu baris per user: profil, program, status, berat terbaru, dan jumlah sesi selesai."""
    berat = (
        select(BodyMeasurement.berat_kg)
        .where(BodyMeasurement.user_id == User.id)
        .order_by(BodyMeasurement.tanggal.desc())
        .limit(1)
        .scalar_subquery()
    )
    sesi = (
        select(func.count())
        .where(WorkoutSession.user_id == User.id, WorkoutSession.selesai.is_not(None))
        .scalar_subquery()
    )
    return (
        select(User, UserProfile, Program.key_name, PlayerStats, berat, sesi)
        .outerjoin(UserProfile, UserProfile.user_id == User.id)
        .outerjoin(Program, Program.id == UserProfile.program_id)
        .join(PlayerStats, PlayerStats.user_id == User.id)
    )


def _out(baris) -> UserAdminOut:
    user, profil, program, stats, berat, sesi = baris
    return UserAdminOut(
        id=user.id, nama=user.nama, email=user.email, is_admin=user.is_admin, created_at=user.created_at,
        program=program,
        jenis_kelamin=profil.jenis_kelamin if profil else None,
        usia=hitung_usia(profil.tanggal_lahir, hari_ini(profil.zona_waktu)) if profil else None,
        tinggi_cm=float(profil.tinggi_cm) if profil else None,
        berat_kg=float(berat) if berat is not None else None,
        level=stats.level, rank=stats.rank, total_xp=stats.total_xp,
        streak_hari=stats.streak_hari, terakhir_aktif=stats.terakhir_aktif,
        jumlah_sesi=sesi,
    )


@router.get("/ringkasan", response_model=RingkasanAdminOut)
def ringkasan(_: AdminUser, db: DbSession):
    def hitung(model, *syarat) -> int:
        return db.scalar(select(func.count()).select_from(model).where(*syarat)) or 0

    per_program = db.execute(
        select(Program.key_name, func.count())
        .join(UserProfile, UserProfile.program_id == Program.id)
        .group_by(Program.key_name)
        .order_by(func.count().desc(), Program.key_name)
    ).all()
    return RingkasanAdminOut(
        total_user=hitung(User),
        user_baru_7_hari=hitung(User, User.created_at >= clock.sekarang() - timedelta(days=7)),
        aktif_7_hari=hitung(PlayerStats, PlayerStats.terakhir_aktif > hari_ini() - timedelta(days=7)),
        sudah_awakening=hitung(PlayerStats, PlayerStats.awakening_at.is_not(None)),
        total_sesi=hitung(WorkoutSession, WorkoutSession.selesai.is_not(None)),
        per_program={nama: n for nama, n in per_program},
    )


@router.post("/users/cari", response_model=DaftarUserOut)
def cari_user(body: CariUserIn, _: AdminUser, db: DbSession):
    """Daftar pengguna, terbaru dulu. Lewat POST supaya nama/email yang dicari tidak masuk URL (log server)."""
    syarat = []
    if body.cari:
        syarat.append(or_(User.nama.icontains(body.cari, autoescape=True), User.email.icontains(body.cari, autoescape=True)))
    total = db.scalar(select(func.count()).select_from(User).where(*syarat)) or 0
    baris = db.execute(
        _query_user()
        .where(*syarat)
        .order_by(User.created_at.desc(), User.id)
        .limit(body.per_halaman)
        .offset((body.halaman - 1) * body.per_halaman)
    ).all()
    return DaftarUserOut(
        total=total, halaman=body.halaman, per_halaman=body.per_halaman, users=[_out(b) for b in baris]
    )


@router.post("/users", status_code=status.HTTP_201_CREATED, response_model=UserAdminOut)
def buat_user(body: BuatUserIn, admin: AdminUser, db: DbSession):
    """Buat akun pengguna biasa. Sesi login admin tidak berubah."""
    user = User(email=body.email, password_hash=hash_password(body.password), nama=body.nama)
    user.stats = PlayerStats()
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Email sudah terdaftar")
    log.info("admin %s membuat akun %s", admin.id, user.id)
    return _out(db.execute(_query_user().where(User.id == user.id)).one())
