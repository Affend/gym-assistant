"""
"System" — pengatur dunia game.

Pekerjaan yang biasanya dijalankan scheduler tengah malam dikerjakan saat user membuka
aplikasi (lazy). Hasilnya sama, tapi:
  - tidak ada yang terlewat walau server/laptop mati semalaman,
  - tiap user diproses sesuai zona waktunya sendiri,
  - aman walau backend jalan di beberapa proses (baris player_stats dikunci per user).
"""

from datetime import timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import clock
from app.models import User, UserQuest, WorkoutSession, WorkoutSet
from app.services import profile as profile_svc
from app.services.quests import buat_penalti
from app.services.workouts import SESI_MAKS, selesaikan_sesi
from app.services.xp import Aksi, kunci


def rapikan(db: Session, aksi: Aksi) -> None:
    """
    1. Sesi latihan yang lupa diselesaikan (> 6 jam) ditutup otomatis — XP-nya tetap didapat.
    2. Quest yang lewat batas waktu → gagal (Ujian Rank → kadaluarsa).
    3. Kemarin tidak ada quest harian yang selesai → streak putus. Kalau yang bolong cuma
       kemarin, muncul Quest Penalti hari ini untuk memulihkan streak.
    """
    user, stats = aksi.user, aksi.stats
    sekarang = clock.sekarang()

    lupa = db.scalars(select(WorkoutSession).where(
        WorkoutSession.user_id == user.id, WorkoutSession.selesai.is_(None),
        WorkoutSession.mulai < sekarang - SESI_MAKS,
    )).all()
    for sesi in lupa:
        terakhir = db.scalar(select(func.max(WorkoutSet.created_at)).where(WorkoutSet.session_id == sesi.id))
        selesaikan_sesi(db, aksi, sesi, selesai_at=terakhir or sesi.mulai)

    lewat = db.scalars(select(UserQuest).where(
        UserQuest.user_id == user.id, UserQuest.status == "aktif", UserQuest.berakhir_at <= sekarang,
    )).all()
    for q in lewat:
        q.status = "kadaluarsa" if q.tipe == "ujian_rank" else "gagal"

    hari = profile_svc.hari_ini(profile_svc.zona_user(user))
    terakhir_aktif = stats.terakhir_aktif
    if stats.streak_hari > 0 and (terakhir_aktif is None or terakhir_aktif < hari - timedelta(days=1)):
        streak_lama, stats.streak_hari = stats.streak_hari, 0
        if terakhir_aktif == hari - timedelta(days=2) and user.profile is not None:
            buat_penalti(db, user, hari, streak_lama)
    db.flush()


def mulai_aksi(db: Session, user: User) -> Aksi:
    """Kunci data leveling user lalu rapikan urusan yang tertunda. Panggil di awal tiap endpoint."""
    aksi = kunci(db, user)
    rapikan(db, aksi)
    return aksi
