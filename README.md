# Gym Assistant

Aplikasi gym dengan **AI Buddy** (qwen2.5:7b lewat Ollama) dan sistem leveling.
Semua AI jalan lokal di laptop lewat Ollama — tidak ada biaya API.

## Struktur

```
ai/                  Model AI
  Modelfile            kepribadian Buddy (blok SYSTEM) + parameter — satu-satunya sumber persona
  finetune.py          buat model "gymbot" di Ollama + tes dengan training_data.jsonl
  training_data.jsonl  contoh percakapan; baris "fewshot": true ikut dikirim sebagai contoh gaya jawaban
backend/             FastAPI
  app/main.py          API server
  app/config.py        baca backend/.env
  app/db.py            koneksi Postgres/Supabase
  app/models/          tabel database (SQLAlchemy)
  app/routers/         endpoint: auth, me (profil & status), chat (AI Buddy), quests, workouts, exercises
  app/schemas/         format request/response API
  app/security.py      hash password (argon2) + token login (JWT)
  app/data/            data gym: dibaca dari database, cadangan offline di seed_data.py
  app/services/        logika gym, leveling & XP, quest, catat latihan, profil, prompt, pencarian fakta, Ollama
  app/clock.py         sumber "waktu sekarang" untuk logika game (bisa diatur di tes)
  migrations/          migrasi database (Alembic)
  scripts/init_db.py   jalankan migrasi + isi data awal
  tests/               tes otomatis (pytest)
  chatbot.py           chatbot di terminal
frontend/            Next.js 16 (App Router) + TypeScript + Tailwind + shadcn/ui
  src/app/             halaman: login, register, awakening (onboarding)
  src/app/(app)/       halaman utama + menu: / (Status), quest, latihan, jadwal
  src/components/      komponen UI; system/ = gaya jendela "Sistem" (panel, stat, rank, notifikasi XP)
  src/components/buddy/ AI Buddy: tombol & jendela chat, saran per halaman, avatar
  src/lib/             klien API, hook data (TanStack Query), tipe data, stream chat (chat.ts)
  src/proxy.ts         arahkan ke /login kalau belum login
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
ollama pull qwen2.5:7b
ollama pull qwen3-embedding:0.6b
backend\.venv\Scripts\python ai\finetune.py
```
- `qwen2.5:7b` (4,7 GB) — model dasar AI Buddy, butuh GPU dengan VRAM ±6–8 GB supaya cepat.
  `finetune.py` membuat model `gymbot` dari `ai/Modelfile` lalu mengetes beberapa pertanyaan
  memakai prompt yang sama dengan aplikasi. Laptop tanpa GPU sebesar itu: pakai `llama3.2` (2 GB,
  jawabannya kurang akurat) — ganti baris `FROM` di `ai/Modelfile` lalu jalankan `finetune.py` lagi.
- `qwen3-embedding:0.6b` (639 MB) — untuk mencari fakta yang nyambung dengan pertanyaan walau
  kata-katanya beda ("turunin berat badan" → program cutting). Tanpa model ini Buddy tetap jalan,
  hanya pencariannya pakai kata kunci.

Ubah kepribadian Buddy cukup di blok `SYSTEM` pada `ai/Modelfile`, lalu jalankan `finetune.py` lagi.

### 5. Install frontend (butuh [Node.js](https://nodejs.org) 20+)
Dari folder `frontend`:
```powershell
npm install
```
Frontend memanggil backend lewat `/api/*` (diteruskan ke `http://127.0.0.1:8000`), jadi cookie login
langsung jalan tanpa setting CORS. Kalau backend di alamat lain, salin `frontend/.env.example` menjadi
`frontend/.env.local` lalu ubah `BACKEND_URL`.

## Menjalankan

Dari folder `backend` (venv aktif):

```powershell
uvicorn app.main:app --reload
```

Lalu di terminal kedua, dari folder `frontend`:

```powershell
npm run dev
```

> Port 8000/3000 dipakai program lain (`WinError 10013`, atau proyek lain yang terbuka)? Jalankan backend
> dengan `uvicorn app.main:app --reload --port 8001`, isi `frontend/.env.local` dengan
> `BACKEND_URL=http://127.0.0.1:8001`, lalu frontend dengan `npm run dev -- -p 3001` dan buka http://localhost:3001.

Buka http://localhost:3000 → **Daftar** → kalibrasi awal (**Awakening**): data tubuh, pilih program,
lihat target kalori/protein, lalu tes push-up maksimal & plank (ada stopwatch; boleh dilewati) →
Rank E, Level 1, dan stat awal → masuk aplikasi. Menu:
- **Status** — Status Window (level, XP, rank, atribut, streak), quest hari ini, log XP
- **Quest** — Quest Board: daily, penalti, Ujian Rank; lapor tugas pemulihan di rest day
- **Latihan** — mulai sesi sesuai jadwal, catat set (rep × beban atau durasi), riwayat sesi
- **Jadwal** — program mingguan Senin–Minggu; jumlah set mengikuti batas rank

Setiap XP yang didapat muncul sebagai notifikasi; naik level/rank tampil layar penuh.

**AI Buddy** ada di setiap halaman (tombol bulat di kanan bawah): chat streaming dengan Buddy,
saran pertanyaan sesuai halaman yang dibuka, riwayat obrolan, dan tombol "Tanya Buddy" di beberapa
tempat (mis. cara melakukan gerakan yang sedang dipilih di menu Latihan). Buddy tahu profil, level,
jadwal hari ini, dan halaman yang sedang kamu buka. Butuh Ollama menyala.

Buka http://localhost:8000/docs. Field `sumber_data` di `GET /` menunjukkan data dibaca dari `database` atau `seed`.

