"""
Generator Daily Quest.

Alur:
  1. Hari latihan → AI memilih gerakan dari split hari ini + target set/rep, dalam
     format JSON yang dikunci schema (structured output Ollama).
  2. Backend MEMVALIDASI hasil AI: gerakan harus dari daftar, set dibatasi sesuai rank,
     format rep dicek. XP hadiah ditentukan backend, bukan AI.
  3. AI gagal / jawabannya tidak valid → quest dari template (gerakan default program).
  4. Rest day → Recovery Quest (stretching, jalan kaki, tidur) — tetap dihitung streak.

Progres quest latihan dihitung dari set yang dicatat user. Begitu syaratnya terpenuhi,
quest langsung selesai (XP, streak, stat) — tidak perlu menunggu sesi latihan ditutup.

Jenis quest lain:
  - Penalti   : muncul kalau kemarin quest harian terlewat. Selesaikan hari ini → streak pulih.
  - Ujian Rank: dibuka saat level mencapai batas rank. Lulus → naik rank, level tidak terkunci lagi.
"""

import logging
import re
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from pydantic import BaseModel, ValidationError
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import clock
from app.models import Exercise, User, UserQuest, WorkoutSession, WorkoutSet
from app.services import profile as profile_svc
from app.services.ai import OllamaError, chat_json
from app.services.leveling import (
    MAKS_BONUS_STREAK, STAT_NAIK_RANK, XP_DAILY, XP_PENALTI, XP_STREAK_PER_HARI, XP_UJIAN_RANK,
    batas_level, info_level, rank_berikutnya,
)
from app.services.xp import Aksi, AksiDitolak, beri_xp, naik_rank, naikkan_stat

log = logging.getLogger(__name__)

DAILY_XP = XP_DAILY
JUMLAH_GERAKAN = (2, 4)  # min, maks gerakan per quest
MAX_SET = {"E": 3, "D": 4, "C": 4, "B": 5, "A": 5, "S": 6}
JUDUL_MAKS, DESKRIPSI_MAKS = 80, 300
_REP_VALID = re.compile(r"^(max|\d{1,3}(-\d{1,3})?( (detik|menit|per kaki))?)$")

RECOVERY_TUGAS = [
    {"nama": "Stretching / mobility", "target": 10, "satuan": "menit"},
    {"nama": "Jalan kaki santai", "target": 7000, "satuan": "langkah"},
    {"nama": "Tidur cukup", "target": 7, "satuan": "jam"},
]


class _TugasAI(BaseModel):
    latihan: str
    set: int
    rep: str


class _QuestAI(BaseModel):
    judul: str
    deskripsi: str
    tugas: list[_TugasAI]


def _schema(nama_gerakan: list[str]) -> dict:
    return {
        "type": "object",
        "properties": {
            "judul": {"type": "string"},
            "deskripsi": {"type": "string"},
            "tugas": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "latihan": {"type": "string", "enum": nama_gerakan},
                        "set": {"type": "integer"},
                        "rep": {"type": "string"},
                    },
                    "required": ["latihan", "set", "rep"],
                },
            },
        },
        "required": ["judul", "deskripsi", "tugas"],
    }


def _prompt(user: User, split: str, gerakan: list[Exercise], max_set: int) -> list[dict]:
    s = user.stats
    daftar = "\n".join(f"- {e.nama} (default {e.jml_set} set x {e.rep})" for e in gerakan)
    sistem = (
        "Kamu adalah sistem quest di aplikasi gym bergaya game RPG. Tugasmu membuat Daily Quest "
        "latihan untuk satu user. Jawab HANYA dengan JSON sesuai schema."
    )
    user_msg = (
        f"User: Rank {s.rank}, Level {s.level}, streak {s.streak_hari} hari, program {user.profile.program.key_name}.\n"
        f"Latihan hari ini: {split}.\n"
        f"Gerakan yang boleh dipilih:\n{daftar}\n\n"
        f"Aturan:\n"
        f"- Pilih {JUMLAH_GERAKAN[0]}-{JUMLAH_GERAKAN[1]} gerakan berbeda dari daftar.\n"
        f"- set: 1 sampai {max_set}. Rank E itu pemula, jangan terlalu berat.\n"
        f"- rep: contoh \"8-10\", \"12\", \"max\", \"60 detik\", \"20 menit\".\n"
        f"- judul: pendek bergaya quest game, bahasa Indonesia, maksimal 8 kata.\n"
        f"- deskripsi: 1-2 kalimat penyemangat, bahasa santai."
    )
    return [{"role": "system", "content": sistem}, {"role": "user", "content": user_msg}]


