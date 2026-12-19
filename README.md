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
  app/routers/         endpoint: auth, me (profil & status), chat (AI Buddy), quests, workouts, exercises, admin
  app/schemas/         format request/response API
  app/security.py      hash password (argon2) + token login (JWT)
  app/data/            data gym: dibaca dari database, cadangan offline di seed_data.py
  app/services/        logika gym, leveling & XP, quest, catat latihan, profil, prompt, pencarian fakta, Ollama
  app/clock.py         sumber "waktu sekarang" untuk logika game (bisa diatur di tes)
  migrations/          migrasi database (Alembic)
  scripts/init_db.py   jalankan migrasi + isi data awal
  scripts/buat_admin.py buat akun admin / jadikan akun lama sebagai admin
  tests/               tes otomatis (pytest)
  chatbot.py           chatbot di terminal
frontend/            Next.js 16 (App Router) + TypeScript + Tailwind + shadcn/ui
  src/app/             halaman: login, register, awakening (onboarding)
  src/app/(app)/       halaman utama + menu: / (Status), quest, latihan, gerakan (katalog), jadwal, toko
  src/app/admin/       halaman admin: ringkasan, data pengguna, tambah pengguna
  src/components/      komponen UI (tema bergaya Carbon: abu-abu netral, satu aksen biru, font IBM Plex);
                       system/ = panel, stat, rank, notifikasi XP
  src/components/buddy/ AI Buddy: tombol & jendela chat, saran per halaman, avatar
  src/components/gerakan/ peraga gerakan beranimasi, dialog "Lihat cara", ilustrasi alat & peta otot
  src/components/kamera/  layar koreksi form pakai kamera (MediaPipe, dimuat saat dibuka)
  src/lib/             klien API, hook data (TanStack Query), tipe data, stream chat (chat.ts)
  src/lib/pose/        aturan koreksi form: sudut sendi, hitung rep, pesan koreksi (tanpa DOM)
  src/lib/peraga/      peraga gerakan: mesin manekin 2D (IK, animasi pose kunci) + data pose 52 gerakan;
                       tubuh.ts = bentuk badan dan tiap otot
  src/lib/peraga3d/    peraga 3D (three.js): badan berotot dari kode, alat, kamera; memakai pose peraga 2D
  src/lib/suara.ts     suara AI (dibuka lewat ketukan supaya jalan di iPhone)
  src/lib/toko.ts      data contoh produk & gym partner
  scripts/siapkan-mediapipe.mjs  salin WebAssembly + unduh model pose (otomatis sebelum dev/build)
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
`npm run dev` / `npm run build` otomatis menjalankan `scripts/siapkan-mediapipe.mjs`: menyalin file
WebAssembly MediaPipe ke `public/mediapipe/` dan (sekali saja) mengunduh model pose
`pose_landmarker_lite.task` (±5,8 MB) dari Google. Folder itu tidak di-commit. Kalau unduhan gagal,
aplikasi tetap jalan — hanya fitur kamera yang menampilkan pesan error.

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

**Pintasan dari folder utama** (`package.json` di root, memakai port 8001/3001 seperti di atas — tetap
butuh `frontend/.env.local` berisi `BACKEND_URL=http://127.0.0.1:8001`):

```powershell
npm run backend   # backend di port 8001 (pakai backend\.venv, tidak perlu activate)
npm run dev       # frontend di http://localhost:3001 (terminal kedua)
```

`npm run build`, `npm run start`, dan `npm run lint` juga bisa dari folder utama.
Muncul `npm error Missing script: "dev"`? Berarti terminal ada di folder lain — `cd` ke folder utama proyek dulu.

Buka http://localhost:3000 → **Daftar** → kalibrasi awal (**Awakening**): data tubuh, pilih program
(Sistem menandai program yang cocok dengan tinggi & berat — mis. tinggi 180 cm berat 60 kg yang memilih
Cutting diberi peringatan dan disarankan Bulking), lihat target kalori/protein, lalu tes push-up
maksimal & plank **pakai kamera** (rep dan detik dihitung otomatis; plank dicatat tahanan terlama tanpa
putus; tanpa kamera tes bisa dilewati) → Rank E, Level 1, dan stat awal → masuk aplikasi. Menu:
- **Status** — Status Window (level, XP, rank, atribut, streak), quest hari ini, log XP
- **Quest** — Quest Board: daily, penalti, Ujian Rank; lapor tugas pemulihan di rest day. Tiap tugas latihan
  punya gambar kecil + tombol **Lihat cara** (peraga animasi + ringkasan teknik)
