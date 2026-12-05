"""
Generator Daily Quest.

Alur:
  1. Hari latihan → AI memilih gerakan dari split hari ini + target set/rep, dalam
     format JSON yang dikunci schema (structured output Ollama).
  2. Backend MEMVALIDASI hasil AI: gerakan harus dari daftar, set dibatasi sesuai rank,
     format rep dicek. XP hadiah ditentukan backend, bukan AI.
  3. AI gagal / jawabannya tidak valid → quest dari template (gerakan default program).
  4. Rest day → Recovery Quest (stretching, jalan kaki, tidur) — tetap dihitung streak.

Pengecekan progres & pemberian XP saat quest selesai dibuat di Fase 3.
"""

import logging
import re
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from pydantic import BaseModel, ValidationError
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Exercise, User, UserQuest
from app.services import profile as profile_svc
from app.services.ai import OllamaError, chat_json
from app.services.leveling import level_dari_xp

log = logging.getLogger(__name__)

DAILY_XP = 100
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
    level, _, _ = level_dari_xp(s.total_xp)
    daftar = "\n".join(f"- {e.nama} (default {e.jml_set} set x {e.rep})" for e in gerakan)
    sistem = (
        "Kamu adalah sistem quest di aplikasi gym bergaya game RPG. Tugasmu membuat Daily Quest "
        "latihan untuk satu user. Jawab HANYA dengan JSON sesuai schema."
    )
    user_msg = (
        f"User: Rank {s.rank}, Level {level}, streak {s.streak_hari} hari, program {user.profile.program.key_name}.\n"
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
        berakhir_at=_berakhir(hari, p.zona_waktu),
    )

    if split is None:
        quest.judul = "Recovery Day: Isi Ulang Tenaga"
        quest.deskripsi = "Otot tumbuh saat istirahat. Selesaikan pemulihan hari ini supaya streak tetap jalan."
        quest.syarat = {"jenis": "recovery", "split": None, "sumber": "template", "tugas": RECOVERY_TUGAS}
        quest.dibuat_ai = False
        return quest

    gerakan = db.scalars(select(Exercise).where(Exercise.kategori == split).order_by(Exercise.id)).all()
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
