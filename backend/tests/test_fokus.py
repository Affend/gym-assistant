"""
Fokus latihan: kecocokan program dengan IMT, penilaian progres sebelum ganti fokus,
ganti program, dan catat berat.
"""

from datetime import date, timedelta

import pytest

from app.data import seed_data
from app.services.fokus import info_imt, kecocokan_semua
from tests.conftest import PROFIL, sql

PROGRAM = [(k, p["kalori_multiplier"]) for k, p in seed_data.PROGRAMS.items()]


def nilai(tinggi: float, berat: float) -> dict:
    return {c.program: c for c in kecocokan_semua(PROGRAM, berat, tinggi)}


# ---------------------------------------------------------------- IMT & kecocokan (tanpa database)

def test_imt_dan_rentang_berat_normal():
    i = info_imt(60, 180)
    assert (i.nilai, i.kategori) == (18.5, "ramping")
    assert (i.berat_normal_min, i.berat_normal_max) == (59.9, 81.0)
    assert info_imt(48, 165).kategori == "kurus"
    assert info_imt(45, 170).kategori == "kurus_berat"
    assert info_imt(70, 175).kategori == "normal"
    assert info_imt(75, 170).kategori == "gemuk"
    assert info_imt(80, 170).kategori == "obesitas"


def test_tinggi_180_berat_60_cutting_disarankan_bulking():
    n = nilai(180, 60)
    assert n["cutting"].tingkat == "tidak_disarankan"
    assert n["cutting"].saran == ("bulking", "bulking_contest_prep")
    assert "IMT-mu 18,5" in n["cutting"].pesan and "60–81 kg" in n["cutting"].pesan
    assert "bulking" in n["cutting"].pesan
    assert n["diet_extreme"].tingkat == n["diet_body_contest"].tingkat == "tidak_disarankan"
    assert n["bulking"].tingkat == n["bulking_contest_prep"].tingkat == "disarankan"
    assert n["bulking"].saran == ()


def test_kurus_tidak_boleh_defisit():
    n = nilai(165, 48)
    assert n["cutting"].tingkat == "tidak_disarankan"
    assert "di bawah berat normal" in n["cutting"].pesan
    assert n["bulking"].tingkat == "disarankan"


def test_imt_normal_semua_cocok_kecuali_diet_ekstrem():
    n = nilai(175, 70)
    assert {k: c.tingkat for k, c in n.items()} == {
        "bulking": "cocok",
        "cutting": "cocok",
        "diet_extreme": "tidak_disarankan",
        "diet_body_contest": "cocok",
        "bulking_contest_prep": "cocok",
    }
    assert n["diet_extreme"].saran == ("cutting", "diet_body_contest")


def test_atas_tengah_normal_bulking_perlu_perhatian():
    n = nilai(175, 73)
    assert n["bulking"].tingkat == "perhatian"
    assert n["bulking"].saran == ("bulking_contest_prep", "cutting")
    assert n["bulking_contest_prep"].tingkat == "cocok"


def test_berat_berlebih_dan_obesitas_disarankan_cutting():
    gemuk = nilai(170, 75)
    assert gemuk["bulking"].tingkat == "tidak_disarankan"
    assert gemuk["bulking"].saran[0] == "cutting"
    assert gemuk["bulking_contest_prep"].tingkat == "perhatian"
    assert gemuk["diet_extreme"].tingkat == "perhatian"
    assert gemuk["cutting"].tingkat == "disarankan"

    obes = nilai(170, 80)
    assert obes["bulking"].tingkat == obes["bulking_contest_prep"].tingkat == "tidak_disarankan"
    assert obes["diet_extreme"].tingkat == "cocok"
    assert obes["cutting"].tingkat == "disarankan"


# ---------------------------------------------------------------- API

def test_saran_program_sebelum_onboarding(logged_in):
    r = logged_in.post("/me/saran-program", json={"tinggi_cm": 180, "berat_kg": 60})
    assert r.status_code == 200, r.text
    s = r.json()
    assert s["imt"]["nilai"] == 18.5 and s["imt"]["kategori"] == "ramping"
    assert [p["program"] for p in s["program"]] == list(seed_data.PROGRAMS)
    cutting = next(p for p in s["program"] if p["program"] == "cutting")
    assert cutting["tingkat"] == "tidak_disarankan" and cutting["saran"][0] == "bulking"

    assert logged_in.post("/me/saran-program", json={}).status_code == 422          # belum ada profil
    assert logged_in.post("/me/saran-program", json={"tinggi_cm": 20, "berat_kg": 60}).status_code == 422


