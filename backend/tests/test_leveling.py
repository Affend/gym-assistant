import pytest

from app.services.leveling import (
    MAX_LEVEL, level_dari_xp, level_minimal_ujian, rank_berikutnya, total_xp_untuk_level, xp_untuk_naik,
)


def test_kurva_xp_awal():
    assert xp_untuk_naik(1) == 50
    assert xp_untuk_naik(2) == 152
    assert total_xp_untuk_level(1) == 0
    assert total_xp_untuk_level(2) == 50


def test_kurva_makin_berat():
    assert all(xp_untuk_naik(n + 1) > xp_untuk_naik(n) for n in range(1, MAX_LEVEL))


@pytest.mark.parametrize("level", [1, 2, 9, 10, 25, 50, 99])
def test_level_dari_xp_tepat_di_batas(level):
    total = total_xp_untuk_level(level)
    assert level_dari_xp(total) == (level, 0, xp_untuk_naik(level))
    # 1 XP kurang = masih di level sebelumnya
    if level > 1:
        lv, xp_di_level, _ = level_dari_xp(total - 1)
        assert lv == level - 1
        assert xp_di_level == xp_untuk_naik(level - 1) - 1


def test_level_dibatasi_max():
    assert level_dari_xp(10**12)[0] == MAX_LEVEL
    assert level_dari_xp(10**12)[2] == 0


def test_xp_negatif_ditolak():
    with pytest.raises(ValueError):
        level_dari_xp(-1)


def test_rank():
    assert rank_berikutnya("E") == "D"
    assert rank_berikutnya("S") is None
    assert level_minimal_ujian("E") == 10
    assert level_minimal_ujian("A") == 50
    assert level_minimal_ujian("S") is None


def test_gerbang_rank():
    from dataclasses import astuple

    from app.services.leveling import batas_level, info_level, total_xp_untuk_level

    assert [batas_level(r) for r in "EDCBAS"] == [10, 20, 30, 40, 50, 100]
    l10 = total_xp_untuk_level(10)
    assert astuple(info_level(l10 - 1, "E")) == (9, xp_untuk_naik(9) - 1, xp_untuk_naik(9), False, False)
    assert astuple(info_level(l10, "E")) == (10, 0, xp_untuk_naik(10), True, False)      # boleh ujian
    i = info_level(l10 + 10 * xp_untuk_naik(10), "E")                           # XP jauh lewat batas
    assert (i.level, i.xp_di_level, i.siap_ujian, i.terkunci) == (10, xp_untuk_naik(10), True, True)
    assert info_level(l10 + xp_untuk_naik(10), "D").level == 11                 # lulus ujian → lepas
    assert info_level(10**9, "S").level == 100
