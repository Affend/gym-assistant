# Gym Assistant

Aplikasi gym berbasis AI (GymBot, llama3.2 lewat Ollama) dengan sistem leveling.
Semua AI jalan lokal di laptop lewat Ollama — tidak ada biaya API.

## Struktur

```
ai/                  Model AI
  Modelfile            kepribadian GymBot (blok SYSTEM) + parameter — satu-satunya sumber persona
  finetune.py          buat model "gymbot" di Ollama + tes dengan training_data.jsonl
  training_data.jsonl  contoh percakapan; baris "fewshot": true ikut dikirim sebagai contoh gaya jawaban
backend/             FastAPI
  app/main.py          API server
  app/config.py        baca backend/.env
  app/db.py            koneksi Postgres/Supabase
  app/models/          tabel database (SQLAlchemy)
  app/routers/         endpoint: auth (login), me (profil & status), chat (GymBot), quests
  app/schemas/         format request/response API
  app/security.py      hash password (argon2) + token login (JWT)
  app/data/            data gym: dibaca dari database, cadangan offline di seed_data.py
  app/services/        logika gym, leveling, profil, prompt, pencarian fakta, quest, panggilan Ollama
  migrations/          migrasi database (Alembic)
  scripts/init_db.py   jalankan migrasi + isi data awal
  tests/               tes otomatis (pytest)
  chatbot.py           chatbot di terminal
```

## Setup (sekali saja)

