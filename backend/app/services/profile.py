"""Perhitungan profil user (usia, berat terbaru, TDEE, target harian) + ringkasan untuk Buddy."""

from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import clock
from app.constants import AKTIVITAS
from app.data import gerakan_utama, get_data
from app.models import BodyMeasurement, User, UserQuest, WorkoutSession, WorkoutSet
from app.schemas.profile import hitung_usia
from app.services.gym import HARI_LIST, hitung_tdee

DEFAULT_ZONA = "Asia/Jakarta"


def hari_ini(zona_waktu: str = DEFAULT_ZONA) -> date:
    """Tanggal hari ini menurut zona waktu user (quest harian & timbangan pakai ini)."""
    return clock.sekarang().astimezone(ZoneInfo(zona_waktu)).date()


def awal_hari(hari: date, zona_waktu: str = DEFAULT_ZONA) -> datetime:
    """Pukul 00:00 tanggal `hari` di zona waktu user."""
    return datetime.combine(hari, time.min, tzinfo=ZoneInfo(zona_waktu))


def tanggal_lokal(waktu: datetime, zona_waktu: str = DEFAULT_ZONA) -> date:
    return waktu.astimezone(ZoneInfo(zona_waktu)).date()


def zona_user(user: User) -> str:
    return user.profile.zona_waktu if user.profile else DEFAULT_ZONA


def berat_terbaru(db: Session, user: User) -> float | None:
    berat = db.scalar(
        select(BodyMeasurement.berat_kg)
        .where(BodyMeasurement.user_id == user.id)
        .order_by(BodyMeasurement.tanggal.desc())
        .limit(1)
    )
    return float(berat) if berat is not None else None


@dataclass(frozen=True)
class Ringkasan:
    usia: int
    tinggi_cm: float
    berat_kg: float
    tdee: float
    target_kalori: int
    target_protein: int
    split_hari_ini: str | None   # kategori latihan hari ini, None = rest day
    nama_hari: str
    hari: date


def ringkas_profil(db: Session, user: User) -> Ringkasan:
    """Hanya untuk user yang sudah onboarding (user.profile tidak None)."""
    p = user.profile
    hari = hari_ini(p.zona_waktu)
    berat = berat_terbaru(db, user)
    usia = hitung_usia(p.tanggal_lahir, hari)
    tinggi = float(p.tinggi_cm)
    tdee = hitung_tdee(berat, tinggi, usia, p.jenis_kelamin, AKTIVITAS[p.aktivitas])
    return Ringkasan(
        usia=usia,
        tinggi_cm=tinggi,
        berat_kg=berat,
        tdee=tdee,
        target_kalori=round(tdee * float(p.program.kalori_multiplier)),
        target_protein=round(berat * float(p.program.protein_per_kg)),
        split_hari_ini=p.program.split_latihan[hari.weekday()],
        nama_hari=HARI_LIST[hari.weekday()],
        hari=hari,
    )


def _latihan_7_hari(db: Session, user: User) -> list[str]:
    sejak = clock.sekarang() - timedelta(days=7)
    rows = db.execute(
        select(WorkoutSession.mulai, WorkoutSession.split_hari, func.count(WorkoutSet.id))
        .outerjoin(WorkoutSet, WorkoutSet.session_id == WorkoutSession.id)
        .where(WorkoutSession.user_id == user.id, WorkoutSession.mulai >= sejak)
        .group_by(WorkoutSession.id)
        .order_by(WorkoutSession.mulai)
    ).all()
    zona = ZoneInfo(zona_user(user))
    return [
        f"{HARI_LIST[mulai.astimezone(zona).weekday()]}: {split or 'latihan'} ({jumlah_set} set)"
        for mulai, split, jumlah_set in rows
    ]


def _rencana_hari_ini(db: Session, user: User, r: Ringkasan) -> str:
    """Jadwal hari ini lengkap dengan gerakannya, supaya Buddy tidak mengarang gerakan."""
    quest = db.scalar(
        select(UserQuest).where(
            UserQuest.user_id == user.id, UserQuest.tipe == "daily", UserQuest.tanggal == r.hari
        )
    )
    if r.split_hari_ini is None:
        teks = f"Hari ini ({r.nama_hari}) jadwalnya rest day."
    else:
        gerakan = ", ".join(
            f"{e['nama']} {e['set']}x{e['rep']}"
            for e in gerakan_utama(get_data().exercises.get(r.split_hari_ini, []))
        )
        teks = f"Jadwal latihannya hari ini ({r.nama_hari}): {r.split_hari_ini} — {gerakan}."
    if quest is not None:
        tugas = ", ".join(
            f"{t['nama']} {t['target_set']}x{t['target_rep']}" if "target_set" in t
            else f"{t['nama']} {t['target']} {t['satuan']}"
            for t in quest.syarat["tugas"]
        )
        teks += f" Daily quest-nya hari ini ({quest.status}): {tugas}."
    return teks


def konteks_user(db: Session, user: User) -> str:
    """Ringkasan singkat tentang user untuk system prompt Buddy."""
    s = user.stats
    baris = [f"Nama: {user.nama}. Level {s.level}, Rank {s.rank}, streak {s.streak_hari} hari."]

    if user.profile is None:
        baris.append(
            "Dia belum mengisi profil tubuh dan program. Kalau relevan, ajak dia isi profil "
            "di aplikasi supaya saranmu lebih pas."
        )
        return "\n".join(baris)

    p, r = user.profile, ringkas_profil(db, user)
    baris.append(
        f"{p.jenis_kelamin.title()}, {r.usia} tahun, tinggi {r.tinggi_cm:g} cm, berat {r.berat_kg:g} kg, "
        f"aktivitas {p.aktivitas.replace('_', ' ')}."
    )
    baris.append(
        f"Program: {p.program.key_name}. Target harian: {r.target_kalori} kkal, protein {r.target_protein} g "
        f"(TDEE {round(r.tdee)} kkal)."
    )
    from app.services import fokus  # impor di sini: fokus memakai modul ini

    imt = fokus.info_imt(r.berat_kg, r.tinggi_cm)
    cocok = fokus.kecocokan_program(db, p.program.key_name, r.berat_kg, r.tinggi_cm)
    baris.append(f"IMT {imt.nilai:g} ({imt.label.lower()}).")
    if cocok.tingkat in ("perhatian", "tidak_disarankan"):
        baris.append(
            f"Catatan Sistem: program {p.program.key_name} {cocok.tingkat.replace('_', ' ')} untuk IMT-nya. "
            f"{cocok.pesan} Program yang lebih pas: {', '.join(cocok.saran) or '-'}. Dia bisa mengganti "
            "fokus di halaman Profil."
        )
    baris.append(_rencana_hari_ini(db, user, r))

    latihan = _latihan_7_hari(db, user)
    if latihan:
        baris.append("Latihan 7 hari terakhir: " + "; ".join(latihan) + ".")
    else:
        baris.append("Belum ada latihan yang tercatat 7 hari terakhir.")
    return "\n".join(baris)
