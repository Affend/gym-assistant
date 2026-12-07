"use client";

/**
 * Kendali jendela AI Buddy dari mana saja: `buddy.buka()` membuka jendela chat,
 * `buddy.tanya("...")` membuka sekaligus langsung mengirim pertanyaan (tombol "Tanya Buddy").
 */
import { useSyncExternalStore } from "react";

type Keadaan = {
  terbuka: boolean;
  /** Pertanyaan yang menunggu dikirim; `nomor` naik tiap permintaan baru. */
  antre: { teks: string; nomor: number } | null;
};

let keadaan: Keadaan = { terbuka: false, antre: null };
let nomor = 0;
const pendengar = new Set<() => void>();
const AWAL: Keadaan = { terbuka: false, antre: null };

function ubah(baru: Partial<Keadaan>) {
  keadaan = { ...keadaan, ...baru };
  for (const f of pendengar) f();
}

export const buddy = {
  buka: () => ubah({ terbuka: true }),
  tutup: () => ubah({ terbuka: false }),
  alih: () => ubah({ terbuka: !keadaan.terbuka }),
  tanya: (teks: string) => ubah({ terbuka: true, antre: { teks, nomor: ++nomor } }),
  selesaiAntre: () => ubah({ antre: null }),
};

export function useBuddy(): Keadaan {
  return useSyncExternalStore(
    (f) => {
      pendengar.add(f);
      return () => pendengar.delete(f);
    },
    () => keadaan,
    () => AWAL,
  );
}
