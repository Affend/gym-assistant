"""Pengaman: pembatas percobaan, pencabutan sesi, CSRF, header, dan batas ukuran."""

from datetime import UTC, datetime, timedelta

import jwt
import pytest

from app.config import get_settings
from app.security import COOKIE_NAME
from app.services.ai import OllamaError
from tests.conftest import AKUN, sql

LOGIN = {"email": AKUN["email"], "password": AKUN["password"]}
SALAH = {**LOGIN, "password": "bukan-ini-123"}


def test_login_dibatasi(client, database):
    client.post("/auth/register", json=AKUN)
    client.cookies.clear()
    for _ in range(8):
        assert client.post("/auth/login", json=SALAH).status_code == 401
    r = client.post("/auth/login", json=SALAH)
    assert r.status_code == 429
    assert 0 < int(r.headers["retry-after"]) <= 900
    assert client.post("/auth/login", json=LOGIN).status_code == 429  # password benar pun ditahan
    # Akun lain dari jaringan yang sama tidak ikut terkunci.
    assert client.post("/auth/login", json={**SALAH, "email": "lain@contoh.com"}).status_code == 401
    # Setelah jendela waktunya lewat, bisa masuk lagi.
    sql(database, "UPDATE batas_percobaan SET habis = now() - interval '1 second'")
    assert client.post("/auth/login", json=LOGIN).status_code == 200


def test_login_berhasil_mengosongkan_hitungan(client):
    client.post("/auth/register", json=AKUN)
    for _ in range(3):
        for _ in range(7):
            assert client.post("/auth/login", json=SALAH).status_code == 401
        assert client.post("/auth/login", json=LOGIN).status_code == 200


def test_pembatas_tidak_menyimpan_email_atau_ip(client, database):
    client.post("/auth/login", json=SALAH)
    for (kunci,) in sql(database, "SELECT kunci FROM batas_percobaan").all():
        assert len(kunci) == 64 and "hunter" not in kunci and "testclient" not in kunci


def test_daftar_dan_chat_dibatasi(client, monkeypatch):
    def stream(messages, options=None):
        yield "ok"

    monkeypatch.setattr("app.routers.chat.stream_chat", stream)
    client.post("/auth/register", json=AKUN)
    kode = [client.post("/chat/stream", json={"pesan": "halo"}).status_code for _ in range(13)]
    assert kode == [200] * 12 + [429]
    kode = [client.post("/auth/register", json=AKUN).status_code for _ in range(20)]
    assert kode == [409] * 19 + [429]


def test_ip_hanya_dipercaya_di_vercel(client, monkeypatch):
    from app.services.pembatas import ip_klien

    class Req:
        headers = {"x-forwarded-for": "9.9.9.9", "x-vercel-forwarded-for": "1.2.3.4"}
        client = type("C", (), {"host": "10.0.0.1"})

    assert ip_klien(Req) == "10.0.0.1"
    monkeypatch.setenv("VERCEL", "1")
    assert ip_klien(Req) == "1.2.3.4"


def test_keluar_semua_membatalkan_sesi_lain(client):
    client.post("/auth/register", json=AKUN)
    lama = client.cookies[COOKIE_NAME]
    assert client.post("/auth/keluar-semua").status_code == 204
    client.cookies.set(COOKIE_NAME, lama)
    assert client.get("/auth/me").status_code == 401


def test_ganti_password(client):
    client.post("/auth/register", json=AKUN)
    lama = client.cookies[COOKIE_NAME]
    baru = "kata-baru-456"
    r = client.post("/auth/password", json={"password_lama": "salah-sekali", "password_baru": baru})
    assert r.status_code == 403
    assert client.post("/auth/password", json={"password_baru": baru}).status_code == 403
    r = client.post("/auth/password", json={"password_lama": AKUN["password"], "password_baru": baru})
    assert r.status_code == 200, r.text
    assert client.get("/auth/me").status_code == 200  # perangkat ini tetap masuk

    client.cookies.clear()
    client.cookies.set(COOKIE_NAME, lama)
    assert client.get("/auth/me").status_code == 401  # perangkat lain keluar
    client.cookies.clear()
    assert client.post("/auth/login", json=LOGIN).status_code == 401
    assert client.post("/auth/login", json={**LOGIN, "password": baru}).status_code == 200


def test_token_lama_tanpa_versi_tetap_berlaku(client):
    """User yang sudah login sebelum pembaruan ini tidak boleh tiba-tiba keluar."""
    uid = client.post("/auth/register", json=AKUN).json()["id"]
    now = datetime.now(UTC)
    token = jwt.encode({"sub": uid, "iat": now, "exp": now + timedelta(hours=1)}, get_settings().jwt_secret, "HS256")
    client.cookies.clear()
    client.cookies.set(COOKIE_NAME, token)
    assert client.get("/auth/me").status_code == 200


@pytest.mark.parametrize("password", ["password123", "12345678", "aaaaaaaaaa", "Hunter@Example.com"])
def test_password_gampang_ditolak(client, password):
    assert client.post("/auth/register", json={**AKUN, "password": password}).status_code == 422


def test_sesi_admin_lebih_pendek(client, database):
    client.post("/auth/register", json=AKUN)
    sql(database, "UPDATE users SET is_admin = true")
    r = client.post("/auth/login", json=LOGIN)
    assert "Max-Age=43200" in r.headers["set-cookie"]


@pytest.mark.parametrize("header,boleh", [
    ({"origin": "https://jahat.com"}, False),
    ({"origin": "null"}, False),
    ({"origin": "https://jahat.com", "sec-fetch-site": "cross-site"}, False),
    ({"sec-fetch-site": "cross-site"}, False),
    ({"origin": "http://testserver.jahat.com"}, False),
    ({"origin": "http://testserver"}, True),
    ({"origin": "http://localhost:3000"}, True),
    ({"origin": "http://apa-saja", "sec-fetch-site": "same-origin"}, True),
    ({}, True),
])
def test_situs_lain_tidak_bisa_mengubah_data(client, header, boleh):
    r = client.post("/auth/register", json=AKUN, headers=header)
    assert r.status_code == (201 if boleh else 403)


def test_header_pengaman(client):
    for r in (client.get("/auth/me"), client.get("/"), client.get("/tidak-ada"),
              client.post("/auth/login", json=SALAH, headers={"origin": "https://jahat.com"})):
        assert r.headers["x-content-type-options"] == "nosniff"
        assert r.headers["x-frame-options"] == "DENY"
        assert r.headers["cache-control"] == "no-store"
        assert "frame-ancestors 'none'" in r.headers["content-security-policy"]


def test_body_raksasa_ditolak(client):
    assert client.post("/chat", json={"pertanyaan": "a" * 300_000}).status_code == 413
    assert client.post("/chat", json={"pertanyaan": "a" * 501}).status_code == 422

    def potongan():
        for _ in range(40):
            yield b"a" * 10_000

    assert client.post("/chat", content=potongan()).status_code >= 400


def test_production_lebih_tertutup(client, monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    r = client.post("/auth/register", json=AKUN)
    assert "Secure" in r.headers["set-cookie"]  # walau COOKIE_SECURE lupa diisi
    assert "strict-transport-security" in r.headers

    from app.services import ai
    assert get_settings().ollama_url not in str(ai._galat(f"gagal di {get_settings().ollama_url}"))
    assert isinstance(ai._galat("x"), OllamaError)
