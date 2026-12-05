"""Tes Awakening: tes awal saat onboarding → stat awal, sekali saja, jadi patokan rekor."""


def test_awakening_butuh_profil(logged_in):
    assert logged_in.get("/auth/me").json()["sudah_awakening"] is False
    assert logged_in.post("/me/awakening", json={"pushup_maks": 20}).status_code == 409


def test_awakening_memberi_stat_awal_sekali_saja(gym):
    r = gym.c.post("/me/awakening", json={"pushup_maks": 30, "plank_detik": 90})
    assert r.status_code == 200, r.text
    assert r.json()["stat_awal"] == {"str": 6, "end": 4, "vit": 1, "disc": 1}
    assert r.json()["status"]["stats"] == {"str": 6, "end": 4, "vit": 1, "disc": 1}
    assert (r.json()["status"]["rank"], r.json()["status"]["level"]) == ("E", 1)
    assert gym.c.get("/auth/me").json()["sudah_awakening"] is True

    again = gym.c.post("/me/awakening", json={"pushup_maks": 60})
    assert again.status_code == 409 and "sudah pernah" in again.json()["detail"]
    assert gym.status()["stats"]["str"] == 6


def test_hasil_tes_jadi_patokan_rekor(gym, jam):
    gym.c.post("/me/awakening", json={"pushup_maks": 20, "plank_detik": 60})
    [sesi] = gym.c.get("/workouts").json()
    assert sesi["jumlah_set"] == 2 and sesi["selesai"] is not None
    assert sesi["catatan"] == "Tes Awakening"

    jam.maju(days=1)
    s = gym.mulai()
    gym.set(s, "Push Up", rep=22)
    gym.set(s, "Plank", durasi=50)
    rekor = [r["keterangan"] for r in gym.selesai(s)["hadiah"]["rincian"] if r["sumber"] == "pr"]
    assert rekor == ["Rekor baru Push Up: 22 rep"]        # plank 50 detik < 60 detik saat tes


def test_awakening_tanpa_tes(gym):
    r = gym.c.post("/me/awakening", json={})
    assert r.json()["stat_awal"] == {"str": 1, "end": 1, "vit": 1, "disc": 1}
    assert gym.c.get("/workouts").json() == []


def test_awakening_validasi(gym):
    for body in ({"pushup_maks": -1}, {"pushup_maks": 500}, {"plank_detik": 99999}):
        assert gym.c.post("/me/awakening", json=body).status_code == 422, body


def test_stat_awal_dibatasi():
    from app.services.awakening import stat_awal

    assert stat_awal(0, 0) == {"str": 1, "end": 1, "vit": 1, "disc": 1}
    assert stat_awal(200, 1800) == {"str": 11, "end": 11, "vit": 1, "disc": 1}
