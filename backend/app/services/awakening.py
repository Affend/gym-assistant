"""
Tes Awakening — tes awal saat onboarding: push-up maksimal & plank terlama.

Hasilnya menentukan stat awal (STR dari push-up, END dari plank) dan dicatat sebagai sesi
latihan pertama, sehingga jadi patokan rekor pribadi (PR) berikutnya. Hanya bisa sekali.
"""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app import clock
from app.models import Exercise, WorkoutSession, WorkoutSet
from app.services.xp import Aksi, AksiDitolak, naikkan_stat

PUSHUP_MAKS_DIHITUNG = 60    # tiap 6 push-up = STR +1 (maks +10)
PLANK_MAKS_DIHITUNG = 300    # tiap 30 detik plank = END +1 (maks +10)


def stat_awal(pushup_maks: int | None, plank_detik: int | None) -> dict[str, int]:
    return {
        "str": 1 + min(pushup_maks or 0, PUSHUP_MAKS_DIHITUNG) // 6,
        "end": 1 + min(plank_detik or 0, PLANK_MAKS_DIHITUNG) // 30,
        "vit": 1,
        "disc": 1,
    }


def jalankan_awakening(db: Session, aksi: Aksi, pushup_maks: int | None, plank_detik: int | None) -> dict[str, int]:
    s = aksi.stats
    if s.awakening_at is not None:
        raise AksiDitolak("Tes Awakening sudah pernah dilakukan")
    sekarang = clock.sekarang()

    if pushup_maks or plank_detik:
        gerakan = {e.nama: e for e in db.scalars(select(Exercise).where(Exercise.nama.in_(["Push Up", "Plank"])))}
        sesi = WorkoutSession(user_id=aksi.user.id, mulai=sekarang, selesai=sekarang, catatan="Tes Awakening")
        db.add(sesi)
        db.flush()
        if pushup_maks and "Push Up" in gerakan:
            db.add(WorkoutSet(session_id=sesi.id, exercise_id=gerakan["Push Up"].id, set_ke=1,
                              rep=pushup_maks, created_at=sekarang))
        if plank_detik and "Plank" in gerakan:
            db.add(WorkoutSet(session_id=sesi.id, exercise_id=gerakan["Plank"].id, set_ke=1,
                              durasi_detik=plank_detik, created_at=sekarang))

    awal = stat_awal(pushup_maks, plank_detik)
    naikkan_stat(aksi, **awal)
    s.awakening_at = sekarang
    return awal
