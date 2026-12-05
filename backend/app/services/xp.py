"""
Pemberian XP & stat.

Semua XP dicatat di tabel xp_events (buku besar). player_stats.total_xp hanya ringkasan yang
selalu sama dengan SUM(xp_events.jumlah) — bisa dihitung ulang dengan hitung_ulang_xp().
"""

from dataclasses import dataclass, field

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import clock
from app.models import PlayerStats, User, UserQuest, XpEvent
from app.services.leveling import info_level

STAT_KOLOM = {"str": "stat_str", "end": "stat_end", "vit": "stat_vit", "disc": "stat_disc"}


class AksiDitolak(Exception):
    """Aksi tidak boleh dilakukan (mis. sesi sudah selesai). Pesannya aman ditampilkan ke user."""

    def __init__(self, pesan: str, status: int = 409):
        super().__init__(pesan)
        self.status = status


@dataclass
class Aksi:
    """
    Satu aksi user (catat set, selesaikan sesi, lapor quest, ...) dalam satu transaksi.
    Baris player_stats sudah dikunci, dan semua XP/stat/quest yang didapat dikumpulkan
    di sini supaya frontend bisa menampilkan pop-up.
    """

    user: User
    stats: PlayerStats
    level_sebelum: int
    rank_sebelum: str
    rincian: list[dict] = field(default_factory=list)
    stat_naik: dict[str, int] = field(default_factory=dict)
    quest_selesai: list[UserQuest] = field(default_factory=list)

    @property
    def xp_didapat(self) -> int:
        return sum(r["jumlah"] for r in self.rincian)


def kunci(db: Session, user: User) -> Aksi:
    """
    Kunci baris player_stats milik user (SELECT ... FOR UPDATE) sampai transaksi selesai.
    Dua request bersamaan dari user yang sama jadi antre, sehingga XP tidak bisa dobel.
    """
    stats = db.get(PlayerStats, user.id, with_for_update=True, populate_existing=True)
    return Aksi(user=user, stats=stats, level_sebelum=stats.level, rank_sebelum=stats.rank)


def beri_xp(db: Session, aksi: Aksi, sumber: str, jumlah: int, keterangan: str,
            sumber_id: int | None = None) -> None:
    """Catat XP di buku besar lalu perbarui total & level. Jumlah negatif = koreksi."""
    if jumlah == 0:
        return
    s = aksi.stats
    db.add(XpEvent(user_id=s.user_id, sumber=sumber, sumber_id=sumber_id, jumlah=jumlah,
                   keterangan=keterangan, created_at=clock.sekarang()))
    s.total_xp += jumlah
    s.level = info_level(s.total_xp, s.rank).level
    aksi.rincian.append({"sumber": sumber, "jumlah": jumlah, "keterangan": keterangan})


def naikkan_stat(aksi: Aksi, **naik: int) -> None:
    """Contoh: naikkan_stat(aksi, str=1, disc=1)."""
    for nama, jumlah in naik.items():
        if jumlah:
            kolom = STAT_KOLOM[nama]
            setattr(aksi.stats, kolom, getattr(aksi.stats, kolom) + jumlah)
            aksi.stat_naik[nama] = aksi.stat_naik.get(nama, 0) + jumlah


def naik_rank(aksi: Aksi, rank: str) -> None:
    aksi.stats.rank = rank
    aksi.stats.level = info_level(aksi.stats.total_xp, rank).level


def hitung_ulang_xp(db: Session, user: User) -> PlayerStats:
    """Samakan total_xp & level dengan isi buku besar (untuk audit / perbaikan data)."""
    s = db.get(PlayerStats, user.id, with_for_update=True, populate_existing=True)
    s.total_xp = db.scalar(
        select(func.coalesce(func.sum(XpEvent.jumlah), 0)).where(XpEvent.user_id == user.id)
    )
    s.level = info_level(s.total_xp, s.rank).level
    return s
