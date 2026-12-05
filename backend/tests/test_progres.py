"""
Leveling engine: progres quest dari set, streak, quest penalti, recovery, Ujian Rank.
Ollama dimatikan di tes, jadi daily quest selalu dari template program (bulking).
"""

from tests.conftest import AKUN, PROFIL, cek_buku_besar, sql

# Template Senin (dada) untuk Rank E: 4 gerakan, maks 3 set.
SENIN = [("Bench Press", 3, "8-10"), ("Incline Dumbbell Press", 3, "10-12"),
         ("Chest Fly", 3, "12-15"), ("Push Up", 3, "max")]


def test_progres_dihitung_dari_set_yang_memenuhi_syarat(gym):
    q = gym.quest()
    assert [(t["nama"], t["target_set"], t["target_rep"]) for t in q["tugas"]] == SENIN
    assert q["persen"] == 0 and all(p["nilai"] == 0 for p in q["progres"])

    sesi = gym.mulai()
    gym.set(sesi, "Bench Press", rep=6, beban=60)     # rep kurang dari 8 → tidak dihitung
    gym.set(sesi, "Bench Press", rep=8, beban=50)
    q = gym.quest()
    assert q["progres"][0] == {"nilai": 1, "target": 3, "tuntas": False}
    assert q["persen"] == round(100 * (1 / 3) / 4, 1)
    assert q["status"] == "aktif"


def test_daily_selesai_saat_set_terakhir_dicatat(gym, database):
    hadiah = gym.kerjakan(gym.quest())
    assert [q["tipe"] for q in hadiah["quest_selesai"]] == ["daily"]
    assert {"sumber": "quest", "jumlah": 100, "keterangan": "Quest selesai: Quest Harian: Latihan Dada"} \
        in hadiah["rincian"]
    assert hadiah["stat_naik"] == {"disc": 1}
    assert hadiah["streak_hari"] == 1

    q = gym.quest()
    assert (q["status"], q["persen"]) == ("selesai", 100)
    assert q["selesai_at"] is not None
    s = gym.status()
    assert s["total_xp"] == 12 * 5 + 100                # 12 set + quest (hari pertama: tanpa bonus streak)
    assert s["level"] == 2 and s["streak_hari"] == 1
    assert s["terakhir_aktif"] == "2026-12-07"
    cek_buku_besar(database)


def test_latihan_sebelum_quest_dibuka_tetap_dihitung(gym):
    sesi = gym.mulai()
    for nama, jml, _ in SENIN:
        for _ in range(jml):
            gym.set(sesi, nama, rep=15)
    q = gym.quest()                     # quest baru dibuat sekarang, langsung dicek
    assert q["status"] == "selesai"
    assert gym.status()["streak_hari"] == 1


def test_streak_dan_bonus(gym, jam):
    gym.kerjakan(gym.quest())
    jam.maju(days=1)                    # Selasa: punggung
    hadiah = gym.kerjakan(gym.quest())
    assert hadiah["streak_hari"] == 2
    assert {"sumber": "bonus", "jumlah": 5, "keterangan": "Bonus streak 2 hari"} in hadiah["rincian"]
    assert gym.status()["streak_terpanjang"] == 2


def test_quest_terlewat_penalti_memulihkan_streak(gym, jam):
    gym.kerjakan(gym.quest())           # Senin
    jam.maju(days=1)
    gym.kerjakan(gym.quest())           # Selasa → streak 2
    jam.maju(days=1)
    gym.quest()                         # Rabu: quest dibuka tapi tidak dikerjakan
    jam.maju(days=1)                    # Kamis

    s = gym.status()
    assert s["streak_hari"] == 0 and s["streak_terpanjang"] == 2
    board = gym.board()
    assert [q["tipe"] for q in board] == ["penalti", "daily"]
    penalti = board[0]
    assert penalti["judul"] == "Penalti: Selamatkan Streak 2 Hari"
    assert [(t["nama"], t["target_set"], t["target_rep"]) for t in penalti["tugas"]] == [
        ("Push Up", 3, "10"), ("Plank", 2, "45 detik")]
    assert penalti["xp_reward"] == 30

    hadiah = gym.kerjakan(penalti)
    assert [q["tipe"] for q in hadiah["quest_selesai"]] == ["penalti"]
    assert hadiah["streak_hari"] == 2                   # streak pulih

    hadiah = gym.kerjakan(gym.quest())                  # quest Kamis
    assert hadiah["streak_hari"] == 3
    assert {"sumber": "bonus", "jumlah": 10, "keterangan": "Bonus streak 3 hari"} in hadiah["rincian"]
    assert gym.board()[0]["tipe"] == "penalti"           # quest hari ini tetap tampil walau selesai


