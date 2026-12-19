// Bentuk data dari backend (lihat backend/app/schemas).

export type User = {
  id: string;
  email: string;
  nama: string;
  created_at: string;
  sudah_onboarding: boolean;
  sudah_awakening: boolean;
  is_admin: boolean;
  punya_password: boolean; // false = hanya bisa masuk lewat Google
  google_tersambung: boolean;
};

// --- Admin (lihat backend/app/schemas/admin.py)

export type UserAdmin = {
  id: string;
  nama: string;
  email: string;
  is_admin: boolean;
  created_at: string;
  program: string | null;
  jenis_kelamin: "pria" | "wanita" | null;
  usia: number | null;
  tinggi_cm: number | null;
  berat_kg: number | null;
  level: number;
  rank: string;
  total_xp: number;
  streak_hari: number;
  terakhir_aktif: string | null;
  jumlah_sesi: number;
};

export type DaftarUserAdmin = { total: number; halaman: number; per_halaman: number; users: UserAdmin[] };

export type RingkasanAdmin = {
  total_user: number;
  user_baru_7_hari: number;
  aktif_7_hari: number;
  sudah_awakening: number;
  total_sesi: number;
  per_program: Record<string, number>;
};

export type Aktivitas = "sedentari" | "ringan" | "sedang" | "aktif" | "sangat_aktif";

export type ProfileIn = {
  jenis_kelamin: "pria" | "wanita";
  tanggal_lahir: string; // YYYY-MM-DD
  tinggi_cm: number;
  berat_kg: number;
  aktivitas: Aktivitas;
  program: string;
  zona_waktu: string;
};

/** Ubah profil tanpa mencatat timbangan baru: `berat_kg` boleh dikosongkan (wajib saat onboarding). */
export type ProfileUbah = Omit<ProfileIn, "berat_kg"> & { berat_kg?: number };

// --- Fokus latihan: IMT, kecocokan program, progres (services/fokus.py) ---

export type KategoriImt = "kurus_berat" | "kurus" | "ramping" | "normal" | "gemuk" | "obesitas";
export type Imt = {
  nilai: number;
  kategori: KategoriImt;
  label: string;
  berat_normal_min: number;
  berat_normal_max: number;
};
export type TingkatCocok = "disarankan" | "cocok" | "perhatian" | "tidak_disarankan";
/** Cocok tidaknya program dengan IMT; `saran` = program pengganti kalau kurang cocok. */
export type Kecocokan = { program: string; tingkat: TingkatCocok; pesan: string; saran: string[] };
export type SaranProgram = { tinggi_cm: number; berat_kg: number; imt: Imt; program: Kecocokan[] };

export type StatusProgres = "terlalu_dini" | "perlu_timbang" | "berkembang" | "stagnan" | "berlawanan";
export type ProgresProgram = {
  program: string;
  arah: "turun" | "naik" | "jaga";
  mulai: string; // YYYY-MM-DD
  hari_berjalan: number;
  berat_awal: number | null;
  berat_kini: number | null;
  selisih_kg: number | null;
  laju_kg_per_minggu: number | null;
  timbang_sejak_mulai: number;
  hari_latihan: number;
  target_latihan_per_minggu: number;
  latihan_per_minggu: number;
  quest_selesai: number;
  quest_total: number;
  status: StatusProgres;
  judul: string;
  pesan: string;
  riwayat_berat: { tanggal: string; berat_kg: number }[];
};

export type Profile = ProfileIn & {
  usia: number;
  program_mulai: string; // YYYY-MM-DD
  tdee_estimasi: number;
  target_kalori_harian: number;
  target_protein_harian_g: number;
  imt: Imt;
  kecocokan: Kecocokan;
};

export type Program = { deskripsi: string; alias: string[] };
export type DaftarProgram = Record<string, Program>;

export type Stats = { str: number; end: number; vit: number; disc: number };

export type Status = {
  nama: string;
  level: number;
  rank: string;
  total_xp: number;
  xp_di_level_ini: number;
  xp_untuk_naik_level: number;
  progres_level_persen: number;
  rank_berikutnya: string | null;
  level_minimal_ujian_rank: number | null;
  siap_ujian_rank: boolean;
  level_terkunci: boolean;
  stats: Stats;
  streak_hari: number;
  streak_terpanjang: number;
  terakhir_aktif: string | null;
};

export type AwakeningIn = { pushup_maks: number | null; plank_detik: number | null };
export type AwakeningOut = { stat_awal: Stats; status: Status };

// --- Leveling: hadiah dari setiap aksi (schemas/hadiah.py) ---

export type XpItem = { sumber: string; jumlah: number; keterangan: string | null };

