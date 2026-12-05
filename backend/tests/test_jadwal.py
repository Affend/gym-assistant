"""Jadwal mingguan: split program per hari, set dibatasi rank, catatan latihan minggu ini."""

from datetime import datetime

from tests.conftest import WIB

# Program bulking: Senin dada, Selasa punggung, ..., Minggu rest day.
SPLIT_BULKING = ["dada", "punggung", "kaki", "bahu", "lengan", "perut", None]


def test_jadwal_butuh_onboarding(logged_in):
    assert logged_in.get("/me/jadwal").status_code == 409


def test_jadwal_minggu_ini(gym):
    r = gym.c.get("/me/jadwal")
    assert r.status_code == 200, r.text
    j = r.json()
    assert (j["program"], j["rank"], j["maks_set"], j["minggu_mulai"]) == ("bulking", "E", 3, "2026-12-07")
    assert [h["split"] for h in j["hari"]] == SPLIT_BULKING
    assert [h["hari"] for h in j["hari"]][:2] == ["Senin", "Selasa"]
    assert [h["hari_ini"] for h in j["hari"]] == [True] + [False] * 6
    assert j["hari"][6]["tanggal"] == "2026-12-13" and j["hari"][6]["gerakan"] == []

    # Sama dengan template daily quest Rank E (set dibatasi 3).
    assert [(g["nama"], g["set"], g["rep"]) for g in j["hari"][0]["gerakan"]] == [
        ("Bench Press", 3, "8-10"), ("Incline Dumbbell Press", 3, "10-12"),
        ("Chest Fly", 3, "12-15"), ("Push Up", 3, "max")]


def test_jadwal_mencatat_aktivitas_minggu_ini(gym, jam):
    gym.quest()
    sesi = gym.mulai()
    gym.set(sesi, "Bench Press", rep=8, beban=50)
    gym.set(sesi, "Bench Press", rep=8, beban=50)

    jam.atur(datetime(2026, 12, 8, 23, 30, tzinfo=WIB))     # Selasa malam (WIB) = masih Selasa
    gym.set(gym.mulai(), "Push Up", rep=10)                  # sesi Senin sudah ditutup otomatis

    hari = gym.c.get("/me/jadwal").json()["hari"]
    assert [h["jumlah_set"] for h in hari] == [2, 1, 0, 0, 0, 0, 0]
    assert hari[0]["status_quest"] == "gagal"                # quest Senin tidak selesai
    assert hari[1]["hari_ini"] and hari[1]["status_quest"] is None


def test_jadwal_ikut_rank(gym, database):
    from tests.conftest import sql

    sql(database, "UPDATE player_stats SET rank = 'B'")
    j = gym.c.get("/me/jadwal").json()
    assert j["maks_set"] == 5
    assert j["hari"][0]["gerakan"][0]["set"] == 4            # Bench Press 4 set (tidak lebih dari aslinya)
