from pydantic import BaseModel

from app.services.leveling import info_level
from app.services.xp import Aksi


class XpItem(BaseModel):
    sumber: str          # set, sesi, pr, quest, bonus, koreksi
    jumlah: int
    keterangan: str | None


class QuestSelesaiOut(BaseModel):
    id: int
    tipe: str
    judul: str
    xp_reward: int


class HadiahOut(BaseModel):
    """Yang didapat dari satu aksi — dipakai frontend untuk pop-up "System"."""

    xp_didapat: int
    rincian: list[XpItem]
    level: int
    level_up: bool
    rank: str
    rank_up: bool
    stat_naik: dict[str, int]       # mis. {"str": 2, "disc": 1}
    quest_selesai: list[QuestSelesaiOut]
    streak_hari: int
    siap_ujian_rank: bool


def hadiah_out(aksi: Aksi) -> HadiahOut:
    s = aksi.stats
    return HadiahOut(
        xp_didapat=aksi.xp_didapat,
        rincian=[XpItem(**r) for r in aksi.rincian],
        level=s.level,
        level_up=s.level > aksi.level_sebelum,
        rank=s.rank,
        rank_up=s.rank != aksi.rank_sebelum,
        stat_naik=aksi.stat_naik,
        quest_selesai=[
            QuestSelesaiOut(id=q.id, tipe=q.tipe, judul=q.judul, xp_reward=q.xp_reward)
            for q in aksi.quest_selesai
        ],
        streak_hari=s.streak_hari,
        siap_ujian_rank=info_level(s.total_xp, s.rank).siap_ujian,
    )
