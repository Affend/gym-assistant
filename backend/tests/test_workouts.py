"""Workout Logger: sesi, set, XP set/sesi, rekor pribadi, koreksi."""

import pytest

from tests.conftest import AKUN, PROFIL, cek_buku_besar


def test_daftar_gerakan(client):
    semua = client.get("/exercises").json()
    assert len(semua) == 53
    assert {"id", "nama", "kategori", "set", "rep", "teknik", "alat", "otot", "utama"} <= set(semua[0])
    assert [e["utama"] for e in semua] == [True] * 28 + [False] * 25   # program default dulu
    dada = client.get("/exercises?kategori=dada").json()
    assert [e["nama"] for e in dada] == [
        "Bench Press", "Incline Dumbbell Press", "Chest Fly", "Push Up",
        "Dumbbell Bench Press", "Chest Press Machine", "Pec Deck", "Cable Crossover"]
    assert dada[0]["alat"] == "barbell"
    assert dada[0]["otot"] == [{"otot": "dada", "persen": 55}, {"otot": "trisep", "persen": 25},
                               {"otot": "bahu_depan", "persen": 20}]
    assert sum(o["persen"] for e in semua for o in e["otot"]) == 100 * 53
    assert client.get("/exercises?kategori=ngawur").status_code == 404


def test_catat_latihan_butuh_login_dan_onboarding(client, logged_in):
    assert logged_in.post("/workouts", json={}).status_code == 409
    assert logged_in.get("/workouts").status_code == 409
    logged_in.post("/auth/logout")
    assert client.post("/workouts", json={}).status_code == 401


def test_mulai_sesi_ikut_jadwal_dan_tidak_dobel(gym):
    r = gym.c.post("/workouts", json={})
    assert r.status_code == 201
    assert r.json()["split_hari"] == "dada"            # Senin, program bulking
    r2 = gym.c.post("/workouts", json={"split_hari": "kaki"})
    assert r2.status_code == 200 and r2.json()["id"] == r.json()["id"]
    assert gym.c.get("/workouts/aktif").json()["id"] == r.json()["id"]


def test_set_memberi_xp_dan_hapus_set_dikoreksi(gym, database):
    sesi = gym.mulai()
    a = gym.set(sesi, "Bench Press", rep=8, beban=50)
    b = gym.set(sesi, "Bench Press", rep=8, beban=50)
    assert (a["set"]["set_ke"], b["set"]["set_ke"]) == (1, 2)
    assert a["set"]["beban_kg"] == 50 and a["set"]["nama"] == "Bench Press"
    assert a["hadiah"]["xp_didapat"] == 5
    assert a["hadiah"]["rincian"] == [{"sumber": "set", "jumlah": 5, "keterangan": "Set Bench Press"}]
    assert gym.status()["total_xp"] == 10

    r = gym.c.delete(f"/workouts/{sesi}/sets/{a['set']['id']}")
    assert r.status_code == 200
    assert r.json()["xp_didapat"] == -5 and r.json()["rincian"][0]["sumber"] == "koreksi"
    assert gym.status()["total_xp"] == 5
    assert len(gym.c.get(f"/workouts/{sesi}").json()["sets"]) == 1
    cek_buku_besar(database)


def test_ubah_set(gym):
    sesi = gym.mulai()
    s = gym.set(sesi, "Bench Press", rep=8, beban=50)["set"]
    r = gym.c.patch(f"/workouts/{sesi}/sets/{s['id']}", json={"beban_kg": 55})
    assert r.status_code == 200
    assert (r.json()["set"]["rep"], r.json()["set"]["beban_kg"]) == (8, 55)
    r = gym.c.patch(f"/workouts/{sesi}/sets/{s['id']}", json={"rep": 0})
    assert r.status_code == 422


def test_validasi_set(gym):
    sesi = gym.mulai()
    bench = gym.id["Bench Press"]
    salah = [
        {"exercise_id": bench},                                   # tanpa rep / durasi
        {"exercise_id": bench, "rep": 0},
        {"exercise_id": bench, "rep": -1},
        {"exercise_id": bench, "rep": 8, "beban_kg": 5000},
        {"exercise_id": bench, "durasi_detik": 999999},
        {"exercise_id": 999999, "rep": 8},                         # gerakan tidak ada
    ]
    for body in salah:
        assert gym.c.post(f"/workouts/{sesi}/sets", json=body).status_code == 422, body
    assert gym.c.post("/workouts/999999/sets", json={"exercise_id": bench, "rep": 8}).status_code == 404


def test_batas_xp_set_harian(gym, monkeypatch):
    monkeypatch.setattr("app.services.workouts.MAKS_SET_BER_XP_PER_HARI", 3)
    sesi = gym.mulai()
    xp = [gym.set(sesi, "Push Up", rep=10)["hadiah"]["xp_didapat"] for _ in range(4)]
    assert xp == [5, 5, 5, 0]                   # set ke-4 tetap tercatat, tanpa XP
    pertama = gym.c.get(f"/workouts/{sesi}").json()["sets"][0]["id"]
    gym.c.delete(f"/workouts/{sesi}/sets/{pertama}")
    assert gym.set(sesi, "Push Up", rep=10)["hadiah"]["xp_didapat"] == 5   # kuota kembali


