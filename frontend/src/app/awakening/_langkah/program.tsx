"use client";

import { cn } from "cn";
import { useState } from "react";

import { PesanGalat, TeksSistem } from "@/components/system/panel";
import { Button } from "@/components/ui/button";
import { useDaftarProgram } from "@/lib/queries";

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

export function LangkahProgram({
  awal,
  menyimpan,
  galat,
  onKembali,
  onPilih,
}: {
  awal: string | null;
  menyimpan: boolean;
  galat?: string;
  onKembali: () => void;
  onPilih: (program: string) => void;
}) {
  const daftar = useDaftarProgram();
  const [pilihan, setPilihan] = useState<string | null>(awal);

  return (
    <div className="space-y-5">
      <TeksSistem
        baris={[
          "Pilih jalur latihanmu.",
          "Jalur menentukan jadwal mingguan, quest harian, dan target nutrisi.",
        ]}
      />

      {daftar.isPending && <p className="sys-text animate-pulse text-sm text-neon">Memuat jalur...</p>}
      <PesanGalat>{daftar.error?.message}</PesanGalat>

      {daftar.data && (
        <div role="radiogroup" aria-label="Program latihan" className="space-y-2">
          {Object.entries(daftar.data).map(([kunci, p]) => (
            <button
              key={kunci}
              type="button"
              role="radio"
              aria-checked={pilihan === kunci}
              onClick={() => setPilihan(kunci)}
              className={cn(
                "w-full rounded-lg border p-3 text-left transition-colors",
                pilihan === kunci
                  ? "border-neon bg-neon/10 shadow-[0_0_16px_-6px_var(--neon)]"
                  : "border-input bg-input/10 hover:border-neon/50",
              )}
            >
              <span
                className={cn(
                  "block text-sm font-semibold",
                  pilihan === kunci ? "text-neon" : "text-foreground",
                )}
              >
                {namaProgram(kunci)}
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                {p.deskripsi}
              </span>
            </button>
          ))}
        </div>
      )}

      <PesanGalat>{galat}</PesanGalat>

      <div className="grid grid-cols-[auto_1fr] gap-2">
        <Button type="button" variant="ghost" className="h-10" onClick={onKembali} disabled={menyimpan}>
          Kembali
        </Button>
        <Button
          type="button"
          className="h-10 font-semibold"
          disabled={!pilihan || menyimpan}
          onClick={() => pilihan && onPilih(pilihan)}
        >
          {menyimpan ? "Menghitung..." : "Simpan & hitung kebutuhan"}
        </Button>
      </div>
    </div>
  );
}
