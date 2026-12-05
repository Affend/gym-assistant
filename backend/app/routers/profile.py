"""Profil tubuh (onboarding) dan Status Window leveling milik user yang login."""

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from app.deps import CurrentUser, DbSession, OnboardedUser
from app.models import BodyMeasurement, PlayerStats, Program, User, UserProfile, XpEvent
from app.schemas.profile import (
    AwakeningIn, AwakeningOut, JadwalOut, ProfileIn, ProfileOut, StatsOut, StatusOut, XpEventOut,
)
from app.services import profile as profile_svc
from app.services.leveling import info_level, level_minimal_ujian, rank_berikutnya
from app.services.awakening import jalankan_awakening
from app.services.jadwal import jadwal_minggu
from app.services.sistem import mulai_aksi

router = APIRouter(prefix="/me", tags=["profil & status"])


def _profile_out(db: DbSession, user: User) -> ProfileOut:
    p, r = user.profile, profile_svc.ringkas_profil(db, user)
    return ProfileOut(
        jenis_kelamin=p.jenis_kelamin,
        tanggal_lahir=p.tanggal_lahir,
        usia=r.usia,
        tinggi_cm=r.tinggi_cm,
        berat_kg=r.berat_kg,
        aktivitas=p.aktivitas,
        program=p.program.key_name,
        zona_waktu=p.zona_waktu,
        tdee_estimasi=round(r.tdee),
        target_kalori_harian=r.target_kalori,
        target_protein_harian_g=r.target_protein,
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
        user_id=user.id, tanggal=profile_svc.hari_ini(body.zona_waktu), berat_kg=body.berat_kg
    )
    db.execute(stmt.on_conflict_do_update(
        index_elements=["user_id", "tanggal"], set_={"berat_kg": stmt.excluded.berat_kg}
    ))
    db.commit()
    return _profile_out(db, user)


def _status_out(user: User, s: PlayerStats) -> StatusOut:
    info = info_level(s.total_xp, s.rank)
    return StatusOut(
        nama=user.nama,
        level=info.level,
        rank=s.rank,
        total_xp=s.total_xp,
        xp_di_level_ini=info.xp_di_level,
        xp_untuk_naik_level=info.xp_untuk_naik,
        progres_level_persen=round(100 * info.xp_di_level / info.xp_untuk_naik, 1) if info.xp_untuk_naik else 100.0,
        rank_berikutnya=rank_berikutnya(s.rank),
        level_minimal_ujian_rank=level_minimal_ujian(s.rank),
        siap_ujian_rank=info.siap_ujian,
        level_terkunci=info.terkunci,
        stats=StatsOut(str=s.stat_str, end=s.stat_end, vit=s.stat_vit, disc=s.stat_disc),
        streak_hari=s.streak_hari,
        streak_terpanjang=s.streak_terpanjang,
        terakhir_aktif=s.terakhir_aktif,
    )


@router.get("/status", response_model=StatusOut)
def get_status(user: CurrentUser, db: DbSession):
    s = mulai_aksi(db, user).stats   # streak putus / quest kadaluarsa diproses dulu
    db.commit()
    return _status_out(user, s)


@router.post("/awakening", response_model=AwakeningOut)
def awakening(body: AwakeningIn, user: OnboardedUser, db: DbSession):
    """Tes awal (sekali saja): push-up maksimal & plank terlama → stat awal STR/END."""
    aksi = mulai_aksi(db, user)
    awal = jalankan_awakening(db, aksi, body.pushup_maks, body.plank_detik)
    db.commit()
    return AwakeningOut(stat_awal=StatsOut(**awal), status=_status_out(user, aksi.stats))


@router.get("/jadwal", response_model=JadwalOut)
def jadwal(user: OnboardedUser, db: DbSession):
    """Jadwal latihan minggu ini (Senin–Minggu) sesuai program & rank, plus set yang sudah dicatat."""
    mulai_aksi(db, user)   # rapikan quest kadaluarsa dulu supaya statusnya benar
    db.commit()
    return jadwal_minggu(db, user)


@router.get("/xp", response_model=list[XpEventOut])
def riwayat_xp(user: CurrentUser, db: DbSession, limit: int = 50):
    """Riwayat XP terbaru (buku besar)."""
    rows = db.scalars(
        select(XpEvent).where(XpEvent.user_id == user.id)
        .order_by(XpEvent.created_at.desc(), XpEvent.id.desc()).limit(max(1, min(limit, 200)))
    ).all()
    return [XpEventOut(sumber=e.sumber, jumlah=e.jumlah, keterangan=e.keterangan, created_at=e.created_at)
            for e in rows]