def test_selesai_sesi_dan_terkunci(gym):
    sesi = gym.mulai()
    gym.set(sesi, "Bench Press", rep=8, beban=50)
    gym.set(sesi, "Bench Press", rep=8, beban=50)
    s = gym.set(sesi, "Push Up", rep=15)["set"]
    hasil = gym.selesai(sesi)
    assert hasil["sesi"]["selesai"] is not None
    assert {"sumber": "sesi", "jumlah": 20, "keterangan": "Sesi latihan selesai (3 set)"} in hasil["hadiah"]["rincian"]
    assert hasil["hadiah"]["stat_naik"] == {"str": 1}

    for r in (gym.c.post(f"/workouts/{sesi}/sets", json={"exercise_id": gym.id["Push Up"], "rep": 5}),
              gym.c.delete(f"/workouts/{sesi}/sets/{s['id']}"),
              gym.c.post(f"/workouts/{sesi}/selesai"),
              gym.c.delete(f"/workouts/{sesi}")):
        assert r.status_code == 409, r.text
    assert "sudah selesai" in gym.c.post(f"/workouts/{sesi}/selesai").json()["detail"]

    # Sesi kedua di hari yang sama: tidak dapat XP sesi lagi.
    sesi2 = gym.mulai()
    for _ in range(3):
        gym.set(sesi2, "Chest Fly", rep=12)
    assert all(r["sumber"] != "sesi" for r in gym.selesai(sesi2)["hadiah"]["rincian"])


def test_rekor_pribadi(gym, jam):
    sesi = gym.mulai()
    for _ in range(3):
        gym.set(sesi, "Bench Press", rep=8, beban=50)
    gym.set(sesi, "Push Up", rep=20)
    pertama = gym.selesai(sesi)["hadiah"]
    assert all(r["sumber"] != "pr" for r in pertama["rincian"])   # latihan pertama = patokan, bukan rekor

    jam.maju(days=1)
    sesi = gym.mulai()
    gym.set(sesi, "Bench Press", rep=8, beban=52.5)
    gym.set(sesi, "Bench Press", rep=8, beban=50)
    gym.set(sesi, "Push Up", rep=25)
    gym.set(sesi, "Push Up", rep=18)
    hadiah = gym.selesai(sesi)["hadiah"]
    pr = sorted(r["keterangan"] for r in hadiah["rincian"] if r["sumber"] == "pr")
    assert pr == ["Rekor baru Bench Press: 52.5 kg x 8", "Rekor baru Push Up: 25 rep"]
    assert hadiah["stat_naik"]["str"] == 3          # 1 sesi kekuatan + 2 rekor


def test_end_dari_kardio(gym):
    sesi = gym.mulai()
    gym.set(sesi, "Treadmill Incline Walk", durasi=15 * 60)
    assert gym.selesai(sesi)["hadiah"]["stat_naik"] == {"end": 1}


def test_sesi_yang_lupa_ditutup_otomatis(gym, jam, database):
    sesi = gym.mulai()
    for _ in range(3):
        gym.set(sesi, "Push Up", rep=10)
    jam.maju(hours=7)
    assert gym.status()["total_xp"] == 15 + 20      # set + XP sesi dari penutupan otomatis
    assert gym.c.get(f"/workouts/{sesi}").json()["selesai"] is not None
    cek_buku_besar(database)


def test_batalkan_sesi(gym):
    sesi = gym.mulai()
    gym.set(sesi, "Push Up", rep=10)
    gym.set(sesi, "Push Up", rep=10)
    r = gym.c.delete(f"/workouts/{sesi}")
    assert r.status_code == 200 and r.json()["xp_didapat"] == -10
    assert gym.status()["total_xp"] == 0
    assert gym.c.get(f"/workouts/{sesi}").status_code == 404


def test_riwayat_sesi(gym):
    sesi = gym.mulai()
    gym.set(sesi, "Bench Press", rep=10, beban=50)
    gym.set(sesi, "Bench Press", rep=10, beban=50)
    gym.set(sesi, "Plank", durasi=60)
    [r] = gym.c.get("/workouts").json()
    assert (r["id"], r["jumlah_set"], r["volume_kg"]) == (sesi, 3, 1000)


def test_sesi_orang_lain_tidak_bisa_diakses(gym):
    sesi = gym.mulai()
    s = gym.set(sesi, "Push Up", rep=10)["set"]
    gym.c.post("/auth/logout")
    assert gym.c.post("/auth/register", json={**AKUN, "email": "lain@example.com"}).status_code == 201
    gym.c.put("/me/profile", json=PROFIL)
    assert gym.c.get(f"/workouts/{sesi}").status_code == 404
    assert gym.c.post(f"/workouts/{sesi}/sets", json={"exercise_id": gym.id["Push Up"], "rep": 5}).status_code == 404
    assert gym.c.delete(f"/workouts/{sesi}/sets/{s['id']}").status_code == 404
    assert gym.c.post(f"/workouts/{sesi}/selesai").status_code == 404
    assert gym.c.get("/workouts").json() == []


@pytest.mark.parametrize("set_,skor", [
    ({"rep": 8, "beban_kg": 60}, ("beban", 76.0)),
    ({"rep": 20, "beban_kg": None}, ("rep", 20.0)),
    ({"rep": None, "beban_kg": None, "durasi_detik": 90}, ("detik", 90.0)),
])
def test_skor_set(set_, skor):
    from app.models import WorkoutSet
    from app.services.workouts import skor_set

    jenis, nilai = skor_set(WorkoutSet(**set_))
    assert jenis == skor[0] and nilai == pytest.approx(skor[1])