- **Latihan** — mulai sesi sesuai jadwal, catat set (rep × beban atau durasi), riwayat sesi
- **Gerakan** — katalog 52 gerakan: **peraga beranimasi** tiap gerakan (manekin 2D berotot buatan sendiri, otot
  utama biru terang dan otot bantu biru muda, bisa dijeda / diputar 0,5×, gambar diam tiap fase), peta otot + perkiraan persen tiap
  otot, teknik, kesalahan umum, dan tombol cek form pakai kamera. `/gerakan?g=<id>` langsung membuka detail.
  Semua gerakan punya tampilan **3D** (tombol 2D/3D) yang bisa diputar; three.js baru
  diunduh saat tombolnya ditekan. Pengaturan tiap gerakan ada di `frontend/src/lib/peraga3d/gerakan.ts`
- **Jadwal** — program mingguan Senin–Minggu; jumlah set mengikuti batas rank
- **Toko** — suplemen & gym partner. **Masih contoh**: merek, harga, dan promo fiktif, keranjang disimpan di
  browser, belum ada pembayaran. Ganti isinya di `frontend/src/lib/toko.ts`
- **Profil** (klik avatar di kanan atas) — fokus latihan & target harian, IMT dan berat normal untuk
  tinggimu, catat berat, ubah data tubuh, dan **ganti fokus latihan**. Sebelum ganti, Sistem menunjukkan
  perkembangan program sekarang (berat sejak mulai, latihan per minggu, daily quest): kalau baru <14 hari
  atau berat sedang bergerak sesuai arah program, disarankan lanjut dulu

**Kecocokan program** memakai IMT (kategori Kemenkes): <17 kurus berat, <18,5 kurus, 18,5–25 normal,
25–27 gemuk, >27 obesitas. IMT <20 dianggap "ramping" — program defisit (Cutting, Diet Ekstrem,
Body Contest) tidak disarankan; IMT tinggi sebaliknya. Perkembangan dinilai dari timbangan pertama
sejak program dimulai (`user_profiles.program_mulai`): berubah ≥0,5 kg searah program = berkembang.

