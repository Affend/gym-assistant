// Nama tampilan program & label kecocokan program dengan IMT.

import type { TingkatCocok } from "@/lib/types";

const NAMA_PROGRAM: Record<string, string> = {
  bulking: "Bulking",
  cutting: "Cutting",
  diet_extreme: "Diet Ekstrem",
  diet_body_contest: "Body Contest",
  bulking_contest_prep: "Bulking + Contest Prep",
};

export function namaProgram(kunci: string) {
  return NAMA_PROGRAM[kunci] ?? kunci.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

export const INFO_TINGKAT: Record<TingkatCocok, { label: string; kelas: string }> = {
  disarankan: { label: "Disarankan", kelas: "border-chart-3/50 bg-chart-3/15 text-chart-3" },
  cocok: { label: "Cocok", kelas: "border-neon/40 bg-neon/10 text-neon" },
  perhatian: { label: "Perlu perhatian", kelas: "border-gold/50 bg-gold/15 text-gold" },
  tidak_disarankan: { label: "Tidak disarankan", kelas: "border-destructive/50 bg-destructive/15 text-red-300" },
};

/** Program yang sebaiknya diberi peringatan sebelum dipilih. */
export const perluPeringatan = (t: TingkatCocok) => t === "perhatian" || t === "tidak_disarankan";
