"""Masuk dengan Google. Server Google diganti versi palsu; yang diuji adalah pemeriksaan di pihak kita."""

import time
from urllib.parse import parse_qs, urlparse

import jwt
import pytest

from app.security import COOKIE_NAME
from app.services import google
from tests.conftest import AKUN, sql

EMAIL = AKUN["email"].lower()


class GooglePalsu:
    def __init__(self, client):
        self.c = client
        self.ubah = {}

    def mulai(self, sambung=False) -> dict:
        r = self.c.get("/auth/google", params={"sambung": sambung} if sambung else {}, follow_redirects=False)
        assert r.status_code == 303, r.text
        url = urlparse(r.headers["location"])
        assert url.netloc == "accounts.google.com"
        self.izin = {k: v[0] for k, v in parse_qs(url.query).items()}
        return self.izin

    def id_token(self, code, verifier):
        self.verifier = verifier
        klaim = {
            "iss": "https://accounts.google.com", "aud": "klien-tes", "sub": "g-1", "email": "Baru@Gmail.com",
            "email_verified": True, "name": "Orang Baru", "nonce": self.izin["nonce"], "exp": time.time() + 60,
        }
        return jwt.encode({**klaim, **self.ubah}, "x" * 32, "HS256")

    def kembali(self, **q) -> str:
        r = self.c.get("/auth/google/callback", params={"code": "kode", "state": self.izin["state"], **q},
                       follow_redirects=False)
        assert r.status_code == 303, r.text
        return r.headers["location"]

    def masuk(self, sambung=False, **ubah) -> str:
        self.ubah = ubah
        self.mulai(sambung)
        return self.kembali()


@pytest.fixture
def g(client, monkeypatch):
    palsu = GooglePalsu(client)
    monkeypatch.setattr(google, "_tukar_kode", palsu.id_token)
    return palsu


def test_user_baru_lalu_masuk_lagi(g, client, database):
    assert client.get("/auth/opsi").json() == {"google": True}
    izin = g.mulai()
    assert izin["redirect_uri"] == "http://localhost:3000/api/auth/google/callback"
    assert izin["code_challenge_method"] == "S256"
    assert g.kembali() == "/awakening"
    me = client.get("/auth/me").json()
    assert (me["email"], me["nama"]) == ("baru@gmail.com", "Orang Baru")
    assert (me["punya_password"], me["google_tersambung"], me["is_admin"]) == (False, True, False)

    client.cookies.clear()
    # Dikenali dari ID Google walau emailnya berganti; tidak membuat akun kedua.
    assert g.masuk(email="ganti@gmail.com") == "/awakening"
    assert client.get("/auth/me").json()["id"] == me["id"]
    assert sql(database, "SELECT count(*) FROM users").scalar_one() == 1


def test_akun_google_tidak_bisa_login_password(g, client):
    g.masuk()
    client.cookies.clear()
    r = client.post("/auth/login", json={"email": "baru@gmail.com", "password": ""})
    assert r.status_code == 401 and r.json()["detail"] == "Email atau password salah"


def test_buat_password_untuk_akun_google(g, client, monkeypatch):
    from datetime import timedelta

    g.masuk()
    monkeypatch.setattr("app.routers.auth.LOGIN_BARU", timedelta(0))
    assert client.post("/auth/password", json={"password_baru": "kata-baru-456"}).status_code == 403
    monkeypatch.setattr("app.routers.auth.LOGIN_BARU", timedelta(minutes=10))
    r = client.post("/auth/password", json={"password_baru": "kata-baru-456"})
    assert r.status_code == 200 and r.json()["punya_password"] is True


def test_email_yang_didaftarkan_orang_lain_diambil_alih_pemiliknya(g, client):
    """Penyerang mendaftar duluan memakai email korban, lalu korban masuk lewat Google."""
    korban = {**AKUN, "email": "korban@gmail.com"}
    client.post("/auth/register", json=korban)
    sesi_penyerang = client.cookies[COOKIE_NAME]
    client.cookies.clear()

    assert g.masuk(email="korban@gmail.com") == "/awakening"
    assert client.get("/auth/me").json()["punya_password"] is False
    client.cookies.clear()
    client.cookies.set(COOKIE_NAME, sesi_penyerang)
    assert client.get("/auth/me").status_code == 401
    client.cookies.clear()
    r = client.post("/auth/login", json={"email": korban["email"], "password": korban["password"]})
    assert r.status_code == 401


def test_admin_dan_email_luar_wajib_password_dulu(g, client, database):
    client.post("/auth/register", json=AKUN)
    client.cookies.clear()
    assert g.masuk(email=EMAIL) == "/login?google=pakai_password"  # bukan Gmail / Workspace
    sql(database, "UPDATE users SET is_admin = true")
    assert g.masuk(email=EMAIL, hd="example.com") == "/login?google=pakai_password"
    assert COOKIE_NAME not in client.cookies


def test_sambungkan_dari_profil(g, client):
    client.post("/auth/register", json=AKUN)
    assert g.masuk(sambung=True, email="orang@lain.com") == "/profil?google=email_beda"
    assert g.masuk(sambung=True, email=EMAIL) == "/profil?google=tersambung"
    me = client.get("/auth/me").json()
    assert me["google_tersambung"] and me["punya_password"]
    client.cookies.clear()
    assert g.masuk(email=EMAIL) == "/awakening"


def test_sambungkan_wajib_login(client):
    r = client.get("/auth/google", params={"sambung": True}, follow_redirects=False)
    assert r.headers["location"] == "/login"


@pytest.mark.parametrize("ubah,kode", [
    ({"aud": "aplikasi-lain"}, "gagal"),
    ({"iss": "https://palsu.com"}, "gagal"),
    ({"exp": 1}, "gagal"),
    ({"nonce": "lain"}, "gagal"),
    ({"email_verified": False}, "email_belum_verifikasi"),
    ({"email_verified": "true"}, "email_belum_verifikasi"),
])
def test_token_janggal_ditolak(g, client, ubah, kode):
    assert g.masuk(**ubah) == f"/login?google={kode}"
    assert client.get("/auth/me").status_code == 401


def test_state_wajib_cocok(g, client):
    g.mulai()
    assert g.kembali(state="lain") == "/login?google=kedaluwarsa"
    g.mulai()
    client.cookies.clear()  # dibuka di browser lain: tidak ada cookie pengaman
    assert g.kembali() == "/login?google=kedaluwarsa"


def test_batal_di_halaman_google(g):
    g.mulai()
    assert g.kembali(error="access_denied") == "/login?google=dibatalkan"


def test_cookie_google_bukan_cookie_login(g, client):
    g.mulai()
    isi = client.cookies[google.COOKIE_GOOGLE]
    client.cookies.clear()
    client.cookies.set(COOKIE_NAME, isi)
    assert client.get("/auth/me").status_code == 401


def test_mati_kalau_belum_dikonfigurasi(client, monkeypatch):
    from app.config import get_settings

    monkeypatch.setattr(get_settings(), "google_client_secret", None)
    assert client.get("/auth/opsi").json() == {"google": False}
    r = client.get("/auth/google", follow_redirects=False)
    assert r.headers["location"] == "/login?google=nonaktif"
