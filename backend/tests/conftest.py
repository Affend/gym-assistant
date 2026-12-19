"""
Tes yang butuh database memakai TEST_DATABASE_URL (database KHUSUS tes —
isinya dihapus tiap tes). Tanpa variabel itu, tes database di-skip.

    $env:TEST_DATABASE_URL="postgresql://postgres:password@localhost:5432/gym_test"
    pytest
"""

import os
from datetime import datetime, timedelta
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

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
    # Nilai palsu: tes tidak pernah menghubungi Google (penukaran kodenya diganti versi palsu).
    os.environ["GOOGLE_CLIENT_ID"] = "klien-tes"
    os.environ["GOOGLE_CLIENT_SECRET"] = "bukan-rahasia"
    os.environ["PUBLIC_URL"] = "http://localhost:3000"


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
        conn.execute(text("TRUNCATE users, batas_percobaan CASCADE"))  # langganan & pembayaran ikut (CASCADE)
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


WIB = ZoneInfo("Asia/Jakarta")


@pytest.fixture
def jam(monkeypatch):
    """Atur "sekarang" untuk logika game. Mulai: Senin 7 Des 2026 08:00 WIB (bulking: latihan dada)."""

    class Jam:
        waktu = datetime(2026, 12, 7, 8, 0, tzinfo=WIB)

        def atur(self, waktu: datetime):
            self.waktu = waktu

        def maju(self, **delta):
            self.waktu += timedelta(**delta)

    j = Jam()
    monkeypatch.setattr("app.clock.sekarang", lambda: j.waktu)
    return j


class Gym:
    """Jalan pintas untuk alur catat latihan di tes."""

    def __init__(self, client):
        self.c = client
        self.id = {e["nama"]: e["id"] for e in client.get("/exercises").json()}

    def mulai(self) -> int:
        r = self.c.post("/workouts", json={})
        assert r.status_code in (200, 201), r.text
        return r.json()["id"]

    def set(self, sesi: int, nama: str, rep=None, beban=None, durasi=None, status=201) -> dict:
        body = {"exercise_id": self.id[nama], "rep": rep, "beban_kg": beban, "durasi_detik": durasi}
        r = self.c.post(f"/workouts/{sesi}/sets", json={k: v for k, v in body.items() if v is not None})
        assert r.status_code == status, r.text
        return r.json()

    def selesai(self, sesi: int) -> dict:
        r = self.c.post(f"/workouts/{sesi}/selesai")
        assert r.status_code == 200, r.text
        return r.json()

    def status(self) -> dict:
        return self.c.get("/me/status").json()

    def quest(self) -> dict:
        r = self.c.get("/quests/today")
        assert r.status_code == 200, r.text
        return r.json()

    def board(self) -> list[dict]:
        return self.c.get("/quests").json()

    def kerjakan(self, quest: dict) -> dict:
        """Catat set yang pas memenuhi semua tugas quest latihan. Return hadiah set terakhir."""
        from app.services.quests import syarat_set

        sesi = self.mulai()
        hadiah = None
        for t in quest["tugas"]:
            jenis, minimal = syarat_set(t["target_rep"])
            isi = {"durasi": minimal} if jenis == "detik" else {"rep": minimal if jenis == "rep" else 10}
            for _ in range(t["target_set"]):
                hadiah = self.set(sesi, t["nama"], **isi)["hadiah"]
        return hadiah


@pytest.fixture
def gym(jam, onboarded):
    return Gym(onboarded)


def sql(database, query: str, **params):
    from sqlalchemy import text

    with database.begin() as conn:
        return conn.execute(text(query), params)


def cek_buku_besar(database):
    """player_stats.total_xp harus selalu sama dengan jumlah xp_events."""
    rows = sql(database, """
        SELECT s.total_xp, COALESCE(SUM(e.jumlah), 0) AS ledger
        FROM player_stats s LEFT JOIN xp_events e ON e.user_id = s.user_id
        GROUP BY s.user_id, s.total_xp
    """).all()
    for total, ledger in rows:
        assert total == ledger, f"total_xp {total} != buku besar {ledger}"