def _tugas_dari_ai(hasil: _QuestAI, gerakan: list[Exercise], max_set: int) -> list[dict]:
    per_nama = {e.nama: e for e in gerakan}
    tugas, dipakai = [], set()
    for t in hasil.tugas:
        e = per_nama.get(t.latihan)
        if e is None or e.id in dipakai:
            continue
        dipakai.add(e.id)
        rep = t.rep.strip().lower()
        tugas.append({
            "exercise_id": e.id,
            "nama": e.nama,
            "target_set": max(1, min(t.set, max_set)),
            "target_rep": rep if _REP_VALID.match(rep) else e.rep,
        })
    if len(tugas) < JUMLAH_GERAKAN[0]:
        raise ValueError(f"AI hanya memberi {len(tugas)} gerakan valid")
    return tugas[: JUMLAH_GERAKAN[1]]


def _tugas_template(gerakan: list[Exercise], max_set: int) -> list[dict]:
    return [
        {"exercise_id": e.id, "nama": e.nama, "target_set": min(e.jml_set, max_set), "target_rep": e.rep}
        for e in gerakan[: JUMLAH_GERAKAN[1]]
    ]


def _berakhir(hari: date, zona: str) -> datetime:
    return datetime.combine(hari + timedelta(days=1), time.min, tzinfo=ZoneInfo(zona))


def rancang_daily_quest(db: Session, user: User, hari: date) -> UserQuest:
    """Rancang quest harian (belum disimpan). User wajib sudah onboarding."""
    p = user.profile
    split = p.program.split_latihan[hari.weekday()]
    quest = UserQuest(
        user_id=user.id, tipe="daily", tanggal=hari, xp_reward=DAILY_XP, status="aktif",
        berakhir_at=_berakhir(hari, p.zona_waktu), created_at=clock.sekarang(),
    )

    if split is None:
        quest.judul = "Recovery Day: Isi Ulang Tenaga"
        quest.deskripsi = "Otot tumbuh saat istirahat. Selesaikan pemulihan hari ini supaya streak tetap jalan."
        quest.syarat = {"jenis": "recovery", "split": None, "sumber": "template", "tugas": RECOVERY_TUGAS}
        quest.dibuat_ai = False
        return quest

    gerakan = db.scalars(
        select(Exercise).where(Exercise.kategori == split, Exercise.utama.is_(True)).order_by(Exercise.id)
    ).all()
    max_set = MAX_SET[user.stats.rank]
    db.commit()  # tutup transaksi baca sebelum menunggu AI beberapa detik

    try:
        mentah = chat_json(_prompt(user, split, gerakan, max_set), _schema([e.nama for e in gerakan]),
                           options={"temperature": 0.6})
        hasil = _QuestAI.model_validate(mentah)
        tugas = _tugas_dari_ai(hasil, gerakan, max_set)
        quest.judul = hasil.judul.strip()[:JUDUL_MAKS] or f"Quest Harian: {split.title()}"
        quest.deskripsi = hasil.deskripsi.strip()[:DESKRIPSI_MAKS] or None
        sumber, quest.dibuat_ai = "ai", True
    except (OllamaError, ValidationError, ValueError) as e:
        log.warning("Quest AI gagal (%s) — pakai template.", e)
        tugas = _tugas_template(gerakan, max_set)
        quest.judul = f"Quest Harian: Latihan {split.title()}"
        quest.deskripsi = "Selesaikan semua gerakan di bawah untuk klaim XP hari ini."
        sumber, quest.dibuat_ai = "template", False

    quest.syarat = {"jenis": "latihan", "split": split, "sumber": sumber, "tugas": tugas}
    return quest


def daily_quest_hari_ini(db: Session, user: User) -> UserQuest:
    """Ambil daily quest hari ini; buat kalau belum ada. Aman dipanggil bersamaan."""
    hari = profile_svc.hari_ini(user.profile.zona_waktu)
    cari = select(UserQuest).where(
        UserQuest.user_id == user.id, UserQuest.tipe == "daily", UserQuest.tanggal == hari
    )
    ada = db.scalar(cari)
    if ada is not None:
        return ada

    quest = rancang_daily_quest(db, user, hari)
    db.add(quest)
    try:
        db.commit()
    except IntegrityError:
        # Request lain sudah membuat quest hari ini duluan (unique index uq_user_quests_daily).
        db.rollback()
        ada = db.scalar(cari)
        if ada is None:
            raise
        return ada
    return quest