def test_penalti_setelah_daily_hari_ini_tetap_menyambung(gym, database):
    sql(database, "UPDATE player_stats SET streak_hari = 5, streak_terpanjang = 5, terakhir_aktif = '2026-12-05'")
    assert gym.status()["streak_hari"] == 0
    gym.kerjakan(gym.quest())                           # daily dulu → streak mulai lagi dari 1
    assert gym.status()["streak_hari"] == 1
    penalti = next(q for q in gym.board() if q["tipe"] == "penalti")
    assert gym.kerjakan(penalti)["streak_hari"] == 6     # 5 lama + hari ini


def test_bolong_dua_hari_tanpa_penalti(gym, database):
    sql(database, "UPDATE player_stats SET streak_hari = 5, terakhir_aktif = '2026-12-04'")
    assert gym.status()["streak_hari"] == 0
    assert [q["tipe"] for q in gym.board()] == ["daily"]


def test_quest_lewat_waktu_gagal(gym, jam, database):
    sql(database, "UPDATE player_stats SET streak_hari = 3, terakhir_aktif = '2026-12-05'")
    gym.status()                                        # muncul penalti
    gym.quest()
    jam.maju(days=1)
    gym.status()
    status = dict(sql(database, "SELECT tipe, status FROM user_quests WHERE tanggal = '2026-12-07'").all())
    assert status == {"daily": "gagal", "penalti": "gagal"}


def test_recovery_quest_dilaporkan(gym, jam):
    jam.maju(days=-1)                                   # Minggu: rest day
    q = gym.quest()
    assert (q["jenis"], q["split"]) == ("recovery", None)
    lapor = f"/quests/{q['id']}/lapor"

    r = gym.c.post(lapor, json={"tugas": 0, "nilai": 12})
    assert r.status_code == 200
    assert r.json()["quest"]["progres"][0] == {"nilai": 12, "target": 10, "tuntas": True}
    assert r.json()["hadiah"]["quest_selesai"] == []

    for body in ({"tugas": 5, "nilai": 1}, {"tugas": 1, "nilai": 10**6}, {"tugas": 2, "nilai": 30}):
        assert gym.c.post(lapor, json=body).status_code == 422, body

    gym.c.post(lapor, json={"tugas": 1, "nilai": 8000})
    r = gym.c.post(lapor, json={"tugas": 2, "nilai": 7.5})
    hadiah = r.json()["hadiah"]
    assert r.json()["quest"]["status"] == "selesai"
    assert hadiah["stat_naik"] == {"disc": 1, "vit": 1}
    assert hadiah["streak_hari"] == 1
    assert gym.c.post(lapor, json={"tugas": 0, "nilai": 1}).status_code == 409   # sudah selesai


def test_quest_latihan_tidak_bisa_dilapor_manual(gym):
    q = gym.quest()
    r = gym.c.post(f"/quests/{q['id']}/lapor", json={"tugas": 0, "nilai": 3})
    assert r.status_code == 409
    assert gym.c.post("/quests/999999/lapor", json={"tugas": 0, "nilai": 3}).status_code == 404


def test_quest_orang_lain_tidak_bisa_dilapor(gym, jam):
    jam.maju(days=-1)
    q = gym.quest()
    gym.c.post("/auth/logout")
    gym.c.post("/auth/register", json={**AKUN, "email": "lain@example.com"})
    gym.c.put("/me/profile", json=PROFIL)
    assert gym.c.post(f"/quests/{q['id']}/lapor", json={"tugas": 0, "nilai": 10}).status_code == 404


