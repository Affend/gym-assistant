from datetime import UTC, datetime, timedelta

import jwt
from sqlalchemy import text

from app.security import COOKIE_NAME
from tests.conftest import AKUN


def test_register_login_me_logout(client):
    r = client.post("/auth/register", json=AKUN)
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["email"] == "hunter@example.com"  # disimpan huruf kecil
    assert body["sudah_onboarding"] is False
    assert AKUN["password"] not in r.text and "hash" not in r.text and "argon2" not in r.text

    assert client.get("/auth/me").json()["email"] == "hunter@example.com"

    assert client.post("/auth/logout").status_code == 204
    assert client.get("/auth/me").status_code == 401

    r = client.post("/auth/login", json={"email": "HUNTER@example.com", "password": AKUN["password"]})
    assert r.status_code == 200, r.text
    assert client.get("/auth/me").status_code == 200


def test_cookie_aman(client):
    r = client.post("/auth/register", json=AKUN)
    cookie = r.headers["set-cookie"]
    assert cookie.startswith(f"{COOKIE_NAME}=")
    assert "HttpOnly" in cookie
    assert "samesite=lax" in cookie.lower()


def test_email_duplikat_ditolak(client):
    client.post("/auth/register", json=AKUN)
    r = client.post("/auth/register", json={**AKUN, "email": "HUNTER@EXAMPLE.COM"})
    assert r.status_code == 409


def test_login_salah_pesan_sama(client):
    client.post("/auth/register", json=AKUN)
    client.cookies.clear()
    salah_pw = client.post("/auth/login", json={"email": AKUN["email"], "password": "bukan-ini-123"})
    tak_ada = client.post("/auth/login", json={"email": "orang@lain.com", "password": "bukan-ini-123"})
    assert salah_pw.status_code == tak_ada.status_code == 401
    assert salah_pw.json() == tak_ada.json()  # tidak membocorkan email mana yang terdaftar


def test_validasi_register(client):
    assert client.post("/auth/register", json={**AKUN, "password": "pendek"}).status_code == 422
    assert client.post("/auth/register", json={**AKUN, "email": "bukan-email"}).status_code == 422
    assert client.post("/auth/register", json={**AKUN, "nama": "   "}).status_code == 422


def test_password_disimpan_sebagai_hash(client, database):
    client.post("/auth/register", json=AKUN)
    with database.connect() as conn:
        h = conn.execute(text("SELECT password_hash FROM users")).scalar_one()
    assert h.startswith("$argon2") and AKUN["password"] not in h


def test_token_palsu_dan_kedaluwarsa_ditolak(client):
    r = client.post("/auth/register", json=AKUN)
    user_id = r.json()["id"]
    client.cookies.clear()

    client.cookies.set(COOKIE_NAME, "token-ngawur")
    assert client.get("/auth/me").status_code == 401

    from app.config import get_settings
    secret = get_settings().jwt_secret
    lewat = datetime.now(UTC) - timedelta(hours=1)
    expired = jwt.encode({"sub": user_id, "iat": lewat, "exp": lewat}, secret, algorithm="HS256")
    client.cookies.set(COOKIE_NAME, expired)
    assert client.get("/auth/me").status_code == 401

    palsu = jwt.encode({"sub": user_id, "exp": datetime.now(UTC) + timedelta(hours=1)}, "x" * 40, algorithm="HS256")
    client.cookies.set(COOKIE_NAME, palsu)
    assert client.get("/auth/me").status_code == 401


def test_tanpa_login_ditolak(client):
    for path in ("/auth/me", "/me/profile", "/me/status"):
        assert client.get(path).status_code == 401, path
