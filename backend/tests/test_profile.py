from datetime import date

from sqlalchemy import text

from app.schemas.profile import hitung_usia
from app.services.gym import hitung_tdee
from tests.conftest import PROFIL


def test_belum_onboarding(logged_in):
    assert logged_in.get("/me/profile").status_code == 404
    assert logged_in.get("/auth/me").json()["sudah_onboarding"] is False


def test_onboarding_menghitung_target(logged_in):
    r = logged_in.put("/me/profile", json=PROFIL)
    assert r.status_code == 200, r.text
    p = r.json()

    usia = hitung_usia(date(2003, 5, 10), date.today())
    tdee = hitung_tdee(70, 175, usia, "pria", 1.55)
    assert p["usia"] == usia
    assert p["program"] == "bulking"
    assert p["zona_waktu"] == "Asia/Jakarta"
    assert p["tdee_estimasi"] == round(tdee)
    assert p["target_kalori_harian"] == round(tdee * 1.15)   # bulking: surplus 15%
    assert p["target_protein_harian_g"] == 140               # 70 kg x 2.0 g/kg

    assert logged_in.get("/me/profile").json() == p
    assert logged_in.get("/auth/me").json()["sudah_onboarding"] is True


def test_timbang_ulang_hari_sama_menimpa(logged_in, database):
    logged_in.put("/me/profile", json=PROFIL)
    r = logged_in.put("/me/profile", json={**PROFIL, "berat_kg": 71.5, "program": "cutting"})
    assert r.json()["berat_kg"] == 71.5
    assert r.json()["program"] == "cutting"
    with database.connect() as conn:
        assert conn.execute(text("SELECT count(*) FROM body_measurements")).scalar_one() == 1


def test_validasi_profil(logged_in):
    salah = [
        {"program": "program_ngawur"},
        {"zona_waktu": "Mars/Olympus"},
        {"tanggal_lahir": date(date.today().year - 5, 1, 1).isoformat()},
        {"tinggi_cm": 20},
        {"berat_kg": 1000},
        {"aktivitas": "rebahan"},
        {"jenis_kelamin": "x"},
    ]
    for ubah in salah:
        r = logged_in.put("/me/profile", json={**PROFIL, **ubah})
        assert r.status_code == 422, (ubah, r.text)
    assert "bulking" in logged_in.put("/me/profile", json={**PROFIL, "program": "x"}).json()["detail"]


def test_status_awal(logged_in):
    s = logged_in.get("/me/status").json()
    assert s["nama"] == "Hunter Baru"
    assert (s["level"], s["rank"], s["total_xp"]) == (1, "E", 0)
    assert s["xp_untuk_naik_level"] == 50
    assert s["progres_level_persen"] == 0
    assert s["rank_berikutnya"] == "D" and s["level_minimal_ujian_rank"] == 10
    assert s["stats"] == {"str": 0, "end": 0, "vit": 0, "disc": 0}


def test_status_mengikuti_total_xp(logged_in, database):
    with database.begin() as conn:
        conn.execute(text("UPDATE player_stats SET total_xp = 6700"))
    s = logged_in.get("/me/status").json()
    assert s["level"] == 10
    assert s["xp_di_level_ini"] == 13
