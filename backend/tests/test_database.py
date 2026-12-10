from alembic import command
from alembic.config import Config
from sqlalchemy import text

from app.config import BACKEND_DIR
from app.data import seed_data
from app.data.repository import load_from_database
from scripts import init_db


def test_semua_tabel_public_pakai_rls(database):
    """Tanpa RLS, tabel bisa dibaca siapa saja lewat Supabase Data API (anon key)."""
    with database.connect() as conn:
        tanpa_rls = conn.execute(text("""
            SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity
        """)).scalars().all()
    assert tanpa_rls == []


def test_model_sinkron_dengan_migrasi(database):
    command.check(Config(BACKEND_DIR / "alembic.ini"))  # error kalau ada perubahan model tanpa migrasi


def test_seed_lengkap_dan_idempotent(database, capsys):
    with database.connect() as conn:
        jumlah = {
            t: conn.execute(text(f"SELECT count(*) FROM {t}")).scalar_one()
            for t in ("foods", "exercises", "programs", "program_aliases", "faq_data")
        }
    assert jumlah == {"foods": 39, "exercises": 52, "programs": 5, "program_aliases": 29, "faq_data": 13}
    with database.connect() as conn:
        utama = dict(conn.execute(text("SELECT utama, count(*) FROM exercises GROUP BY utama")).all())
    assert utama == {True: 28, False: 24}

    assert init_db.main() == 0
    assert "tidak ada yang ditambahkan" in capsys.readouterr().out


def test_teknik_gerakan_terisi_dan_editan_tidak_ditimpa(database):
    with database.begin() as conn:
        assert conn.execute(text("SELECT count(*) FROM exercises WHERE teknik IS NULL")).scalar_one() == 0
        conn.execute(text("UPDATE exercises SET teknik = 'versi admin' WHERE nama = 'Squat'"))
        conn.execute(text("UPDATE exercises SET teknik = NULL WHERE nama = 'Plank'"))
    try:
        with database.begin() as conn:
            assert init_db.seed(conn)["teknik gerakan"] == 1     # hanya yang kosong yang diisi
        with database.connect() as conn:
            teknik = dict(conn.execute(text("SELECT nama, teknik FROM exercises WHERE nama IN ('Squat', 'Plank')")).all())
        assert teknik == {"Squat": "versi admin", "Plank": seed_data.TEKNIK["Plank"]}
    finally:
        with database.begin() as conn:
            conn.execute(text("UPDATE exercises SET teknik = :t WHERE nama = 'Squat'"), {"t": seed_data.TEKNIK["Squat"]})

    data = load_from_database(database)
    assert data.exercises["dada"][0]["teknik"] == seed_data.TEKNIK["Bench Press"]


def test_alat_dan_otot_terisi_dan_editan_tidak_ditimpa(database):
    with database.begin() as conn:
        for kolom in ("alat", "otot"):
            assert conn.execute(text(f"SELECT count(*) FROM exercises WHERE {kolom} IS NULL")).scalar_one() == 0
        conn.execute(text("""UPDATE exercises SET otot = '[{"otot": "dada", "persen": 100}]' WHERE nama = 'Squat'"""))
        conn.execute(text("UPDATE exercises SET alat = NULL, otot = NULL WHERE nama = 'Hip Thrust'"))
    try:
        with database.begin() as conn:
            hasil = init_db.seed(conn)
        assert hasil["alat gerakan"] == 1 and hasil["otot gerakan"] == 1
        with database.connect() as conn:
            baris = {r.nama: r for r in conn.execute(
                text("SELECT nama, alat, otot FROM exercises WHERE nama IN ('Squat', 'Hip Thrust')"))}
        assert baris["Squat"].otot == [{"otot": "dada", "persen": 100}]   # editan admin tetap
        assert baris["Hip Thrust"].alat == seed_data.DETAIL["Hip Thrust"][0]
        assert baris["Hip Thrust"].otot[0] == {"otot": "bokong", "persen": seed_data.DETAIL["Hip Thrust"][1]["bokong"]}
    finally:
        with database.begin() as conn:
            conn.execute(text("UPDATE exercises SET otot = NULL WHERE nama = 'Squat'"))
            init_db.seed(conn)

    data = load_from_database(database)
    bench = data.exercises["dada"][0]
    assert (bench["alat"], bench["utama"], bench["otot"][0]) == ("barbell", True, {"otot": "dada", "persen": 55})
    assert not next(e for e in data.exercises["kaki"] if e["nama"] == "Goblet Squat")["utama"]


def test_endpoint_data_gym(client):
    assert client.get("/").json()["sumber_data"] == "database"
    assert client.get("/makanan/dada_ayam").json()["protein"] == 31
