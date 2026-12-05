"""
Catat latihan: mulai sesi → catat set → selesaikan sesi.

  - Tiap set langsung dapat XP (maks MAKS_SET_BER_XP_PER_HARI set per hari) dan langsung
    dicek ke quest yang aktif — quest selesai begitu set terakhirnya dicatat.
  - Saat sesi selesai: XP sesi (sekali per hari), rekor pribadi (PR), kenaikan STR/END.
  - Set hanya bisa diubah/dihapus selama sesi masih berjalan. Hapus set = XP-nya dikoreksi.
"""

from datetime import datetime, timedelta
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import clock
from app.models import Exercise, User, WorkoutSession, WorkoutSet, XpEvent
from app.services import profile as profile_svc
from app.services.leveling import (
    MAKS_PR_PER_SESI, MAKS_SET_BER_XP_PER_HARI, MIN_SET_SESI, XP_PER_SET, XP_PR, XP_SESI,
)
from app.services.quests import cek_quest_aktif
from app.services.xp import Aksi, AksiDitolak, beri_xp, naikkan_stat

SESI_MAKS = timedelta(hours=6)       # sesi yang lupa diselesaikan ditutup otomatis setelah ini
KARDIO_DETIK_END = 10 * 60           # kardio ≥ 10 menit dalam satu sesi → END +1
SET_BANYAK_END = 20                  # ≥ 20 set dalam satu sesi → END +1


def sesi_terbuka(db: Session, user: User) -> WorkoutSession | None:
    return db.scalar(
        select(WorkoutSession)
        .where(WorkoutSession.user_id == user.id, WorkoutSession.selesai.is_(None))
        .order_by(WorkoutSession.mulai.desc())
    )


def _pastikan_terbuka(sesi: WorkoutSession) -> None:
    if sesi.selesai is not None:
        raise AksiDitolak("Sesi ini sudah selesai — mulai sesi baru untuk mencatat latihan lagi")


def mulai_sesi(db: Session, aksi: Aksi, split_hari: str | None, catatan: str | None
               ) -> tuple[WorkoutSession, bool]:
    """Mulai sesi baru, atau kembalikan sesi yang masih berjalan. Return (sesi, baru?)."""
    ada = sesi_terbuka(db, aksi.user)
    if ada is not None:
        return ada, False
    if split_hari is None and aksi.user.profile is not None:
        hari = profile_svc.hari_ini(aksi.user.profile.zona_waktu)
        split_hari = aksi.user.profile.program.split_latihan[hari.weekday()]
    sesi = WorkoutSession(user_id=aksi.user.id, mulai=clock.sekarang(), split_hari=split_hari, catatan=catatan)
    db.add(sesi)
    db.flush()
    return sesi, True


def _set_ber_xp_hari_ini(db: Session, user: User) -> int:
    """Jumlah set hari ini yang sudah memberi XP (yang dihapus tidak dihitung)."""
    zona = profile_svc.zona_user(user)
    awal = profile_svc.awal_hari(profile_svc.hari_ini(zona), zona)
    dikoreksi = select(XpEvent.sumber_id).where(XpEvent.user_id == user.id, XpEvent.sumber == "koreksi")
    return db.scalar(
        select(func.count()).select_from(XpEvent).where(
            XpEvent.user_id == user.id, XpEvent.sumber == "set",
            XpEvent.created_at >= awal, XpEvent.created_at < awal + timedelta(days=1),
            XpEvent.sumber_id.not_in(dikoreksi),
        )
    )


def tambah_set(db: Session, aksi: Aksi, sesi: WorkoutSession, exercise_id: int, rep: int | None,
               beban_kg: Decimal | None, durasi_detik: int | None) -> WorkoutSet:
    _pastikan_terbuka(sesi)
    ex = db.get(Exercise, exercise_id)
    if ex is None:
        raise AksiDitolak(f"Gerakan dengan id {exercise_id} tidak ada (lihat GET /exercises)", 422)
    set_ke = db.scalar(
        select(func.count()).where(WorkoutSet.session_id == sesi.id, WorkoutSet.exercise_id == ex.id)
    ) + 1
    ws = WorkoutSet(session_id=sesi.id, exercise_id=ex.id, set_ke=set_ke, rep=rep, beban_kg=beban_kg,
                    durasi_detik=durasi_detik, created_at=clock.sekarang())
    db.add(ws)
    db.flush()
    if _set_ber_xp_hari_ini(db, aksi.user) < MAKS_SET_BER_XP_PER_HARI:
        beri_xp(db, aksi, "set", XP_PER_SET, f"Set {ex.nama}", ws.id)
    cek_quest_aktif(db, aksi)
    return ws


def ubah_set(db: Session, aksi: Aksi, sesi: WorkoutSession, ws: WorkoutSet, perubahan: dict) -> WorkoutSet:
    _pastikan_terbuka(sesi)
    for kolom in ("rep", "beban_kg", "durasi_detik"):
        if kolom in perubahan:
            setattr(ws, kolom, perubahan[kolom])
    if not (ws.rep or ws.durasi_detik):
        raise AksiDitolak("Isi rep atau durasi_detik (minimal salah satu lebih dari 0)", 422)
    db.flush()
    cek_quest_aktif(db, aksi)   # quest yang sudah selesai tidak dibatalkan
    return ws


def hapus_set(db: Session, aksi: Aksi, sesi: WorkoutSession, ws: WorkoutSet) -> None:
    _pastikan_terbuka(sesi)
    xp = db.scalar(select(XpEvent.jumlah).where(
        XpEvent.user_id == aksi.user.id, XpEvent.sumber == "set", XpEvent.sumber_id == ws.id))
    if xp:
        nama = db.scalar(select(Exercise.nama).where(Exercise.id == ws.exercise_id))
        beri_xp(db, aksi, "koreksi", -xp, f"Set {nama} dihapus", ws.id)
    db.delete(ws)
    db.flush()


