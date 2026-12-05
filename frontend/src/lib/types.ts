// Bentuk data dari backend (lihat backend/app/schemas).

export type User = {
  id: string;
  email: string;
  nama: string;
  created_at: string;
  sudah_onboarding: boolean;
  sudah_awakening: boolean;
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

export type Profile = ProfileIn & {
  usia: number;
  tdee_estimasi: number;
  target_kalori_harian: number;
  target_protein_harian_g: number;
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