def test_saran_program_pakai_data_profil(onboarded):
    s = onboarded.post("/me/saran-program", json={}).json()
    assert onboarded.post("/me/saran-program", json={"berat_kg": 90}).json()["imt"]["kategori"] == "obesitas"
    assert (s["tinggi_cm"], s["berat_kg"]) == (175, 70)
    assert s["imt"]["kategori"] == "normal"


def test_profil_menyertakan_imt_dan_kecocokan(logged_in, jam):
    p = logged_in.put("/me/profile", json={**PROFIL, "tinggi_cm": 180, "berat_kg": 60, "program": "cutting"}).json()
    assert p["program_mulai"] == "2026-12-07"
    assert p["imt"]["kategori"] == "ramping"
    assert p["kecocokan"]["tingkat"] == "tidak_disarankan"
    assert p["kecocokan"]["saran"] == ["bulking", "bulking_contest_prep"]


def test_ganti_program(logged_in, jam):
    assert logged_in.put("/me/program", json={"program": "bulking"}).status_code == 409   # belum onboarding
    logged_in.put("/me/profile", json={**PROFIL, "program": "cutting"})

    jam.maju(days=20)
    p = logged_in.put("/me/program", json={"program": "bulking"}).json()
    assert (p["program"], p["program_mulai"]) == ("bulking", "2026-12-27")
    assert logged_in.get("/me/jadwal").json()["program"] == "bulking"

    jam.maju(days=3)
    p = logged_in.put("/me/program", json={"program": "bulking"}).json()       # program sama: tidak direset
    assert p["program_mulai"] == "2026-12-27"
    r = logged_in.put("/me/program", json={"program": "ngawur"})
    assert r.status_code == 422 and "cutting" in r.json()["detail"]


def test_ubah_profil_hanya_reset_tanggal_kalau_program_berubah(logged_in, jam):
    logged_in.put("/me/profile", json=PROFIL)
    jam.maju(days=5)
    assert logged_in.put("/me/profile", json={**PROFIL, "berat_kg": 71}).json()["program_mulai"] == "2026-12-07"
    assert logged_in.put("/me/profile", json={**PROFIL, "program": "cutting"}).json()["program_mulai"] == "2026-12-12"


def test_catat_berat(logged_in, jam, database):
    assert logged_in.post("/me/berat", json={"berat_kg": 69}).status_code == 409
    logged_in.put("/me/profile", json=PROFIL)
    assert logged_in.post("/me/berat", json={"berat_kg": 10}).status_code == 422

    assert logged_in.post("/me/berat", json={"berat_kg": 69.4}).json()["berat_kg"] == 69.4   # hari sama: menimpa
    jam.maju(days=1)
    p = logged_in.post("/me/berat", json={"berat_kg": 69}).json()
    assert p["berat_kg"] == 69 and p["target_protein_harian_g"] == 138
    assert sql(database, "SELECT count(*) FROM body_measurements").scalar_one() == 2


# ---------------------------------------------------------------- progres sebelum ganti fokus

@pytest.fixture
def mulai_cutting(logged_in, jam):
    logged_in.put("/me/profile", json={**PROFIL, "program": "cutting"})
    return logged_in


def progres(c) -> dict:
    r = c.get("/me/progres-program")
    assert r.status_code == 200, r.text
    return r.json()


def test_progres_terlalu_dini(mulai_cutting, jam):
    g = progres(mulai_cutting)
    assert (g["status"], g["hari_berjalan"], g["arah"]) == ("terlalu_dini", 0, "turun")
    assert (g["berat_awal"], g["berat_kini"], g["selisih_kg"]) == (70, 70, None)
    assert "baru dimulai hari ini" in g["pesan"]

    jam.maju(days=10)
    mulai_cutting.post("/me/berat", json={"berat_kg": 69.2})
    g = progres(mulai_cutting)
    assert g["status"] == "terlalu_dini" and g["selisih_kg"] == -0.8
    assert "baru berjalan 10 hari" in g["pesan"] and "turun 0,8 kg" in g["pesan"]


