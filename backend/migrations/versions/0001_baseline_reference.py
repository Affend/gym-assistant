"""baseline: tabel data referensi gym

Tabel yang dulu dibuat oleh database/schema.sql (Fase 0). Memakai IF NOT EXISTS
supaya aman untuk database yang sudah berisi tabel-tabel ini.

Revision ID: 0001
Revises:
Create Date: 2026-11-27
"""
from typing import Sequence, Union

from alembic import op

revision: str = "0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

REFERENCE_DDL = """
CREATE TABLE IF NOT EXISTS foods (
    id SERIAL PRIMARY KEY,
    key_name VARCHAR(50) UNIQUE NOT NULL,
    kategori VARCHAR(20) NOT NULL,
    protein NUMERIC(5,2) NOT NULL,
    karbo NUMERIC(5,2) NOT NULL,
    lemak NUMERIC(5,2) NOT NULL,
    kalori INTEGER NOT NULL,
    unit VARCHAR(30) NOT NULL
);

CREATE TABLE IF NOT EXISTS exercises (
    id SERIAL PRIMARY KEY,
    kategori VARCHAR(30) NOT NULL,
    nama VARCHAR(100) NOT NULL,
    jml_set INTEGER NOT NULL,
    rep VARCHAR(30) NOT NULL
);

CREATE TABLE IF NOT EXISTS programs (
    id SERIAL PRIMARY KEY,
    key_name VARCHAR(50) UNIQUE NOT NULL,
    deskripsi TEXT NOT NULL,
    kalori_multiplier NUMERIC(4,2) NOT NULL,
    protein_per_kg NUMERIC(4,2) NOT NULL,
    karbo_persen NUMERIC(4,2) NOT NULL,
    lemak_persen NUMERIC(4,2) NOT NULL,
    meals_per_day INTEGER NOT NULL,
    split_latihan VARCHAR(20)[] NOT NULL
);

CREATE TABLE IF NOT EXISTS program_aliases (
    id SERIAL PRIMARY KEY,
    program_id INTEGER REFERENCES programs(id) ON DELETE CASCADE,
    alias VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS faq_data (
    id SERIAL PRIMARY KEY,
    jawaban TEXT NOT NULL,
    tags TEXT[] NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_foods_kategori ON foods(kategori);
CREATE INDEX IF NOT EXISTS idx_exercises_kategori ON exercises(kategori);
CREATE INDEX IF NOT EXISTS idx_faq_tags_gin ON faq_data USING gin (tags);

ALTER TABLE foods           ENABLE ROW LEVEL SECURITY;
ALTER TABLE exercises       ENABLE ROW LEVEL SECURITY;
ALTER TABLE programs        ENABLE ROW LEVEL SECURITY;
ALTER TABLE program_aliases ENABLE ROW LEVEL SECURITY;
ALTER TABLE faq_data        ENABLE ROW LEVEL SECURITY;
"""


def upgrade() -> None:
    op.execute(REFERENCE_DDL)
    # Supabase membuka semua tabel di schema public lewat Data API (anon key).
    # RLS aktif tanpa policy = tertutup; backend (pemilik tabel) tetap bisa akses.
    op.execute("ALTER TABLE alembic_version ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS faq_data, program_aliases, programs, exercises, foods")
