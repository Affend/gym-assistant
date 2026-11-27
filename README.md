# Gym Assistant

Aplikasi gym berbasis AI (GymBot, llama3.2 lewat Ollama) dengan sistem leveling.

## Struktur

```
ai/                  Model AI
  Modelfile            kepribadian GymBot (blok SYSTEM) + parameter — satu-satunya sumber persona
  finetune.py          buat model "gymbot" di Ollama + tes dengan training_data.jsonl
  training_data.jsonl  contoh percakapan
backend/             FastAPI
  app/main.py          API server
  app/config.py        baca backend/.env
  app/db.py            koneksi Postgres/Supabase
  app/data/            data gym: dibaca dari database, cadangan offline di seed_data.py
  app/services/        logika gym, prompt, dan panggilan ke Ollama
  scripts/init_db.py   buat tabel + isi data awal
  chatbot.py           chatbot di terminal
database/
  schema.sql           skema tabel (dijalankan otomatis oleh init_db)
```

## Setup (sekali saja)

### 1. Buat database di Supabase
1. Daftar di [supabase.com](https://supabase.com) → **New project**.
2. Region: **Southeast Asia (Singapore)**. Buat password database dan simpan baik-baik.
3. Setelah project jadi, klik tombol **Connect** di bagian atas dashboard → pilih **Session pooler** → salin URI-nya.
   (Jangan pakai "Direct connection" — itu hanya IPv6 dan sering tidak jalan di jaringan rumah.)

### 2. Isi `backend/.env`
Salin `backend/.env.example` menjadi `backend/.env`, lalu tempel URI tadi ke `DATABASE_URL` dan ganti `[YOUR-PASSWORD]` dengan password database.
Kalau password mengandung karakter spesial (`@ : / # ? %`), encode dulu — misalnya `@` jadi `%40`.

### 3. Install & isi database
Dari folder `backend` di PowerShell:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m scripts.init_db
```

`init_db` aman dijalankan berulang: hanya menambahkan data yang belum ada, tidak pernah menimpa data di database.
Setelah ini **database adalah sumber data utama** — tambah/ubah makanan, latihan, program, dan FAQ lewat Table Editor di Supabase.

> Kalau `Activate.ps1` ditolak PowerShell, jalankan sekali: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

### 4. Buat model GymBot (butuh [Ollama](https://ollama.com))
```powershell
ollama pull llama3.2
python ai/finetune.py
```

## Menjalankan

Dari folder `backend` (venv aktif):

```powershell
uvicorn app.main:app --reload
```
Buka http://localhost:8000/docs. Field `sumber_data` di `GET /` menunjukkan data dibaca dari `database` atau `seed`.

Chatbot di terminal:
```powershell
python chatbot.py
```

Mode offline: kosongkan `DATABASE_URL` di `.env` — data diambil dari `app/data/seed_data.py`.

## Roadmap
- [x] Fase 0 — Rapikan fondasi, koneksi Supabase
- [ ] Fase 1 — Tabel user/leveling + auth
- [ ] Fase 2 — AI service (chat streaming, konteks user, generator quest)
- [ ] Fase 3 — Leveling engine (XP, level, rank, quest harian)
- [ ] Fase 4–6 — Frontend Next.js
- [ ] Fase 7 — Polish & deploy