**Cek form pakai kamera** (18 gerakan: Squat, Goblet Squat, Lunges, Push Up, Plank, Side Plank,
Deadlift, Romanian Deadlift, Hip Thrust, Bench Press, Dumbbell Bench Press, Barbell/Hammer Curl,
Overhead/Dumbbell Shoulder Press, Lateral Raise, Front Raise, Overhead Tricep Extension) — dari katalog
atau form catat set di Latihan. Deadlift menjaga punggung bawah: punggung membulat (perkiraan dari
telinga–bahu–pinggul), pinggul naik duluan, bar menjauh dari kaki, dan melenting di atas. Bench press
mengecek kedalaman, titik sentuh bar (dada bawah), bokong tetap di bench, dan kaki menapak; lengkung
punggung bawah (arch) tidak terlihat kamera, jadi diajarkan lewat peraga dan teks teknik.
Video kamera tampil duluan; file deteksi pose (±21 MB) diunduh di belakang dengan progres, disimpan
di memori selama tab terbuka, dan di-cache browser 7 hari. iPhone/iPad memakai mode CPU (mode GPU
MediaPipe sering macet di Safari iOS).
MediaPipe Pose mendeteksi 33 titik tubuh langsung di browser (video tidak dikirim ke server), lalu
aturan di `src/lib/pose/aturan.ts` menghitung rep dari sudut sendi dan memberi koreksi (mis. "Turun
lebih dalam", "Dada lebih tegak", "Pinggul turun"), bisa dibacakan suara. Gerakan tahan (plank)
dan push-up hanya dihitung kalau badan terangkat dari lantai — ditopang siku/telapak tangan dan lutut
lurus; rebahan di lantai atau bertumpu di lutut tidak dihitung. Hasilnya bisa langsung dipakai mengisi
form catat set. Untuk plank/push-up taruh kamera rendah, dekat lantai.
Kamera butuh `localhost` atau HTTPS. Ini panduan, bukan pengganti pelatih — deteksi bisa meleset
kalau cahaya redup atau badan tertutup alat.

**Suara**: koreksi kamera dan jawaban Buddy (ikon speaker di jendela chat) dibacakan suara bawaan HP. Tidak
terdengar? Matikan mode senyap, naikkan volume media, buka lewat Safari/Chrome (bukan dari dalam
WhatsApp/Instagram), lalu tekan **Tes suara** di layar kamera.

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
   `GET /me/jadwal` — jadwal minggu ini (gerakan per hari, set sesuai rank, aktivitas & status quest);
   `POST /me/saran-program` — IMT + kecocokan tiap program (body kosong = pakai data profil, atau
   `{"tinggi_cm": 180, "berat_kg": 60}` saat onboarding); `GET /me/progres-program` — perkembangan
   program sekarang; `PUT /me/program` `{"program": "bulking"}` — ganti fokus (perkembangan mulai dari 0);
   `POST /me/berat` `{"berat_kg": 61.2}` — catat timbangan hari ini
5. `GET /quests/today` — Daily Quest hari ini (dibuat AI saat pertama dibuka, ±2 detik)
6. `GET /exercises` — katalog gerakan: `id`, teknik, `alat`, `otot` (perkiraan persen, total 100), dan
   `utama` (true = gerakan program default; false = variasi yang tidak masuk jadwal/quest)
7. `POST /workouts` — mulai sesi latihan → `POST /workouts/{id}/sets` tiap set → `POST /workouts/{id}/selesai`
8. `GET /quests` — Quest Board (daily, penalti, Ujian Rank); `GET /me/xp` — riwayat XP
9. `POST /chat/stream` — ngobrol dengan AI Buddy (lihat di bawah)
10. `GET /chat/conversations` — daftar percakapan; `GET`/`DELETE /chat/conversations/{id}` — isi / hapus

### Chat AI Buddy
`POST /chat/stream` dengan body `{"pesan": "...", "conversation_id": null, "halaman": "latihan"}`
(isi `conversation_id` untuk melanjutkan percakapan; `halaman` opsional: `status`, `quest`, `latihan`,
`jadwal`, `gerakan`, `profil`, atau `awakening` — supaya jawaban nyambung dengan halaman yang dibuka; dari halaman `jadwal`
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
kolom `exercises.teknik`: posisi, gerakan, napas, dan kesalahan umum tiap gerakan — plus perkiraan
persen otot yang bekerja (kolom `exercises.otot`). Teks/angka ini bisa diedit di Table Editor Supabase;
`init_db` hanya mengisi kolom yang masih kosong, jadi editanmu tidak ditimpa.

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

## Akun admin

Admin bisa melihat data pengguna (profil, level, aktivitas) dan membuat akun pengguna baru di `/admin` (ikon
perisai di kanan atas). Isi chat Buddy dan password tidak ditampilkan. Buat adminnya dari folder `backend`:

```powershell
python -m scripts.init_db      # sekali, menambah kolom is_admin
python -m scripts.buat_admin   # email & password ditanyakan di terminal
```

Email yang sudah terdaftar langsung dijadikan admin tanpa mengubah password. Cabut dengan
`python -m scripts.buat_admin --cabut`. Database yang dipakai mengikuti `DATABASE_URL` di `backend/.env`.
Jalankan `init_db` **sebelum** deploy kode ini, karena login membaca kolom tersebut.

## Masuk dengan Google

Opsional: selama `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET` kosong, tombolnya tidak muncul.

1. Buka [Google Cloud Console](https://console.cloud.google.com/) → buat project → **Google Auth Platform**.
2. Isi **Branding** (nama aplikasi, email) dan **Audience** = *External*. Di **Data Access** cukup `openid`,
   `email`, `profile`. Selama statusnya *Testing* hanya email di daftar *Test users* yang bisa masuk;
   tekan **Publish app** supaya semua orang bisa.
3. **Clients → Create client → Web application**, lalu isi **Authorized redirect URIs**, harus persis sama:
   - `https://DOMAIN-KAMU/api/auth/google/callback`
   - `http://localhost:3000/api/auth/google/callback` (kalau mau mencoba di komputer sendiri)
4. Simpan Client ID dan Client secret di Environment Variables Vercel (atau `backend/.env`), isi juga
   `PUBLIC_URL`, lalu redeploy. Client secret jangan dikirim lewat chat atau di-commit.

Di **Branding**, isi *Application home page* = `https://DOMAIN-KAMU/beranda` dan *Privacy policy link* =
`https://DOMAIN-KAMU/privasi`. Logo ada di `branding/logo-120.png`; supaya logo dan nama aplikasi tampil di layar izin,
Google meminta verifikasi merek (termasuk bukti kepemilikan domain lewat Search Console).

Aturannya:
- Email Google yang belum terdaftar → akun baru (tanpa password), lanjut ke Awakening.
- Email Gmail/Workspace yang **sudah** terdaftar dengan password → masuk ke akun itu, tapi password lamanya
  dihapus dan perangkat lain keluar. Pendaftaran di sini tidak memverifikasi email, jadi bisa saja orang lain yang
  mendaftarkannya duluan. Password baru bisa dibuat di **Profil → Keamanan Akun**.
- Supaya password tetap dipakai: masuk dengan password dulu, lalu **Profil → Keamanan Akun → Sambungkan**.
  Cara ini wajib untuk akun admin dan email di luar Gmail/Workspace.
- Google menolak login dari browser di dalam aplikasi lain (WhatsApp, Instagram) — buka lewat Safari/Chrome.

## Langganan berbayar

Tiga paket (harga & isi di `backend/app/services/langganan.py`):

| | Gratis | Premium Rp39.000/bln · Rp299.000/thn | Pro Coach Rp79.000/bln · Rp599.000/thn |
|---|---|---|---|
| Chat Buddy | 15 pesan/hari | 150 pesan/hari | 300 pesan/hari |
| Cek form kamera | Squat, Push Up, Plank | semua gerakan | semua gerakan |
| Jadwal makan & minum (`/makan`) | hari ini saja | 7 hari + daftar belanja | 7 hari + daftar belanja |
| AI Coach suara saat cek kamera | – | – | ✓ (menyemangati, aba-aba target, rangkuman set) |

**Selama `MIDTRANS_SERVER_KEY` kosong, semua user diperlakukan seperti Pro** — jadi deploy tanpa Midtrans tidak
mengurangi akses siapa pun. Langganan tidak diperpanjang otomatis; membeli paket yang sama menambah masa aktif.

Mengaktifkan pembayaran:

1. Daftar di [Midtrans](https://midtrans.com) (perlu data usaha), mulai dari **Sandbox**.
2. Dashboard Midtrans → **Settings → Configuration → Payment Notification URL**:
   `https://DOMAINMU/api/langganan/midtrans`.
3. Isi env var `MIDTRANS_SERVER_KEY` (dan `MIDTRANS_PRODUKSI=true` saat sudah live), jalankan migrasi
   (`python -m scripts.init_db`), lalu deploy ulang.

Mencoba di komputer sendiri tanpa Midtrans: isi `PEMBAYARAN_UJI=true` di `backend/.env` — tombol **Bayar (uji)**
muncul di `/premium`. Pengaturan ini diabaikan di Vercel.

## Halaman publik

`/beranda` (pengunjung tanpa login yang membuka `/` diarahkan ke sini) dan `/privasi`. Isi Kebijakan Privasi harus selalu
sesuai dengan yang dilakukan aplikasi: kalau menambah data atau layanan baru, perbarui
`frontend/src/app/(publik)/privasi/page.tsx` beserta tanggalnya.

## Keamanan

| Ancaman | Penangkal |
|---|---|
| Menebak password | 8 percobaan / 15 menit per akun + IP, 60 / jam per akun, 60 / 15 menit per IP; password pasaran ditolak |
| Daftar massal, boros AI | 20 pendaftaran / jam per IP; Buddy 12 pesan / menit, dan per hari 15 (Gratis) / 150 (Premium) / 300 (Pro) |
| Notifikasi bayar palsu | webhook Midtrans hanya diterima kalau tanda tangan SHA-512 dan jumlahnya cocok |
| HP hilang, sesi dicuri | **Keluar semua** dan ganti password membatalkan semua sesi; sesi admin hanya 12 jam |
| Situs lain mengirim perintah (CSRF) | perubahan data hanya diterima dari domain sendiri (`app/middleware.py`) |
| Skrip titipan, bingkai palsu | Content Security Policy dan header lain di `frontend/next.config.ts` |
| Database dibuka langsung | RLS aktif tanpa policy di semua tabel Supabase |

Angka pembatas ada di `backend/app/services/pembatas.py`; hitungannya di tabel `batas_percobaan` (email & IP hanya
disimpan sebagai HMAC). Di production `/docs` dimatikan dan pesan galat AI tidak menampilkan alamat server.
Belum ada: verifikasi email dan lupa password lewat email (butuh layanan pengirim email), serta login dua langkah.

## Deploy ke Vercel (beta)

> Ada migrasi baru? Jalankan `python -m scripts.init_db` ke database production **sebelum** deploy kodenya.

`vercel.json` di folder utama mendefinisikan dua service dalam satu project: `frontend` (Next.js) melayani
semua halaman, `backend` (FastAPI) melayani `/api/*` (awalan `/api` dibuang sebelum sampai ke FastAPI).
Keduanya satu domain, jadi cookie login langsung jalan tanpa CORS. Database tetap Supabase.

Model **gymbot tetap jalan di laptop** (Ollama) — Vercel tidak punya GPU. Backend di Vercel memanggilnya
lewat tunnel, dijaga kunci oleh `ai/gerbang_ollama.py`. Selama beta, laptop harus menyala dan tiga hal
ini berjalan: Ollama, gerbang, dan tunnel.

### 1. Buat project di Vercel

Push repo ke GitHub → di Vercel pilih **Add New → Project** → import repo ini. Konfigurasi service dibaca
otomatis dari `vercel.json`.

### 2. Isi Environment Variables (Project → Settings → Environment Variables)

| Nama | Isi |
|---|---|
| `DATABASE_URL` | URI Supabase, sebaiknya **Transaction pooler** (port 6543) |
| `JWT_SECRET` | kunci acak ≥ 32 karakter (boleh sama dengan `backend/.env`) |
| `COOKIE_SECURE` | `true` (di Vercel selalu dianggap `true`) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | opsional, untuk login Google (lihat [Masuk dengan Google](#masuk-dengan-google)) |
| `PUBLIC_URL` | alamat yang dibuka user, mis. `https://gymku.vercel.app` (tanpa `/` di akhir) |
| `NEXT_PUBLIC_EMAIL_KONTAK` | email kontak yang tampil untuk umum di Kebijakan Privasi |
| `OLLAMA_URL` | alamat tunnel, mis. `https://xxxx.trycloudflare.com` |
| `OLLAMA_API_KEY` | kunci acak — **sama persis** dengan yang dipakai gerbang di laptop |
| `OLLAMA_MODEL` | `gymbot` |
| `OLLAMA_EMBED_MODEL` | `qwen3-embedding:0.6b` (kosongkan untuk pencarian kata kunci saja) |
| `MIDTRANS_SERVER_KEY` | opsional, untuk langganan berbayar (lihat [Langganan berbayar](#langganan-berbayar)) |
| `MIDTRANS_PRODUKSI` | `false` untuk sandbox, `true` untuk transaksi sungguhan |

Buat kunci acak dengan `python -c "import secrets; print(secrets.token_urlsafe(32))"`. Setelah env var
diubah, deploy ulang (Deployments → ⋯ → Redeploy) supaya nilainya terpakai.

### Domain sendiri & Cloudflare

Tidak perlu server sendiri. Alamat `*.vercel.app` milik Vercel, jadi tidak bisa dipasang di Cloudflare; yang bisa
adalah domain milikmu (beli di Vercel, Cloudflare, atau registrar lain):

1. Vercel → Project → **Settings → Domains** → tambahkan domainnya, catat DNS record yang diminta.
2. Cloudflare → tambahkan domain, arahkan nameserver ke Cloudflare, lalu buat DNS record tadi.
3. Pakai mode **DNS only** (awan abu-abu). HTTPS dan perlindungan DDoS sudah ditangani Vercel. Kalau proxy
   (awan oranye) dinyalakan, semua pengunjung terlihat memakai IP Cloudflare sehingga pembatas per IP ikut meleset.
4. Ubah `PUBLIC_URL` di Vercel, tambahkan redirect URI domain baru di Google, lalu redeploy.

Domain yang sama bisa dipakai untuk *named tunnel* Ollama, jadi `OLLAMA_URL` tidak berganti-ganti lagi.

### 3. Buka gymbot di laptop

Pasang [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/)
sekali saja (`winget install --id Cloudflare.cloudflared`). Lalu, dengan Ollama sudah jalan:

```powershell
# Terminal 1 — gerbang berkunci di 127.0.0.1:11435
$env:OLLAMA_API_KEY = "<kunci yang sama dengan di Vercel>"
npm run gerbang-ai
```

```powershell
# Terminal 2 — tunnel publik ke gerbang (BUKAN langsung ke Ollama 11434)
cloudflared tunnel --protocol http2 --url http://127.0.0.1:11435
```

cloudflared menampilkan alamat `https://....trycloudflare.com` — isi ke `OLLAMA_URL` di Vercel lalu
redeploy. Alamat quick tunnel **berganti tiap cloudflared dijalankan ulang**; untuk alamat tetap, buat
*named tunnel* di akun Cloudflare (butuh domain sendiri).

Kalau laptop mati, aplikasi tetap bisa dipakai — hanya AI Buddy (dan quest susunan AI) yang menampilkan
pesan bahwa AI tidak bisa dihubungi.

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
