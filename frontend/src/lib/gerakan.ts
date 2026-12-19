/**
 * Label katalog gerakan. Kuncinya sama dengan backend (seed_data.OTOT_LABEL / ALAT_LABEL);
 * kunci yang tidak dikenal tetap tampil apa adanya.
 */
import type { Gerakan } from "@/lib/types";

export const OTOT_LABEL: Record<string, string> = {
  dada: "Dada",
  bahu_depan: "Bahu depan",
  bahu_samping: "Bahu samping",
  bahu_belakang: "Bahu belakang",
  trapezius: "Trapezius",
  lats: "Punggung lebar (lats)",
  punggung_tengah: "Punggung tengah",
  punggung_bawah: "Punggung bawah",
  bisep: "Bisep",
  trisep: "Trisep",
  lengan_bawah: "Lengan bawah",
  perut: "Perut",
  perut_samping: "Perut samping",
  bokong: "Bokong",
  paha_depan: "Paha depan",
  paha_belakang: "Paha belakang",
  betis: "Betis",
};

export const ALAT_LABEL: Record<string, string> = {
  barbell: "Barbel",
  dumbbell: "Dumbbell",
  kettlebell: "Kettlebell",
  mesin: "Mesin",
  kabel: "Cable",
  palang: "Palang",
  badan: "Berat badan",
  matras: "Matras",
  bangku: "Bangku",
  treadmill: "Treadmill",
  sepeda: "Sepeda statis",
  tali: "Tali skipping",
  dayung: "Mesin dayung",
};

export const labelOtot = (k: string) => OTOT_LABEL[k] ?? k;
export const labelAlat = (k: string | null) => (k ? (ALAT_LABEL[k] ?? k) : "—");

/** Otot dengan persen terbesar (penggerak utama). */
export const ototUtama = (g: Gerakan) => g.otot[0]?.otot ?? null;

/** Keluarga variasi gerakan: [nama, keterangan singkat]. Gerakan di satu keluarga saling ditautkan di halaman detail. */
const KELUARGA_VARIASI: [string, string][][] = [
  [
    ["Deadlift", "Conventional · kaki selebar pinggul, tangan di luar lutut"],
    ["Sumo Deadlift", "Sumo · kaki lebar, tangan di dalam lutut, badan lebih tegak"],
    ["Romanian Deadlift", "Romanian · mulai dari berdiri, fokus paha belakang"],
  ],
];

/** Variasi lain dari gerakan ini (kosong kalau tidak punya keluarga variasi). */
export function variasiDari(nama: string): { nama: string; ket: string }[] {
  const k = KELUARGA_VARIASI.find((f) => f.some(([n]) => n === nama));
  return k ? k.filter(([n]) => n !== nama).map(([n, ket]) => ({ nama: n, ket })) : [];
}

/** Keterangan gaya untuk gerakan yang punya keluarga variasi (mis. "Conventional · ..."). */
export function gayaVariasi(nama: string): string | null {
  for (const f of KELUARGA_VARIASI) for (const [n, ket] of f) if (n === nama) return ket;
  return null;
}

const kapital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Teks teknik dari backend → bagian-bagian untuk ditampilkan.
 * Formatnya: kalimat inti, lalu langkah-langkah, lalu "Kesalahan umum: a, b, c."
 */
export function pecahTeknik(teks: string) {
  const [isi, salah = ""] = teks.split(/Kesalahan umum:\s*/);
  const [inti = "", ...langkah] = isi
    .trim()
    .split(/(?<=\.)\s+(?=[A-Z])/)
    .map((s) => s.trim())
    .filter(Boolean);
  const kesalahan = salah
    .trim()
    .replace(/\.$/, "")
    .split(/,\s*/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map(kapital);
  return { inti, langkah, kesalahan };
}

/** Cocokkan teks pencarian dengan nama, kategori, alat, dan otot gerakan. */
export function cocokCari(g: Gerakan, cari: string): boolean {
  const q = cari.trim().toLowerCase();
  if (!q) return true;
  const teks = [g.nama, g.kategori, labelAlat(g.alat), ...g.otot.map((o) => labelOtot(o.otot))]
    .join(" ")
    .toLowerCase();
  return q.split(/\s+/).every((kata) => teks.includes(kata));
}
