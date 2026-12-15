import pytest

from tests.conftest import AKUN, PROFIL, sql

BARU = {"email": "Baru@Example.com", "password": "password-baru-1", "nama": "Anggota Baru"}


@pytest.fixture
def admin(logged_in, database):
    sql(database, "UPDATE users SET is_admin = true WHERE email = 'hunter@example.com'")
    return logged_in


def test_bukan_admin_ditolak(client):
    akses = [("get", "/admin/ringkasan", None), ("post", "/admin/users/cari", {}), ("post", "/admin/users", BARU)]
    for m, path, body in akses:
        assert client.request(m, path, json=body).status_code == 401, path
    client.post("/auth/register", json=AKUN)
    for m, path, body in akses:
        assert client.request(m, path, json=body).status_code == 403, path


def test_register_tidak_bisa_mengaku_admin(client):
    r = client.post("/auth/register", json={**AKUN, "is_admin": True})
    assert r.status_code == 201 and r.json()["is_admin"] is False


def test_admin_buat_user(admin):
    r = admin.post("/admin/users", json={**BARU, "is_admin": True})
    assert r.status_code == 201, r.text
    assert r.json()["email"] == "baru@example.com" and r.json()["is_admin"] is False
    assert "password" not in r.text and "hash" not in r.text
    assert admin.get("/auth/me").json()["email"] == "hunter@example.com"  # tetap login sebagai admin
    assert admin.post("/admin/users", json=BARU).status_code == 409
    assert admin.post("/admin/users", json={**BARU, "password": "pendek"}).status_code == 422

    admin.post("/auth/logout")
    r = admin.post("/auth/login", json={"email": BARU["email"], "password": BARU["password"]})
    assert r.status_code == 200
    assert admin.get("/admin/ringkasan").status_code == 403


def test_admin_lihat_dan_cari_user(admin):
    admin.post("/admin/users", json=BARU)
    admin.put("/me/profile", json=PROFIL)
    d = admin.post("/admin/users/cari", json={}).json()
    assert d["total"] == 2 and "hash" not in str(d)
    saya = next(u for u in d["users"] if u["email"] == "hunter@example.com")
    assert (saya["program"], saya["berat_kg"], saya["tinggi_cm"], saya["level"]) == ("bulking", 70, 175, 1)
    baru = next(u for u in d["users"] if u["email"] == "baru@example.com")
    assert baru["program"] is None and baru["berat_kg"] is None and baru["jumlah_sesi"] == 0

    assert [u["nama"] for u in admin.post("/admin/users/cari", json={"cari": "ANGGOTA"}).json()["users"]] == ["Anggota Baru"]
    assert admin.post("/admin/users/cari", json={"cari": "%"}).json()["total"] == 0  # bukan wildcard
    hal2 = admin.post("/admin/users/cari", json={"halaman": 2, "per_halaman": 1}).json()
    assert hal2["total"] == 2 and len(hal2["users"]) == 1


def test_ringkasan(admin):
    admin.post("/admin/users", json=BARU)
    admin.put("/me/profile", json=PROFIL)
    r = admin.get("/admin/ringkasan").json()
    assert r["total_user"] == r["user_baru_7_hari"] == 2
    assert r["per_program"] == {"bulking": 1} and r["total_sesi"] == 0


def test_skrip_buat_admin(client):
    from app.db import get_sessionmaker
    from scripts.buat_admin import jadikan_admin

    with get_sessionmaker()() as db:
        assert jadikan_admin(db, "Bos@Example.com", nama="Bos", password="password-bos-1") == "dibuat"
        client.post("/auth/register", json=AKUN)
        assert jadikan_admin(db, AKUN["email"]) == "dinaikkan"
    assert client.get("/admin/ringkasan").status_code == 200
    r = client.post("/auth/login", json={"email": "bos@example.com", "password": "password-bos-1"})
    assert r.status_code == 200 and r.json()["is_admin"] is True
