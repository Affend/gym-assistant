"""
Jadwal latihan minggu ini (Senin–Minggu) dari program user.

Gerakan tiap hari diambil dari split program; jumlah set dibatasi sesuai rank, sama seperti
daily quest. Ikut disertakan catatan minggu ini: berapa set yang sudah dicatat dan status
daily quest per hari, supaya frontend bisa menandai hari yang sudah beres.
"""

from collections import Counter
from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Exercise, User, UserQuest, WorkoutSession, WorkoutSet
from app.services import profile as profile_svc
from app.services.gym import HARI_LIST
from app.services.quests import MAX_SET


def jadwal_minggu(db: Session, user: User) -> dict:
    p = user.profile
    zona = p.zona_waktu
    hari_ini = profile_svc.hari_ini(zona)
    senin = hari_ini - timedelta(days=hari_ini.weekday())
    senin_depan = senin + timedelta(days=7)
    maks_set = MAX_SET[user.stats.rank]
    split = p.program.split_latihan

    gerakan: dict[str, list[dict]] = {}
    for e in db.scalars(
        select(Exercise)
        .where(Exercise.kategori.in_({s for s in split if s}), Exercise.utama.is_(True))
        .order_by(Exercise.id)
    ):
        gerakan.setdefault(e.kategori, []).append(
            {"id": e.id, "nama": e.nama, "set": min(e.jml_set, maks_set), "rep": e.rep}
        )

    waktu_set = db.scalars(
        select(WorkoutSet.created_at)
        .join(WorkoutSession, WorkoutSet.session_id == WorkoutSession.id)
        .where(
            WorkoutSession.user_id == user.id,
            WorkoutSet.created_at >= profile_svc.awal_hari(senin, zona),
            WorkoutSet.created_at < profile_svc.awal_hari(senin_depan, zona),
        )
    )
    jumlah_set = Counter(profile_svc.tanggal_lokal(w, zona) for w in waktu_set)
    status_quest = dict(db.execute(
        select(UserQuest.tanggal, UserQuest.status).where(
            UserQuest.user_id == user.id, UserQuest.tipe == "daily",
            UserQuest.tanggal >= senin, UserQuest.tanggal < senin_depan,
        )
    ).all())

    hari = []
    for i, nama_hari in enumerate(HARI_LIST):
        tanggal = senin + timedelta(days=i)
        hari.append({
            "indeks": i,
            "hari": nama_hari,
            "tanggal": tanggal,
            "split": split[i],
            "gerakan": gerakan.get(split[i], []) if split[i] else [],
            "hari_ini": tanggal == hari_ini,
            "jumlah_set": jumlah_set.get(tanggal, 0),
            "status_quest": status_quest.get(tanggal),
        })

    return {
        "program": p.program.key_name,
        "deskripsi_program": p.program.deskripsi,
        "rank": user.stats.rank,
        "maks_set": maks_set,
        "minggu_mulai": senin,
        "hari": hari,
    }


def ringkas_jadwal(db: Session, user: User) -> str:
    """Jadwal seminggu sebagai daftar per hari untuk Buddy (dipakai saat user bertanya dari halaman Jadwal)."""
    j = jadwal_minggu(db, user)
    baris = [f"Program {j['program']}, Rank {j['rank']} (maksimal {j['maks_set']} set per gerakan)."]
    for h in j["hari"]:
        tanda = " ← hari ini" if h["hari_ini"] else ""
        if not h["split"]:
            baris.append(f"- {h['hari']}: rest day (pemulihan){tanda}")
            continue
        gerakan = ", ".join(f"{g['nama']} {g['set']}x{g['rep']}" for g in h["gerakan"])
        baris.append(f"- {h['hari']}: latihan {h['split']} — {gerakan}{tanda}")
    return "\n".join(baris)