def hapus_sesi(db: Session, aksi: Aksi, sesi: WorkoutSession) -> None:
    """Batalkan sesi yang masih berjalan beserta semua set-nya."""
    _pastikan_terbuka(sesi)
    for ws in db.scalars(select(WorkoutSet).where(WorkoutSet.session_id == sesi.id)).all():
        hapus_set(db, aksi, sesi, ws)
    db.delete(sesi)
    db.flush()


# =========================================================================
# SELESAI SESI: XP sesi, rekor pribadi, stat
# =========================================================================

def skor_set(ws: WorkoutSet) -> tuple[str, float] | None:
    """Ukuran performa satu set, untuk membandingkan rekor pada gerakan yang sama."""
    beban = float(ws.beban_kg or 0)
    if beban > 0 and ws.rep:
        return "beban", beban * (1 + ws.rep / 30)   # perkiraan 1RM (rumus Epley)
    if ws.rep:
        return "rep", float(ws.rep)
    if ws.durasi_detik:
        return "detik", float(ws.durasi_detik)
    return None


def _ket_set(ws: WorkoutSet) -> str:
    if ws.beban_kg and ws.rep:
        return f"{float(ws.beban_kg):g} kg x {ws.rep}"
    if ws.rep:
        return f"{ws.rep} rep"
    return f"{ws.durasi_detik} detik"


def _rekor_baru(db: Session, user: User, sesi: WorkoutSession, rows: list) -> list[tuple]:
    """Gerakan yang performa terbaiknya di sesi ini melewati rekor sebelumnya → [(set, gerakan)]."""
    terbaik: dict[tuple, tuple] = {}
    for ws, ex in rows:
        sk = skor_set(ws)
        if sk is None:
            continue
        key = (ex.id, sk[0])
        if key not in terbaik or sk[1] > terbaik[key][0]:
            terbaik[key] = (sk[1], ws, ex)
    if not terbaik:
        return []

    lama: dict[tuple, float] = {}
    sebelumnya = db.scalars(
        select(WorkoutSet).join(WorkoutSession, WorkoutSet.session_id == WorkoutSession.id).where(
            WorkoutSession.user_id == user.id, WorkoutSet.session_id != sesi.id,
            WorkoutSet.exercise_id.in_({k[0] for k in terbaik}), WorkoutSet.created_at < sesi.mulai,
        )
    ).all()
    for ws in sebelumnya:
        if sk := skor_set(ws):
            key = (ws.exercise_id, sk[0])
            lama[key] = max(lama.get(key, 0), sk[1])

    per_gerakan: dict[int, tuple] = {}   # satu gerakan maksimal satu PR per sesi
    for key, (nilai, ws, ex) in terbaik.items():
        if key in lama and nilai > lama[key] + 1e-9:
            rasio = nilai / lama[key]
            if ex.id not in per_gerakan or rasio > per_gerakan[ex.id][0]:
                per_gerakan[ex.id] = (rasio, ws, ex)
    urut = sorted(per_gerakan.values(), key=lambda x: x[0], reverse=True)
    return [(ws, ex) for _, ws, ex in urut]


def _sesi_ber_xp(db: Session, user: User, mulai_sesi: datetime) -> bool:
    """Sudah ada sesi lain di hari yang sama yang mendapat XP sesi?"""
    zona = profile_svc.zona_user(user)
    awal = profile_svc.awal_hari(profile_svc.tanggal_lokal(mulai_sesi, zona), zona)
    return db.scalar(
        select(func.count()).select_from(XpEvent)
        .join(WorkoutSession, XpEvent.sumber_id == WorkoutSession.id)
        .where(XpEvent.user_id == user.id, XpEvent.sumber == "sesi",
               WorkoutSession.mulai >= awal, WorkoutSession.mulai < awal + timedelta(days=1))
    ) > 0


def selesaikan_sesi(db: Session, aksi: Aksi, sesi: WorkoutSession, selesai_at: datetime | None = None) -> None:
    _pastikan_terbuka(sesi)
    rows = db.execute(
        select(WorkoutSet, Exercise).join(Exercise, WorkoutSet.exercise_id == Exercise.id)
        .where(WorkoutSet.session_id == sesi.id).order_by(WorkoutSet.id)
    ).all()
    sesi.selesai = selesai_at or clock.sekarang()
    if not rows:
        return

    if len(rows) >= MIN_SET_SESI and not _sesi_ber_xp(db, aksi.user, sesi.mulai):
        beri_xp(db, aksi, "sesi", XP_SESI, f"Sesi latihan selesai ({len(rows)} set)", sesi.id)

    rekor = _rekor_baru(db, aksi.user, sesi, rows)[:MAKS_PR_PER_SESI]
    for ws, ex in rekor:
        beri_xp(db, aksi, "pr", XP_PR, f"Rekor baru {ex.nama}: {_ket_set(ws)}", ws.id)

    set_kekuatan = sum(1 for _, ex in rows if ex.kategori != "kardio")
    kardio_detik = sum(ws.durasi_detik or 0 for ws, ex in rows if ex.kategori == "kardio")
    naikkan_stat(
        aksi,
        str=(1 if set_kekuatan >= MIN_SET_SESI else 0) + len(rekor),
        end=(1 if kardio_detik >= KARDIO_DETIK_END else 0) + (1 if len(rows) >= SET_BANYAK_END else 0),
    )
