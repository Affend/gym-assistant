"use client";

/**
 * Antrean sorotan besar (Level naik / Rank naik). Toast kecil untuk XP & quest selesai ada di
 * components/system/notifikasi.tsx; yang di sini hanya untuk momen yang layak satu layar penuh.
 */
import { useSyncExternalStore } from "react";

import type { Stats } from "@/lib/types";

export type Sorotan = {
  id: number;
  jenis: "level" | "rank";
  level: number;
  rank: string;
  stat_naik: Partial<Stats>;
};

let antrean: Sorotan[] = [];
let nomor = 0;
const pendengar = new Set<() => void>();
const KOSONG: Sorotan[] = [];

function kabari() {
  for (const f of pendengar) f();
}

export const sorotan = {
  tambah(s: Omit<Sorotan, "id">) {
    antrean = [...antrean, { ...s, id: ++nomor }];
    kabari();
  },
  tutup() {
    antrean = antrean.slice(1);
    kabari();
  },
};

export function useSorotan(): Sorotan | undefined {
  const daftar = useSyncExternalStore(
    (f) => {
      pendengar.add(f);
      return () => pendengar.delete(f);
    },
    () => antrean,
    () => KOSONG,
  );
  return daftar[0];
}