# =========================================================================
# PROGRES QUEST
# =========================================================================

_REP_SYARAT = re.compile(r"^(\d{1,3})(?:-\d{1,3})?(?: (detik|menit|per kaki))?$")
DETIK_MIN_UJIAN = 30   # set berbasis waktu yang dihitung di Ujian Rank minimal 30 detik


def syarat_set(target_rep: str) -> tuple[str, int]:
    """
    Syarat minimal satu set dari target rep quest:
      "8-10" → rep ≥ 8      "12 per kaki" → rep ≥ 12     "max" → apa saja asal dikerjakan
      "60 detik" → durasi ≥ 60 detik      "20-30 menit" → durasi ≥ 20 menit
    """
    t = target_rep.strip().lower()
    m = _REP_SYARAT.match(t)
    if t == "max" or not m:
        return "bebas", 1
    angka, satuan = int(m.group(1)), m.group(2)
    if satuan == "detik":
        return "detik", angka
    if satuan == "menit":
        return "detik", angka * 60
    return "rep", angka


def set_memenuhi(ws: WorkoutSet, syarat: tuple[str, int]) -> bool:
    jenis, minimal = syarat
    if jenis == "detik":
        return (ws.durasi_detik or 0) >= minimal
    if jenis == "rep":
        return (ws.rep or 0) >= minimal
    return (ws.rep or 0) >= 1 or (ws.durasi_detik or 0) >= 1


def _set_dalam(db: Session, user: User, mulai: datetime, akhir: datetime) -> list[WorkoutSet]:
    """Set milik user yang dicatat dalam rentang waktu [mulai, akhir)."""
    return db.scalars(
        select(WorkoutSet)
        .join(WorkoutSession, WorkoutSet.session_id == WorkoutSession.id)
        .where(WorkoutSession.user_id == user.id, WorkoutSet.created_at >= mulai,
               WorkoutSet.created_at < akhir)
        .order_by(WorkoutSet.created_at, WorkoutSet.id)
    ).all()


def _p(nilai: float, target: float) -> dict:
    return {"nilai": nilai, "target": target, "tuntas": nilai >= target}


def _progres_ujian(db: Session, user: User, q: UserQuest, zona: str) -> list[dict]:
    """Ujian dinilai per hari: hari terbaik dalam masa ujian yang dipakai."""
    t_set, t_gerakan = (t["target"] for t in q.syarat["tugas"])
    per_hari: dict[date, list[WorkoutSet]] = {}
    for ws in _set_dalam(db, user, q.created_at, q.berakhir_at):
        if (ws.rep or 0) >= 1 or (ws.durasi_detik or 0) >= DETIK_MIN_UJIAN:
            per_hari.setdefault(profile_svc.tanggal_lokal(ws.created_at, zona), []).append(ws)

    def skor(k):
        return min(k[0] / t_set, 1) + min(k[1] / t_gerakan, 1)

    terbaik = (0, 0)
    for daftar in per_hari.values():
        kandidat = (len(daftar), len({ws.exercise_id for ws in daftar}))
        if skor(kandidat) > skor(terbaik):
            terbaik = kandidat
    return [_p(terbaik[0], t_set), _p(terbaik[1], t_gerakan)]


def progres_quest(db: Session, user: User, q: UserQuest) -> list[dict]:
    """Progres tiap tugas: {"nilai", "target", "tuntas"}. Quest selesai memakai catatan saat selesai."""
    if q.status == "selesai" and q.progres.get("tugas"):
        return q.progres["tugas"]
    tugas, jenis = q.syarat["tugas"], q.syarat["jenis"]
    if jenis == "recovery":
        lapor = q.progres.get("lapor", {})
        return [_p(lapor.get(str(i), 0), t["target"]) for i, t in enumerate(tugas)]
    zona = profile_svc.zona_user(user)
    if jenis == "ujian":
        return _progres_ujian(db, user, q, zona)

    awal = profile_svc.awal_hari(q.tanggal, zona)
    sets = _set_dalam(db, user, awal, q.berakhir_at or awal + timedelta(days=1))
    hasil = []
    for t in tugas:
        syarat = syarat_set(t["target_rep"])
        n = sum(1 for ws in sets if ws.exercise_id == t["exercise_id"] and set_memenuhi(ws, syarat))
        hasil.append(_p(min(n, t["target_set"]), t["target_set"]))
    return hasil


