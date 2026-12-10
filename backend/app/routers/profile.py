"""Profil tubuh (onboarding) dan Status Window leveling milik user yang login."""

import uuid

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from app.deps import CurrentUser, DbSession, OnboardedUser
from app.models import BodyMeasurement, PlayerStats, Program, User, UserProfile, XpEvent
from app.schemas.profile import (
    AwakeningIn, AwakeningOut, BeratIn, ImtOut, JadwalOut, KecocokanOut, ProfileIn, ProfileOut, ProgramIn,
    ProgresProgramOut, SaranProgramIn, SaranProgramOut, StatsOut, StatusOut, TitikBeratOut, XpEventOut,
)
from app.services import fokus
from app.services import profile as profile_svc
from app.services.leveling import info_level, level_minimal_ujian, rank_berikutnya
from app.services.awakening import jalankan_awakening
from app.services.jadwal import jadwal_minggu
from app.services.sistem import mulai_aksi

router = APIRouter(prefix="/me", tags=["profil & status"])


def _imt_out(berat_kg: float, tinggi_cm: float) -> ImtOut:
    i = fokus.info_imt(berat_kg, tinggi_cm)
    return ImtOut(nilai=i.nilai, kategori=i.kategori, label=i.label,
                  berat_normal_min=i.berat_normal_min, berat_normal_max=i.berat_normal_max)


def _kecocokan_out(c: fokus.Kecocokan) -> KecocokanOut:
    return KecocokanOut(program=c.program, tingkat=c.tingkat, pesan=c.pesan, saran=list(c.saran))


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
        program_mulai=p.program_mulai,
        zona_waktu=p.zona_waktu,
        tdee_estimasi=round(r.tdee),
        target_kalori_harian=r.target_kalori,
        target_protein_harian_g=r.target_protein,
        imt=_imt_out(r.berat_kg, r.tinggi_cm),
        kecocokan=_kecocokan_out(fokus.kecocokan_program(db, p.program.key_name, r.berat_kg, r.tinggi_cm)),
    )


def _cari_program(db: DbSession, key: str) -> Program:
    program = db.scalar(select(Program).where(Program.key_name == key))
    if program is None:
        pilihan = db.scalars(select(Program.key_name).order_by(Program.id)).all()
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            f"Program '{key}' tidak ada. Pilihan: {', '.join(pilihan)}",
        )
    return program


def _catat_berat(db: DbSession, user_id: uuid.UUID, zona_waktu: str, berat_kg: float) -> None:
    """Satu pengukuran per hari: timbang dua kali di hari yang sama = menimpa."""
    stmt = insert(BodyMeasurement).values(
        user_id=user_id, tanggal=profile_svc.hari_ini(zona_waktu), berat_kg=berat_kg
    )
    db.execute(stmt.on_conflict_do_update(
        index_elements=["user_id", "tanggal"], set_={"berat_kg": stmt.excluded.berat_kg}
    ))


@router.get("/profile", response_model=ProfileOut)
def get_profile(user: CurrentUser, db: DbSession):
    if user.profile is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Belum onboarding — isi profil lewat PUT /me/profile")
    return _profile_out(db, user)


@router.put("/profile", response_model=ProfileOut)
def put_profile(body: ProfileIn, user: CurrentUser, db: DbSession):
    """
    Onboarding (pertama kali) atau ubah profil. Berat badan (kalau diisi) dicatat sebagai
    pengukuran hari ini. Untuk timbang saja, pakai POST /me/berat.
    """
    if user.profile is None and body.berat_kg is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Isi berat badan (berat_kg) saat onboarding")
    program = _cari_program(db, body.program)
    hari = profile_svc.hari_ini(body.zona_waktu)
    fields = {
        "jenis_kelamin": body.jenis_kelamin,
        "tanggal_lahir": body.tanggal_lahir,
        "tinggi_cm": body.tinggi_cm,
        "aktivitas": body.aktivitas,
        "program": program,
        "zona_waktu": body.zona_waktu,
    }
    if user.profile is None:
        user.profile = UserProfile(**fields, program_mulai=hari)
    else:
        if user.profile.program_id != program.id:
            user.profile.program_mulai = hari
        for k, v in fields.items():
            setattr(user.profile, k, v)

    if body.berat_kg is not None:
        _catat_berat(db, user.id, body.zona_waktu, body.berat_kg)
    db.commit()
    return _profile_out(db, user)


@router.put("/program", response_model=ProfileOut)
def ganti_program(body: ProgramIn, user: OnboardedUser, db: DbSession):
    """
    Ganti fokus latihan (program). Tampilkan dulu GET /me/progres-program ke user.
    Tanggal mulai program direset ke hari ini; memilih program yang sama tidak mengubah apa pun.
    """
    program = _cari_program(db, body.program)
    p = user.profile
    if p.program_id != program.id:
        p.program = program
        p.program_mulai = profile_svc.hari_ini(p.zona_waktu)
        db.commit()
    return _profile_out(db, user)


@router.post("/berat", response_model=ProfileOut)
def catat_berat(body: BeratIn, user: OnboardedUser, db: DbSession):
    """Catat berat badan hari ini (timbang ulang di hari yang sama = menimpa)."""
    _catat_berat(db, user.id, user.profile.zona_waktu, body.berat_kg)
    db.commit()
    return _profile_out(db, user)


@router.post("/saran-program", response_model=SaranProgramOut)
def saran_program(body: SaranProgramIn, user: CurrentUser, db: DbSession):
    """
    Cocok tidaknya tiap program dengan IMT (mis. 180 cm / 60 kg memilih cutting → disarankan bulking).
    Body kosong: pakai tinggi & berat terbaru di profil. (POST supaya data tubuh tidak masuk URL/log.)
    """
    tinggi_cm, berat_kg = body.tinggi_cm, body.berat_kg
    if tinggi_cm is None or berat_kg is None:
        if user.profile is None:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Isi tinggi_cm dan berat_kg")
        tinggi_cm = tinggi_cm if tinggi_cm is not None else float(user.profile.tinggi_cm)
        berat_kg = berat_kg if berat_kg is not None else profile_svc.berat_terbaru(db, user)
    return SaranProgramOut(
        tinggi_cm=tinggi_cm,
        berat_kg=berat_kg,
        imt=_imt_out(berat_kg, tinggi_cm),
        program=[_kecocokan_out(c) for c in fokus.kecocokan_semua(fokus.daftar_program(db), berat_kg, tinggi_cm)],
    )


@router.get("/progres-program", response_model=ProgresProgramOut)
def progres_program(user: OnboardedUser, db: DbSession):
    """Perkembangan sejak program saat ini dimulai: berat, konsistensi latihan, dan kesimpulannya."""
    g = fokus.progres_program(db, user)
    return ProgresProgramOut(
        program=g.program,
        arah=g.arah,
        mulai=g.mulai,
        hari_berjalan=g.hari_berjalan,
        berat_awal=g.berat_awal,
        berat_kini=g.berat_kini,
        selisih_kg=g.selisih_kg,
        laju_kg_per_minggu=g.laju_kg_per_minggu,
        timbang_sejak_mulai=g.timbang_sejak_mulai,
        hari_latihan=g.hari_latihan,
        target_latihan_per_minggu=g.target_latihan_per_minggu,
        latihan_per_minggu=g.latihan_per_minggu,
        quest_selesai=g.quest_selesai,
        quest_total=g.quest_total,
        status=g.status,
        judul=g.judul,
        pesan=g.pesan,
        riwayat_berat=[TitikBeratOut(tanggal=t, berat_kg=b) for t, b in g.riwayat_berat],
    )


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
