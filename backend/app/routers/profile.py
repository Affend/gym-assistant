"""Profil tubuh (onboarding) dan Status Window leveling milik user yang login."""

from datetime import datetime
from zoneinfo import ZoneInfo

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from app.constants import AKTIVITAS
from app.deps import CurrentUser, DbSession
from app.models import BodyMeasurement, Program, User, UserProfile
from app.schemas.profile import ProfileIn, ProfileOut, StatsOut, StatusOut, hitung_usia
from app.services.gym import hitung_tdee
from app.services.leveling import level_dari_xp, level_minimal_ujian, rank_berikutnya

router = APIRouter(prefix="/me", tags=["profil & status"])


def _hari_ini(zona_waktu: str):
    return datetime.now(ZoneInfo(zona_waktu)).date()


def _berat_terbaru(db: DbSession, user: User) -> float:
    berat = db.scalar(
        select(BodyMeasurement.berat_kg)
        .where(BodyMeasurement.user_id == user.id)
        .order_by(BodyMeasurement.tanggal.desc())
        .limit(1)
    )
    return float(berat)


def _profile_out(db: DbSession, user: User) -> ProfileOut:
    p = user.profile
    berat = _berat_terbaru(db, user)
    usia = hitung_usia(p.tanggal_lahir, _hari_ini(p.zona_waktu))
    tinggi = float(p.tinggi_cm)
    tdee = hitung_tdee(berat, tinggi, usia, p.jenis_kelamin, AKTIVITAS[p.aktivitas])
    return ProfileOut(
        jenis_kelamin=p.jenis_kelamin,
        tanggal_lahir=p.tanggal_lahir,
        usia=usia,
        tinggi_cm=tinggi,
        berat_kg=berat,
        aktivitas=p.aktivitas,
        program=p.program.key_name,
        zona_waktu=p.zona_waktu,
        tdee_estimasi=round(tdee),
        target_kalori_harian=round(tdee * float(p.program.kalori_multiplier)),
        target_protein_harian_g=round(berat * float(p.program.protein_per_kg)),
    )


@router.get("/profile", response_model=ProfileOut)
def get_profile(user: CurrentUser, db: DbSession):
    if user.profile is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Belum onboarding — isi profil lewat PUT /me/profile")
    return _profile_out(db, user)


@router.put("/profile", response_model=ProfileOut)
def put_profile(body: ProfileIn, user: CurrentUser, db: DbSession):
    """
    Onboarding (pertama kali) atau ubah profil. Berat badan dicatat sebagai
    pengukuran hari ini — kirim ulang tiap timbang untuk riwayat berat.
    """
    program = db.scalar(select(Program).where(Program.key_name == body.program))
    if program is None:
        pilihan = db.scalars(select(Program.key_name).order_by(Program.id)).all()
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            f"Program '{body.program}' tidak ada. Pilihan: {', '.join(pilihan)}",
        )

    fields = {
        "jenis_kelamin": body.jenis_kelamin,
        "tanggal_lahir": body.tanggal_lahir,
        "tinggi_cm": body.tinggi_cm,
        "aktivitas": body.aktivitas,
        "program": program,
        "zona_waktu": body.zona_waktu,
    }
    if user.profile is None:
        user.profile = UserProfile(**fields)
    else:
        for k, v in fields.items():
            setattr(user.profile, k, v)

    # Satu pengukuran per hari: timbang dua kali di hari yang sama = menimpa.
    stmt = insert(BodyMeasurement).values(
        user_id=user.id, tanggal=_hari_ini(body.zona_waktu), berat_kg=body.berat_kg
    )
    db.execute(stmt.on_conflict_do_update(
        index_elements=["user_id", "tanggal"], set_={"berat_kg": stmt.excluded.berat_kg}
    ))
    db.commit()
    return _profile_out(db, user)


@router.get("/status", response_model=StatusOut)
def get_status(user: CurrentUser):
    s = user.stats
    level, xp_di_level, xp_naik = level_dari_xp(s.total_xp)
    return StatusOut(
        nama=user.nama,
        level=level,
        rank=s.rank,
        total_xp=s.total_xp,
        xp_di_level_ini=xp_di_level,
        xp_untuk_naik_level=xp_naik,
        progres_level_persen=round(100 * xp_di_level / xp_naik, 1) if xp_naik else 100.0,
        rank_berikutnya=rank_berikutnya(s.rank),
        level_minimal_ujian_rank=level_minimal_ujian(s.rank),
        stats=StatsOut(str=s.stat_str, end=s.stat_end, vit=s.stat_vit, disc=s.stat_disc),
        streak_hari=s.streak_hari,
        streak_terpanjang=s.streak_terpanjang,
    )
