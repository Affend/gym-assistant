"""
Tes yang butuh database memakai TEST_DATABASE_URL (database KHUSUS tes —
isinya dihapus tiap tes). Tanpa variabel itu, tes database di-skip.

    $env:TEST_DATABASE_URL="postgresql://postgres:password@localhost:5432/gym_test"
    pytest
"""

import os
from urllib.parse import urlparse

import pytest

TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL")

if TEST_DATABASE_URL:
    nama_db = urlparse(TEST_DATABASE_URL).path.lstrip("/")
    if "test" not in nama_db:
        raise RuntimeError(
            f"TEST_DATABASE_URL menunjuk ke database '{nama_db}'. Tes MENGHAPUS data, jadi nama "
            "databasenya wajib mengandung kata 'test' (mis. gym_test) supaya tidak salah sasaran."
        )
    # Variabel environment mengalahkan isi backend/.env.
    os.environ["DATABASE_URL"] = TEST_DATABASE_URL
    os.environ["JWT_SECRET"] = "secret-khusus-tes-" + "x" * 32
    os.environ["COOKIE_SECURE"] = "false"


@pytest.fixture(autouse=True)
def tanpa_ollama(monkeypatch):
    """Tes tidak pernah memanggil Ollama asli: hasilnya harus pasti dan cepat.
    Tes yang butuh jawaban AI mengganti fungsi terkait dengan versi palsu."""
    import requests

    from app.services import ai, retrieval

    def embed_mati(texts):
        raise requests.ConnectionError("Ollama dimatikan di tes")

    def post_mati(payload, *, stream):
        raise ai.OllamaError("Ollama dimatikan di tes")

    monkeypatch.setattr(retrieval, "embed", embed_mati)
    monkeypatch.setattr(ai, "_post", post_mati)
    retrieval.reset_index()
    yield
    retrieval.reset_index()


@pytest.fixture
def data_seed(monkeypatch):
    """Data gym dari seed (tanpa database), untuk tes yang tidak butuh Postgres."""
    import app.data as data_mod

    data = data_mod._from_seed()
    monkeypatch.setattr(data_mod, "_data", data)
    return data


@pytest.fixture(scope="session")
def database():
    if not TEST_DATABASE_URL:
        pytest.skip("TEST_DATABASE_URL tidak diisi")
    from app.config import get_settings
    from app.db import get_engine, get_sessionmaker
    from scripts import init_db

    get_settings.cache_clear()
    get_engine.cache_clear()
    get_sessionmaker.cache_clear()
    assert init_db.main() == 0
    return get_engine()


@pytest.fixture
def client(database):
    from fastapi.testclient import TestClient
    from sqlalchemy import text

    from app.main import app

    with database.begin() as conn:
        conn.execute(text("TRUNCATE users CASCADE"))
    with TestClient(app) as c:
        yield c


AKUN = {"email": "Hunter@Example.com", "password": "rahasia-123", "nama": "Hunter Baru"}

PROFIL = {
    "jenis_kelamin": "pria",
    "tanggal_lahir": "2003-05-10",
    "tinggi_cm": 175,
    "berat_kg": 70,
    "aktivitas": "sedang",
    "program": "bulking",
}


@pytest.fixture
def logged_in(client):
    r = client.post("/auth/register", json=AKUN)
    assert r.status_code == 201, r.text
    return client


@pytest.fixture
def onboarded(logged_in):
    r = logged_in.put("/me/profile", json=PROFIL)
    assert r.status_code == 200, r.text
    return logged_in
