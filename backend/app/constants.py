"""Nilai tetap yang dipakai bersama oleh model database, validasi API, dan logika leveling."""

RANKS = ("E", "D", "C", "B", "A", "S")

# Level minimum untuk ikut Ujian Rank (rank baru naik kalau ujiannya lulus — Fase 3).
RANK_MIN_LEVEL = {"E": 1, "D": 10, "C": 20, "B": 30, "A": 40, "S": 50}

JENIS_KELAMIN = ("pria", "wanita")

# Faktor aktivitas untuk TDEE (BMR x faktor).
AKTIVITAS = {
    "sedentari": 1.2,       # hampir tidak olahraga
    "ringan": 1.375,        # olahraga 1-3x/minggu
    "sedang": 1.55,         # olahraga 3-5x/minggu
    "aktif": 1.725,         # olahraga 6-7x/minggu
    "sangat_aktif": 1.9,    # latihan berat tiap hari / kerja fisik
}

XP_SUMBER = ("set", "sesi", "pr", "quest", "nutrisi", "dungeon", "bonus", "koreksi")

QUEST_TIPE = ("daily", "penalti", "dungeon", "ujian_rank")
QUEST_STATUS = ("aktif", "selesai", "gagal", "kadaluarsa")

CHAT_ROLE = ("user", "assistant")


def sql_in(kolom: str, nilai: tuple[str, ...]) -> str:
    """Bangun ekspresi CHECK: kolom IN ('a', 'b', ...). Nilai berasal dari konstanta di atas."""
    return f"{kolom} IN ({', '.join(repr(v) for v in nilai)})"