Coba alur user di halaman `/docs` (cookie login tersimpan otomatis di browser):
1. `POST /auth/register` — buat akun (otomatis login, Level 1 Rank E)
2. `PUT /me/profile` — onboarding: data tubuh + pilih program
   lalu `POST /me/awakening` — tes awal `{"pushup_maks": 20, "plank_detik": 60}` → stat awal (sekali saja)
3. `GET /me/status` — Status Window: level, XP, rank, stat, streak
4. `GET /me/profile` — profil + TDEE dan target kalori/protein harian;
   `GET /me/jadwal` — jadwal minggu ini (gerakan per hari, set sesuai rank, aktivitas & status quest)
5. `GET /quests/today` — Daily Quest hari ini (dibuat AI saat pertama dibuka, ±2 detik)
6. `GET /exercises` — daftar gerakan beserta `id`-nya
7. `POST /workouts` — mulai sesi latihan → `POST /workouts/{id}/sets` tiap set → `POST /workouts/{id}/selesai`
8. `GET /quests` — Quest Board (daily, penalti, Ujian Rank); `GET /me/xp` — riwayat XP
9. `POST /chat/stream` — ngobrol dengan AI Buddy (lihat di bawah)
10. `GET /chat/conversations` — daftar percakapan; `GET`/`DELETE /chat/conversations/{id}` — isi / hapus

### Chat AI Buddy
`POST /chat/stream` dengan body `{"pesan": "...", "conversation_id": null, "halaman": "latihan"}`
(isi `conversation_id` untuk melanjutkan percakapan; `halaman` opsional: `status`, `quest`, `latihan`,
`jadwal`, atau `awakening` — supaya jawaban nyambung dengan halaman yang dibuka; dari halaman `jadwal`
Buddy juga diberi jadwal seminggu). Jawaban dikirim bertahap sebagai Server-Sent Events:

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

Pertanyaan soal form gerakan ("gimana form bench press?", "cara push-up yang bener") dijawab dari
kolom `exercises.teknik`: posisi, gerakan, napas, dan kesalahan umum tiap gerakan. Teks ini bisa diedit
di Table Editor Supabase; `init_db` hanya mengisi baris yang masih kosong, jadi editanmu tidak ditimpa.

### Daily Quest
AI memilih 2–4 gerakan dari split latihan hari ini dalam format JSON yang dikunci schema. Backend
lalu memvalidasi: gerakan harus dari database, jumlah set dibatasi sesuai rank (E maks 3 set),
format rep dicek, dan XP hadiah ditentukan backend (bukan AI). Kalau Ollama mati atau jawabannya
tidak valid, quest dibuat dari template program. Rest day → Recovery Quest (stretching, jalan, tidur).
Satu quest per user per hari (menurut zona waktu user).

### Leveling
Setiap aksi yang memberi XP (catat set, selesai sesi, lapor quest) mengembalikan `hadiah`:
`xp_didapat`, `rincian`, `level_up`, `rank_up`, `stat_naik`, `quest_selesai`, `streak_hari` —
dipakai frontend untuk pop-up "System".

| Aktivitas | XP | Stat |
|---|---|---|
| Catat 1 set | +5 (maks 30 set/hari) | |
| Selesai sesi (min. 3 set, sekali/hari) | +20 | STR +1 kalau ≥ 3 set beban; END +1 kalau kardio ≥ 10 menit / ≥ 20 set |
| Rekor pribadi (PR) per gerakan | +25 (maks 3/sesi) | STR +1 |
| Daily Quest selesai | +100, bonus streak +5 per hari (maks +50) | DISC +1 (recovery: + VIT +1) |
| Quest Penalti selesai | +30, streak pulih | DISC +1 |
| Lulus Ujian Rank | +300 | semua stat +2 |

- **Quest latihan selesai otomatis** begitu set yang memenuhi syarat tercatat (mis. target `8-10` →
  set dengan rep ≥ 8; `60 detik` → durasi ≥ 60 detik). Recovery Quest dilaporkan lewat `POST /quests/{id}/lapor`.
- **Streak** bertambah tiap hari ada Daily Quest yang selesai. Kalau kemarin bolong, streak putus dan
  muncul **Quest Penalti** (Push Up + Plank) — selesaikan hari itu juga untuk memulihkan streak.
- **Gerbang rank**: Rank E maksimal Level 10, D maksimal 20, dst. XP tetap terkumpul, tapi level baru
  naik setelah lulus **Ujian Rank** (`POST /quests/ujian-rank`): dalam satu hari, selesaikan sejumlah set
  dari beberapa gerakan berbeda (Rank D: 15 set, 4 gerakan), waktunya 3 hari. Rank lebih tinggi = quest lebih berat.
- Semua XP tercatat di tabel `xp_events` (buku besar); `player_stats.total_xp` selalu sama dengan jumlahnya.
- Tidak perlu scheduler: quest kadaluarsa, streak putus, dan sesi yang lupa ditutup (> 6 jam) diproses
  saat user membuka aplikasi, sesuai zona waktunya masing-masing.
- Angka-angka di atas ada di `app/services/leveling.py`.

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
- [x] Fase 3 — Leveling engine (catat latihan, progres quest, XP, level, rank, streak)
- [x] Fase 4 — Frontend dasar (tema "Sistem", login/register, onboarding Awakening, dashboard sementara)
- [x] Fase 5 — Status Window lengkap, Quest Board, Workout Logger, jadwal
- [ ] Fase 6 — Chat UI ✓ (AI Buddy di setiap halaman), nutrisi, grafik progres
- [ ] Fase 7 — Polish & deploy
