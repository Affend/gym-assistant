from alembic import command
from alembic.config import Config
from sqlalchemy import text

from app.config import BACKEND_DIR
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
    assert jumlah == {"foods": 39, "exercises": 28, "programs": 5, "program_aliases": 29, "faq_data": 13}

    assert init_db.main() == 0
    assert "tidak ada yang ditambahkan" in capsys.readouterr().out


def test_endpoint_data_gym(client):
    assert client.get("/").json()["sumber_data"] == "database"
    assert client.get("/makanan/dada_ayam").json()["protein"] == 31