def persen(progres: list[dict]) -> float:
    if not progres:
        return 0.0
    return round(100 * sum(min(p["nilai"] / p["target"], 1) for p in progres) / len(progres), 1)


# =========================================================================
# PENYELESAIAN QUEST, STREAK
# =========================================================================

def catat_streak(aksi: Aksi, hari: date) -> None:
    """Hari `hari` dihitung aktif: streak +1 kalau kemarin juga aktif, selain itu mulai dari 1."""
    s = aksi.stats
    if s.terakhir_aktif is not None and s.terakhir_aktif >= hari:
        return
    s.streak_hari = s.streak_hari + 1 if s.terakhir_aktif == hari - timedelta(days=1) else 1
    s.terakhir_aktif = hari
    s.streak_terpanjang = max(s.streak_terpanjang, s.streak_hari)


def _pulihkan_streak(aksi: Aksi, q: UserQuest) -> None:
    """Quest penalti selesai: hari yang bolong dianggap tertutup, streak lama disambung lagi."""
    s = aksi.stats
    bolong = date.fromisoformat(q.syarat["hari_bolong"])
    s.streak_hari += q.syarat.get("streak_dipulihkan", 0)
    s.terakhir_aktif = max(s.terakhir_aktif or bolong, bolong)
    s.streak_terpanjang = max(s.streak_terpanjang, s.streak_hari)


def selesaikan_quest(db: Session, aksi: Aksi, q: UserQuest, progres: list[dict]) -> None:
    q.status = "selesai"
    q.selesai_at = clock.sekarang()
    q.progres = {**q.progres, "tugas": progres}

    if q.tipe == "ujian_rank":
        naik_rank(aksi, q.syarat["target_rank"])   # sebelum XP, supaya level langsung lepas dari gerbang
        n = STAT_NAIK_RANK
        naikkan_stat(aksi, str=n, end=n, vit=n, disc=n)
    beri_xp(db, aksi, "quest", q.xp_reward, f"Quest selesai: {q.judul}", q.id)

    if q.tipe == "daily":
        catat_streak(aksi, q.tanggal)
        bonus = min(XP_STREAK_PER_HARI * (aksi.stats.streak_hari - 1), MAKS_BONUS_STREAK)
        if bonus > 0:
            beri_xp(db, aksi, "bonus", bonus, f"Bonus streak {aksi.stats.streak_hari} hari", q.id)
        naikkan_stat(aksi, disc=1, vit=1 if q.syarat["jenis"] == "recovery" else 0)
    elif q.tipe == "penalti":
        _pulihkan_streak(aksi, q)
        naikkan_stat(aksi, disc=1)
    aksi.quest_selesai.append(q)


def cek_quest_aktif(db: Session, aksi: Aksi) -> None:
    """Selesaikan semua quest latihan/ujian yang syaratnya sudah terpenuhi."""
    sekarang = clock.sekarang()
    aktif = db.scalars(
        select(UserQuest)
        .where(UserQuest.user_id == aksi.user.id, UserQuest.status == "aktif")
        .order_by(UserQuest.id)
    ).all()
    for q in aktif:
        if q.syarat["jenis"] == "recovery" or (q.berakhir_at and q.berakhir_at <= sekarang):
            continue
        progres = progres_quest(db, aksi.user, q)
        if all(p["tuntas"] for p in progres):
            selesaikan_quest(db, aksi, q, progres)


BATAS_LAPOR = {"menit": 600, "langkah": 100_000, "jam": 24}


def lapor_recovery(db: Session, aksi: Aksi, q: UserQuest, indeks: int, nilai: float) -> None:
    """User melaporkan tugas Recovery Quest (mis. sudah stretching 10 menit)."""
    if q.syarat["jenis"] != "recovery":
        raise AksiDitolak("Quest ini selesai otomatis dari latihan yang kamu catat, bukan dilaporkan manual")
    if q.status != "aktif" or (q.berakhir_at and q.berakhir_at <= clock.sekarang()):
        raise AksiDitolak("Quest ini sudah tidak aktif")
    tugas = q.syarat["tugas"]
    if not 0 <= indeks < len(tugas):
        raise AksiDitolak(f"Tugas nomor {indeks} tidak ada (pilih 0-{len(tugas) - 1})", 422)
    batas = BATAS_LAPOR.get(tugas[indeks].get("satuan"), 100_000)
    if not 0 <= nilai <= batas:
        raise AksiDitolak(f"Nilai untuk {tugas[indeks]['nama']} harus 0-{batas} {tugas[indeks]['satuan']}", 422)

    q.progres = {**q.progres, "lapor": {**q.progres.get("lapor", {}), str(indeks): nilai}}
    progres = progres_quest(db, aksi.user, q)
    if all(p["tuntas"] for p in progres):
        selesaikan_quest(db, aksi, q, progres)