def beri_xp_langsung(database, jumlah):
    """Siapkan XP besar tanpa mencatat ratusan set (buku besar tetap konsisten)."""
    sql(database, "INSERT INTO xp_events (user_id, sumber, jumlah, keterangan) "
                  "SELECT user_id, 'bonus', :j, 'persiapan tes' FROM player_stats", j=jumlah)
    sql(database, "UPDATE player_stats SET total_xp = total_xp + :j", j=jumlah)


def test_ujian_rank(gym, jam, database):
    r = gym.c.post("/quests/ujian-rank")
    assert r.status_code == 409 and "Level 10" in r.json()["detail"]

    beri_xp_langsung(database, 9000)
    s = gym.status()
    assert (s["level"], s["siap_ujian_rank"], s["level_terkunci"]) == (10, True, True)
    assert s["progres_level_persen"] == 100

    r = gym.c.post("/quests/ujian-rank")
    assert r.status_code == 201
    ujian = r.json()
    assert (ujian["tipe"], ujian["jenis"], ujian["judul"]) == ("ujian_rank", "ujian", "Ujian Rank D")
    assert [t["target"] for t in ujian["tugas"]] == [15, 4]
    assert gym.c.post("/quests/ujian-rank").json()["id"] == ujian["id"]    # tidak dobel

    sesi = gym.mulai()
    hadiah = None
    for nama in ("Squat", "Leg Press", "Lunges", "Leg Curl"):
        for _ in range(4):
            hadiah = gym.set(sesi, nama, rep=10)["hadiah"]
            if hadiah["rank_up"]:
                break
    assert hadiah["rank_up"] and hadiah["rank"] == "D"
    assert hadiah["level_up"] and hadiah["level"] == 11
    assert hadiah["stat_naik"] == {"str": 2, "end": 2, "vit": 2, "disc": 2}
    assert any(q["tipe"] == "ujian_rank" for q in hadiah["quest_selesai"])

    s = gym.status()
    assert (s["rank"], s["siap_ujian_rank"], s["level_terkunci"]) == ("D", False, False)
    assert gym.c.post("/quests/ujian-rank").status_code == 409             # Rank C butuh Level 20
    cek_buku_besar(database)

    jam.maju(days=7)                                    # Senin depan: quest lebih berat untuk Rank D
    assert gym.quest()["tugas"][0] == {"nama": "Bench Press", "exercise_id": gym.id["Bench Press"],
                                       "target_set": 4, "target_rep": "8-10", "target": None, "satuan": None}


def test_ujian_rank_kadaluarsa(gym, jam, database):
    beri_xp_langsung(database, 7000)
    ujian = gym.c.post("/quests/ujian-rank").json()
    assert ujian["berakhir_at"].startswith("2026-12-10T00:00:00")   # 3 hari: Senin–Rabu
    jam.maju(days=3)
    gym.status()
    assert sql(database, "SELECT status FROM user_quests WHERE id = :i", i=ujian["id"]).scalar_one() == "kadaluarsa"
    assert gym.status()["rank"] == "E"
    assert gym.c.post("/quests/ujian-rank").status_code == 201       # boleh coba lagi


def test_set_sebelum_ujian_dimulai_tidak_dihitung(gym, jam, database):
    beri_xp_langsung(database, 7000)
    sesi = gym.mulai()
    for nama in ("Squat", "Leg Press", "Lunges", "Leg Curl"):
        for _ in range(4):
            gym.set(sesi, nama, rep=10)
    jam.maju(minutes=1)
    ujian = gym.c.post("/quests/ujian-rank").json()
    assert ujian["status"] == "aktif" and ujian["progres"][0]["nilai"] == 0


def test_level_naik_dihitung_ulang_dari_buku_besar(gym, database):
    from app.db import get_sessionmaker
    from app.models import User
    from app.services.leveling import level_dari_xp
    from app.services.xp import hitung_ulang_xp

    beri_xp_langsung(database, 500)
    sql(database, "UPDATE player_stats SET total_xp = 0, level = 1")    # ringkasan rusak
    with get_sessionmaker()() as db:
        user = db.query(User).one()
        s = hitung_ulang_xp(db, user)
        db.commit()
        assert (s.total_xp, s.level) == (500, level_dari_xp(500)[0]) == (500, 4)
    cek_buku_besar(database)
