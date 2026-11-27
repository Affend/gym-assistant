-- =========================================================================
-- SKEMA DATA REFERENSI GYM (PostgreSQL / Supabase)
-- =========================================================================
-- Aman dijalankan berkali-kali (IF NOT EXISTS).
-- Isi datanya TIDAK ada di sini — seed diisi dari backend/app/data/seed_data.py:
--     cd backend
--     python -m scripts.init_db
-- (init_db juga menjalankan file ini, jadi tidak perlu paste manual.)
-- =========================================================================

-- =========================================================================
-- PEMBUATAN TABEL (DDL)
-- =========================================================================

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

-- Indexing untuk optimasi kecepatan pencarian chatbot
CREATE INDEX IF NOT EXISTS idx_foods_kategori ON foods(kategori);
CREATE INDEX IF NOT EXISTS idx_exercises_kategori ON exercises(kategori);
CREATE INDEX IF NOT EXISTS idx_faq_tags_gin ON faq_data USING gin (tags);

-- =========================================================================
-- KEAMANAN (Supabase)
-- =========================================================================
-- Tabel di schema public otomatis terbuka lewat Supabase Data API (REST)
-- memakai anon key — key itu publik di frontend. RLS aktif tanpa policy
-- = akses lewat Data API ditutup. Backend FastAPI konek sebagai role
-- postgres (pemilik tabel), jadi tetap bisa baca/tulis seperti biasa.
ALTER TABLE foods           ENABLE ROW LEVEL SECURITY;
ALTER TABLE exercises       ENABLE ROW LEVEL SECURITY;
ALTER TABLE programs        ENABLE ROW LEVEL SECURITY;
ALTER TABLE program_aliases ENABLE ROW LEVEL SECURITY;
ALTER TABLE faq_data        ENABLE ROW LEVEL SECURITY;