def test_progres_perlu_timbang(mulai_cutting, jam):
    jam.maju(days=15)
    g = progres(mulai_cutting)
    assert g["status"] == "perlu_timbang" and g["timbang_sejak_mulai"] == 0
    assert "sudah berjalan 2 minggu 1 hari" in g["pesan"]


def test_progres_berkembang(mulai_cutting, jam):
    jam.maju(days=21)
    mulai_cutting.post("/me/berat", json={"berat_kg": 68.5})
    g = progres(mulai_cutting)
    assert g["status"] == "berkembang"
    assert (g["selisih_kg"], g["laju_kg_per_minggu"]) == (-1.5, -0.5)
    assert [(t["tanggal"], t["berat_kg"]) for t in g["riwayat_berat"]] == [("2026-12-07", 70), ("2026-12-28", 68.5)]


def test_progres_berlawanan(mulai_cutting, jam):
    jam.maju(days=21)
    mulai_cutting.post("/me/berat", json={"berat_kg": 71.5})
    g = progres(mulai_cutting)
    assert g["status"] == "berlawanan"
    assert "naik 1,5 kg" in g["pesan"] and "menurunkan" in g["pesan"] and "konsistensi latihan" in g["pesan"]


def test_progres_stagnan_karena_belum_konsisten(mulai_cutting, jam):
    jam.maju(days=21)
    mulai_cutting.post("/me/berat", json={"berat_kg": 69.8})
    g = progres(mulai_cutting)
    assert g["status"] == "stagnan" and g["hari_latihan"] == 0
    assert "belum konsisten" in g["pesan"] and "0 hari/minggu dari 6 hari" in g["pesan"]


def test_progres_stagnan_padahal_konsisten(mulai_cutting, jam, database):
    uid = sql(database, "SELECT id FROM users").scalar_one()
    ex = sql(database, "SELECT id FROM exercises WHERE nama = 'Push Up'").scalar_one()
    for i in range(12):
        waktu = jam.waktu + timedelta(days=i * 1.7)
        sid = sql(database, "INSERT INTO workout_sessions (user_id, mulai, selesai) VALUES (:u, :w, :w) RETURNING id",
                  u=uid, w=waktu).scalar_one()
        sql(database, "INSERT INTO workout_sets (session_id, exercise_id, set_ke, rep) VALUES (:s, :e, 1, 10)",
            s=sid, e=ex)
    # Sesi kosong (tanpa set) dan sesi sebelum program dimulai tidak dihitung.
    sql(database, "INSERT INTO workout_sessions (user_id, mulai) VALUES (:u, :w)", u=uid, w=jam.waktu)
    sql(database, "INSERT INTO workout_sessions (user_id, mulai) VALUES (:u, :w)",
        u=uid, w=jam.waktu - timedelta(days=3))

    jam.maju(days=21)
    mulai_cutting.post("/me/berat", json={"berat_kg": 70.3})
    g = progres(mulai_cutting)
    assert g["status"] == "stagnan" and g["hari_latihan"] == 12
    assert g["latihan_per_minggu"] == round(12 / (22 / 7), 1)
    assert "pola makannya" in g["pesan"]


def test_ganti_fokus_memulai_progres_baru(mulai_cutting, jam):
    jam.maju(days=21)
    mulai_cutting.post("/me/berat", json={"berat_kg": 68})
    mulai_cutting.put("/me/program", json={"program": "bulking"})
    g = progres(mulai_cutting)
    assert (g["program"], g["mulai"], g["hari_berjalan"], g["arah"]) == ("bulking", "2026-12-28", 0, "naik")
    assert g["berat_awal"] == 68 and g["status"] == "terlalu_dini"
    assert date.fromisoformat(g["mulai"]) - date(2026, 12, 7) == timedelta(days=21)


def test_ubah_profil_tanpa_berat_tidak_mencatat_timbangan(logged_in, jam, database):
    tanpa_berat = {k: v for k, v in PROFIL.items() if k != "berat_kg"}
    r = logged_in.put("/me/profile", json=tanpa_berat)
    assert r.status_code == 422 and "berat" in r.json()["detail"]          # onboarding wajib isi berat

    logged_in.put("/me/profile", json=PROFIL)
    jam.maju(days=3)
    p = logged_in.put("/me/profile", json={**tanpa_berat, "tinggi_cm": 180}).json()
    assert (p["tinggi_cm"], p["berat_kg"]) == (180, 70)
    assert sql(database, "SELECT count(*) FROM body_measurements").scalar_one() == 1
