"""
Rumus leveling (kurva XP). Engine pemberian XP, quest, dan ujian rank dibuat di Fase 3.

Kurva: XP untuk naik dari level n ke n+1 = round(50 * n^1.6)
  Level 1 -> 2  :     50 XP
  Level 9 -> 10 :  1.682 XP   (total sampai Level 10 = 6.687 XP  ≈ 1 bulan latihan rutin)
  Level 19 -> 20:  5.559 XP   (total sampai Level 20 = 43.440 XP ≈ 6 bulan)
"""

from app.constants import RANK_MIN_LEVEL, RANKS

MAX_LEVEL = 100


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
