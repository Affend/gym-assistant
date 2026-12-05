// Helper tampilan: nama split, durasi, set, tanggal (bahasa Indonesia).

import type { SetLatihan } from "@/lib/types";

const angka = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

export function fmtAngka(n: number) {
  return angka.format(n);
}

/** "dada" → "Dada", null → "Rest Day". */
export function namaSplit(split: string | null | undefined) {
  if (!split) return "Rest Day";
  return split.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

/** Cara mencatat sebuah gerakan, dari format rep-nya ("8-10", "60 detik", "20-30 menit"). */
export function caraCatat(rep: string): "rep" | "detik" | "menit" {
  if (/menit/.test(rep)) return "menit";
  if (/detik/.test(rep)) return "detik";
  return "rep";
}

export function fmtDurasi(detik: number) {
  if (detik < 60) return `${detik} dtk`;
  const m = Math.floor(detik / 60);
  const s = detik % 60;
  return s ? `${m} mnt ${s} dtk` : `${m} mnt`;
}

/** "8 × 50 kg", "15 rep", "60 dtk". */
export function fmtSet(s: Pick<SetLatihan, "rep" | "beban_kg" | "durasi_detik">) {
  const bagian: string[] = [];
  if (s.rep) bagian.push(s.beban_kg ? `${s.rep} × ${fmtAngka(s.beban_kg)} kg` : `${s.rep} rep`);
  if (s.durasi_detik) bagian.push(fmtDurasi(s.durasi_detik));
  return bagian.join(" · ");
}

const fmtJam = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" });
const fmtTgl = new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short" });
const fmtTglSaja = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" });
const relatif = new Intl.RelativeTimeFormat("id-ID", { numeric: "auto" });

export const jam = (iso: string) => fmtJam.format(new Date(iso));
export const tanggal = (iso: string) => fmtTgl.format(new Date(iso));

/** Tanggal kalender "YYYY-MM-DD" (tanpa jam) → "7 Des". */
export function tanggalKalender(ymd: string) {
  const [y, m, d] = ymd.split("-").map(Number);
  return fmtTglSaja.format(new Date(y, m - 1, d));
}

/** "5 menit yang lalu", "kemarin", ... */
export function waktuRelatif(iso: string, kini: number) {
  const detik = Math.round((new Date(iso).getTime() - kini) / 1000);
  const abs = Math.abs(detik);
  if (abs < 60) return "baru saja";
  if (abs < 3600) return relatif.format(Math.round(detik / 60), "minute");
  if (abs < 86400) return relatif.format(Math.round(detik / 3600), "hour");
  return relatif.format(Math.round(detik / 86400), "day");
}

/** Sisa waktu sampai `iso`: "3 jam lagi", "2 hari lagi". */
export function sisaWaktu(iso: string, kini: number) {
  const detik = (new Date(iso).getTime() - kini) / 1000;
  if (detik <= 0) return "berakhir";
  if (detik < 3600) return `${Math.ceil(detik / 60)} menit lagi`;
  if (detik < 86400) return `${Math.floor(detik / 3600)} jam lagi`;
  return `${Math.floor(detik / 86400)} hari lagi`;
}

export const LABEL_TIPE_QUEST: Record<string, string> = {
  daily: "Quest Harian",
  penalti: "Quest Penalti",
  ujian_rank: "Ujian Rank",
};

export const LABEL_SUMBER_XP: Record<string, string> = {
  set: "Set",
  sesi: "Sesi",
  pr: "Rekor",
  quest: "Quest",
  bonus: "Bonus",
  koreksi: "Koreksi",
  nutrisi: "Nutrisi",
  dungeon: "Dungeon",
};
