"""
Rumus leveling: kurva XP, batas level per rank, dan besar XP tiap aktivitas.

Kurva: XP untuk naik dari level n ke n+1 = round(50 * n^1.6)
  Level 1 -> 2  :     50 XP
  Level 9 -> 10 :  1.682 XP   (total sampai Level 10 = 6.687 XP  ≈ 1 bulan latihan rutin)
  Level 19 -> 20:  5.559 XP   (total sampai Level 20 = 43.440 XP ≈ 6 bulan)

Gerbang rank: level tertinggi di tiap rank = level minimal rank berikutnya (Rank E maks Level 10,
Rank D maks Level 20, dst.). XP tetap terkumpul, tapi level baru naik lagi setelah lulus Ujian Rank.

Perkiraan 1 bulan rutin (20 hari latihan): quest harian 30 x 100 + bonus streak ±750
+ set & sesi 20 x ±110 + beberapa rekor ±300 ≈ 6.250 XP → sekitar Level 10.
"""

from dataclasses import dataclass

from app.constants import RANK_MIN_LEVEL, RANKS

MAX_LEVEL = 100

# --- XP per aktivitas -------------------------------------------------------
XP_PER_SET = 5
MAKS_SET_BER_XP_PER_HARI = 30   # set ke-31 dst. tetap tercatat, tapi tanpa XP (anti-farming)
XP_SESI = 20                    # sesi latihan selesai (minimal MIN_SET_SESI set), sekali per hari
MIN_SET_SESI = 3
XP_PR = 25                      # rekor pribadi baru per gerakan
MAKS_PR_PER_SESI = 3
XP_DAILY = 100
XP_STREAK_PER_HARI = 5          # bonus quest harian: 5 XP x (streak - 1), maksimal 50
MAKS_BONUS_STREAK = 50
XP_PENALTI = 30
XP_UJIAN_RANK = 300
STAT_NAIK_RANK = 2              # semua stat +2 saat lulus Ujian Rank


def xp_untuk_naik(level: int) -> int:
    """XP yang dibutuhkan untuk naik dari `level` ke `level + 1`."""
    if level < 1:
        raise ValueError("level minimal 1")
    return round(50 * level ** 1.6)


def total_xp_untuk_level(level: int) -> int:
    """Total XP kumulatif yang dibutuhkan untuk mencapai `level` dari Level 1."""
    return sum(xp_untuk_naik(n) for n in range(1, level))


def level_dari_xp(total_xp: int) -> tuple[int, int, int]:
    """
    Dari total XP → (level, xp_di_level_ini, xp_untuk_naik_level).
    Di MAX_LEVEL, xp_untuk_naik_level = 0.
    """
    if total_xp < 0:
        raise ValueError("total_xp tidak boleh negatif")
    level, sisa = 1, total_xp
    while level < MAX_LEVEL and sisa >= xp_untuk_naik(level):
        sisa -= xp_untuk_naik(level)
        level += 1
    if level == MAX_LEVEL:
        return level, sisa, 0
    return level, sisa, xp_untuk_naik(level)


def rank_berikutnya(rank: str) -> str | None:
    i = RANKS.index(rank)
    return RANKS[i + 1] if i + 1 < len(RANKS) else None


def level_minimal_ujian(rank: str) -> int | None:
    """Level minimal untuk ikut ujian naik ke rank berikutnya."""
    berikut = rank_berikutnya(rank)
    return RANK_MIN_LEVEL[berikut] if berikut else None


def batas_level(rank: str) -> int:
    """Level tertinggi yang bisa dicapai di rank ini (sebelum lulus Ujian Rank)."""
    berikut = rank_berikutnya(rank)
    return RANK_MIN_LEVEL[berikut] if berikut else MAX_LEVEL


@dataclass(frozen=True)
class InfoLevel:
    level: int
    xp_di_level: int
    xp_untuk_naik: int
    siap_ujian: bool   # sudah di level batas rank → boleh ikut Ujian Rank
    terkunci: bool     # XP sudah cukup untuk naik, tapi tertahan sampai lulus Ujian Rank


def info_level(total_xp: int, rank: str) -> InfoLevel:
    """Level yang berlaku untuk user dengan `total_xp` dan `rank` ini (sudah memperhitungkan gerbang rank)."""
    level, sisa, naik = level_dari_xp(total_xp)
    if rank_berikutnya(rank) is None or level < batas_level(rank):
        return InfoLevel(level, sisa, naik, False, False)
    batas = batas_level(rank)
    naik_batas = xp_untuk_naik(batas)
    xp_di = total_xp - total_xp_untuk_level(batas)
    return InfoLevel(batas, min(xp_di, naik_batas), naik_batas, True, xp_di >= naik_batas)