export type Hadiah = {
  xp_didapat: number;
  rincian: XpItem[];
  level: number;
  level_up: boolean;
  rank: string;
  rank_up: boolean;
  stat_naik: Partial<Stats>;
  quest_selesai: { id: number; tipe: string; judul: string; xp_reward: number }[];
  streak_hari: number;
  siap_ujian_rank: boolean;
};

export type XpEvent = XpItem & { created_at: string };

// --- Quest (schemas/quest.py) ---

export type Tugas = {
  nama: string;
  exercise_id: number | null;
  target_set: number | null;
  target_rep: string | null;
  target: number | null;
  satuan: string | null;
};

export type Progres = { nilai: number; target: number; tuntas: boolean };

export type Quest = {
  id: number;
  tipe: "daily" | "penalti" | "ujian_rank" | string;
  jenis: "latihan" | "recovery" | "ujian" | string;
  split: string | null;
  judul: string;
  deskripsi: string | null;
  tugas: Tugas[];
  progres: Progres[];
  persen: number;
  xp_reward: number;
  status: "aktif" | "selesai" | "gagal" | "kadaluarsa" | string;
  dibuat_ai: boolean;
  tanggal: string;
  berakhir_at: string | null;
  selesai_at: string | null;
};

// --- Workout (schemas/workout.py) ---

/** Perkiraan kontribusi satu otot pada sebuah gerakan (total satu gerakan = 100). */
export type OtotGerakan = { otot: string; persen: number };

export type Gerakan = {
  id: number;
  nama: string;
  kategori: string;
  set: number;
  rep: string;
  teknik: string | null;
  alat: string | null;
  otot: OtotGerakan[];
  /** true = bagian program default (masuk jadwal & daily quest); false = variasi tambahan. */
  utama: boolean;
};

export type SetLatihan = {
  id: number;
  exercise_id: number;
  nama: string;
  kategori: string;
  set_ke: number;
  rep: number | null;
  beban_kg: number | null;
  durasi_detik: number | null;
  created_at: string;
};

export type Sesi = {
  id: number;
  mulai: string;
  selesai: string | null;
  split_hari: string | null;
  catatan: string | null;
  sets: SetLatihan[];
};

export type SesiRingkas = {
  id: number;
  mulai: string;
  selesai: string | null;
  split_hari: string | null;
  catatan: string | null;
  jumlah_set: number;
  volume_kg: number;
};

export type SetIn = {
  exercise_id: number;
  rep: number | null;
  beban_kg: number | null;
  durasi_detik: number | null;
};

// --- Jadwal mingguan (GET /me/jadwal) ---

export type HariJadwal = {
  indeks: number;
  hari: string;
  tanggal: string;
  split: string | null;
  gerakan: { id: number; nama: string; set: number; rep: string }[];
  hari_ini: boolean;
  jumlah_set: number;
  status_quest: string | null;
};

export type Jadwal = {
  program: string;
  deskripsi_program: string;
  rank: string;
  maks_set: number;
  minggu_mulai: string;
  hari: HariJadwal[];
};

// --- Langganan (GET /langganan/paket, /langganan/saya) ---

export type KodePaket = "gratis" | "premium" | "pro";
export type Periode = "bulan" | "tahun";

export type Paket = {
  kode: KodePaket;
  nama: string;
  harga_bulan: number;
  harga_tahun: number;
  chat_per_hari: number;
  fitur: string[];
};

export type DaftarPaket = {
  berbayar_aktif: boolean;
  mode_uji: boolean;
  kamera_gratis: string[];
  paket: Paket[];
};

export type Pembayaran = {
  order_id: string;
  paket: Exclude<KodePaket, "gratis">;
  periode: Periode;
  jumlah: number;
  status: "menunggu" | "lunas" | "gagal" | "kedaluwarsa";
  metode: string | null;
  created_at: string;
  dibayar_at: string | null;
};

export type LanggananSaya = {
  paket: KodePaket;
  berakhir: string | null;
  chat_per_hari: number;
  kamera_semua: boolean;
  menu_mingguan: boolean;
  coach_suara: boolean;
  riwayat: Pembayaran[];
};

export type Checkout = { order_id: string; jumlah: number; url: string };

// --- Jadwal makan & minum (GET /me/menu) ---

export type WaktuMakan = {
  jam: string;
  nama: string;
  isi: { nama: string; porsi: string; kalori: number; protein_g: number }[];
  kalori: number;
  protein_g: number;
  catatan: string | null;
};

export type MenuHari = {
  tanggal: string;
  hari: string;
  latihan: string | null;
  makan: WaktuMakan[];
  kalori: number;
  protein_g: number;
  target_minum_ml: number;
  minum: { jam: string; ml: number; ket: string }[];
};

export type JadwalMenu = {
  lengkap: boolean;
  target_kalori: number;
  target_protein_g: number;
  hari_ini: string;
  hari: MenuHari[];
  belanja: { nama: string; jumlah: string; kategori: string }[] | null;
};