### 1. Buat database di Supabase
1. Daftar di [supabase.com](https://supabase.com) → **New project**.
2. Region: **Southeast Asia (Singapore)**. Buat password database dan simpan baik-baik.
3. Setelah project jadi, klik tombol **Connect** di bagian atas dashboard → pilih **Session pooler** → salin URI-nya.
   (Jangan pakai "Direct connection" — itu hanya IPv6 dan sering tidak jalan di jaringan rumah.)

### 2. Isi `backend/.env`
Salin `backend/.env.example` menjadi `backend/.env`, lalu:
- `DATABASE_URL`: tempel URI tadi dan ganti `[YOUR-PASSWORD]` dengan password database.
  Kalau password mengandung karakter spesial (`@ : / # ? %`), encode dulu — misalnya `@` jadi `%40`.
- `JWT_SECRET`: isi dengan hasil perintah ini (kunci rahasia untuk token login):
  ```powershell
  python -c "import secrets; print(secrets.token_urlsafe(48))"
  ```

### 3. Install & isi database
Dari folder `backend` di PowerShell:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m scripts.init_db
```

`init_db` menjalankan migrasi database (membuat/memperbarui tabel) lalu mengisi data awal.
Aman dijalankan berulang: hanya menambahkan data yang belum ada, tidak pernah menimpa data di database.
Jalankan lagi setiap kali ada migrasi baru (setelah `git pull`).
Setelah ini **database adalah sumber data utama** — tambah/ubah makanan, latihan, program, dan FAQ lewat Table Editor di Supabase.

> Kalau `Activate.ps1` ditolak PowerShell, jalankan sekali: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

### 4. Siapkan AI (butuh [Ollama](https://ollama.com))
Dari root proyek:
```powershell
ollama pull llama3.2
ollama pull qwen3-embedding:0.6b
backend\.venv\Scripts\python ai\finetune.py
```
- `llama3.2` (2 GB) — model dasar GymBot. `finetune.py` membuat model `gymbot` dari `ai/Modelfile`
  lalu mengetes beberapa pertanyaan memakai prompt yang sama dengan aplikasi.
- `qwen3-embedding:0.6b` (639 MB) — untuk mencari fakta yang nyambung dengan pertanyaan walau
  kata-katanya beda ("turunin berat badan" → program cutting). Tanpa model ini GymBot tetap jalan,
  hanya pencariannya pakai kata kunci.

Ubah kepribadian GymBot cukup di blok `SYSTEM` pada `ai/Modelfile`, lalu jalankan `finetune.py` lagi.

## Menjalankan

Dari folder `backend` (venv aktif):

```powershell
uvicorn app.main:app --reload
```
Buka http://localhost:8000/docs. Field `sumber_data` di `GET /` menunjukkan data dibaca dari `database` atau `seed`.

Coba alur user di halaman `/docs` (cookie login tersimpan otomatis di browser):
1. `POST /auth/register` — buat akun (otomatis login, Level 1 Rank E)
2. `PUT /me/profile` — onboarding: data tubuh + pilih program
3. `GET /me/status` — Status Window: level, XP, rank, stat, streak
4. `GET /me/profile` — profil + TDEE dan target kalori/protein harian
5. `GET /quests/today` — Daily Quest hari ini (dibuat AI saat pertama dibuka, ±2 detik)
6. `POST /chat/stream` — ngobrol dengan GymBot (lihat di bawah)
7. `GET /chat/conversations` — daftar percakapan; `GET`/`DELETE /chat/conversations/{id}` — isi / hapus

### Chat GymBot
`POST /chat/stream` dengan body `{"pesan": "...", "conversation_id": null}` (isi `conversation_id`
untuk melanjutkan percakapan). Jawaban dikirim bertahap sebagai Server-Sent Events:

```
event: meta   data: {"conversation_id": "..."}
event: token  data: {"teks": "potongan jawaban"}     ← berulang, tampilkan langsung
event: error  data: {"pesan": "..."}                 ← hanya kalau Ollama bermasalah
event: done   data: {"message_id": 123}
```

Sebelum menjawab, backend menyusun system prompt berisi: persona dari Modelfile, ringkasan
pengetahuan gym, profil user (level, program, target kalori/protein, jadwal & quest hari ini,
latihan 7 hari terakhir), fakta yang paling nyambung dengan pertanyaan, dan contoh gaya jawaban.
Riwayat 10 pesan terakhir ikut dikirim (`CHAT_HISTORY_LIMIT`).

### Daily Quest
AI memilih 2–4 gerakan dari split latihan hari ini dalam format JSON yang dikunci schema. Backend
lalu memvalidasi: gerakan harus dari database, jumlah set dibatasi sesuai rank (E maks 3 set),
format rep dicek, dan XP hadiah ditentukan backend (bukan AI). Kalau Ollama mati atau jawabannya
tidak valid, quest dibuat dari template program. Rest day → Recovery Quest (stretching, jalan, tidur).
Satu quest per user per hari (menurut zona waktu user).

Chatbot di terminal (multi-turn, jawaban streaming):
```powershell
python chatbot.py                            # pakai Ollama
$env:CHAT_MODE="demo"; python chatbot.py      # tanpa Ollama: tampilkan fakta yang ditemukan
```

Mode offline: kosongkan `DATABASE_URL` di `.env` — data diambil dari `app/data/seed_data.py` (login & profil tidak bisa dipakai).

## Tes

Butuh database Postgres KHUSUS tes (isinya dihapus tiap tes; nama database wajib mengandung "test").
Jangan pakai database Supabase kamu. Contoh pakai PostgreSQL lokal:

```powershell
pip install -r requirements-dev.txt
$env:TEST_DATABASE_URL="postgresql://postgres:PASSWORD@localhost:5432/gym_test"
pytest
```
Tanpa `TEST_DATABASE_URL`, hanya tes yang tidak butuh database yang jalan.
Tes tidak pernah memanggil Ollama asli — jawaban AI diganti versi palsu supaya hasilnya pasti.

## Mengubah struktur tabel

1. Ubah model di `backend/app/models/`
2. `alembic revision --autogenerate -m "jelaskan perubahannya"` lalu cek file baru di `migrations/versions/`
3. `python -m scripts.init_db` (atau `alembic upgrade head`)

Tabel baru wajib mengaktifkan RLS di migrasinya (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`) —
tanpa itu tabel bisa dibaca siapa saja lewat Supabase Data API. Tes `test_semua_tabel_public_pakai_rls` akan gagal kalau lupa.

## Roadmap
- [x] Fase 0 — Rapikan fondasi, koneksi Supabase
- [x] Fase 1 — Tabel user/leveling + auth
- [x] Fase 2 — AI service (chat streaming, konteks user, pencarian fakta, generator quest)
- [ ] Fase 3 — Leveling engine (catat latihan, progres quest, XP, level, rank, streak)
- [ ] Fase 4–6 — Frontend Next.js
- [ ] Fase 7 — Polish & deploy