# =========================================================================
# QUEST PENALTI & UJIAN RANK
# =========================================================================

PENALTI_GERAKAN = (("Push Up", 3, "10"), ("Plank", 2, "45 detik"))


def buat_penalti(db: Session, user: User, hari: date, streak_lama: int) -> UserQuest | None:
    """Quest penalti hari ini: bisa dikerjakan di rumah, menyelamatkan streak yang putus kemarin."""
    nama = [n for n, _, _ in PENALTI_GERAKAN]
    gerakan = {e.nama: e for e in db.scalars(select(Exercise).where(Exercise.nama.in_(nama)))}
    tugas = [
        {"exercise_id": gerakan[n].id, "nama": n, "target_set": jml_set, "target_rep": rep}
        for n, jml_set, rep in PENALTI_GERAKAN if n in gerakan
    ]
    if not tugas:
        log.warning("Gerakan untuk quest penalti (%s) tidak ada di database — penalti dilewati.", nama)
        return None
    q = UserQuest(
        user_id=user.id, tipe="penalti", status="aktif", dibuat_ai=False, xp_reward=XP_PENALTI,
        judul=f"Penalti: Selamatkan Streak {streak_lama} Hari",
        deskripsi=(f"Kemarin quest harian terlewat. Selesaikan sebelum tengah malam untuk "
                   f"memulihkan streak {streak_lama} hari-mu."),
        syarat={"jenis": "latihan", "split": None, "sumber": "penalti", "tugas": tugas,
                "streak_dipulihkan": streak_lama, "hari_bolong": (hari - timedelta(days=1)).isoformat()},
        tanggal=hari, berakhir_at=_berakhir(hari, profile_svc.zona_user(user)), created_at=clock.sekarang(),
    )
    db.add(q)
    return q


# target rank → (set dalam satu hari, gerakan berbeda di hari yang sama)
UJIAN_RANK = {"D": (15, 4), "C": (20, 5), "B": (25, 5), "A": (30, 6), "S": (35, 6)}
MASA_UJIAN_HARI = 3


def mulai_ujian_rank(db: Session, aksi: Aksi) -> UserQuest:
    s = aksi.stats
    ada = db.scalar(select(UserQuest).where(
        UserQuest.user_id == aksi.user.id, UserQuest.tipe == "ujian_rank", UserQuest.status == "aktif"))
    if ada is not None:
        return ada
    target = rank_berikutnya(s.rank)
    if target is None:
        raise AksiDitolak("Kamu sudah Rank S — rank tertinggi")
    info = info_level(s.total_xp, s.rank)
    if not info.siap_ujian:
        raise AksiDitolak(f"Ujian Rank {target} terbuka di Level {batas_level(s.rank)}. "
                          f"Sekarang kamu Level {info.level}")
    jml_set, jml_gerakan = UJIAN_RANK[target]
    zona = profile_svc.zona_user(aksi.user)
    hari = profile_svc.hari_ini(zona)
    q = UserQuest(
        user_id=aksi.user.id, tipe="ujian_rank", status="aktif", dibuat_ai=False, xp_reward=XP_UJIAN_RANK,
        judul=f"Ujian Rank {target}",
        deskripsi=(f"Buktikan kamu layak jadi Rank {target}: dalam satu hari, selesaikan {jml_set} set "
                   f"dari minimal {jml_gerakan} gerakan berbeda. Waktumu {MASA_UJIAN_HARI} hari."),
        syarat={"jenis": "ujian", "split": None, "target_rank": target, "tugas": [
            {"nama": "Set dalam satu hari", "target": jml_set, "satuan": "set"},
            {"nama": "Gerakan berbeda di hari yang sama", "target": jml_gerakan, "satuan": "gerakan"},
        ]},
        tanggal=hari, berakhir_at=_berakhir(hari + timedelta(days=MASA_UJIAN_HARI - 1), zona),
        created_at=clock.sekarang(),
    )
    db.add(q)
    db.flush()
    return q
