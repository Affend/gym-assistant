"use client";

import { cn } from "cn";
import { useState } from "react";

import { BarImt, LencanaTingkat, PeringatanProgram } from "@/components/fokus/kecocokan";
import { PesanGalat, TeksSistem } from "@/components/system/panel";
import { Button } from "@/components/ui/button";
import { namaProgram, perluPeringatan } from "@/lib/program";
import { useDaftarProgram, useSaranProgram } from "@/lib/queries";

export function LangkahProgram({
  awal,
  tubuh,
  menyimpan,
  galat,
  onKembali,
  onPilih,
}: {
  awal: string | null;
  /** Tinggi & berat dari tahap sebelumnya — untuk menandai program yang cocok dengan IMT. */
  tubuh: { tinggi_cm: number; berat_kg: number } | null;
  menyimpan: boolean;
  galat?: string;
  onKembali: () => void;
  onPilih: (program: string) => void;
}) {
  const daftar = useDaftarProgram();
  const saran = useSaranProgram(tubuh, tubuh !== null);
  const [pilihan, setPilihan] = useState<string | null>(awal);
  const cocok = new Map(saran.data?.program.map((c) => [c.program, c]));
  const terpilih = pilihan ? cocok.get(pilihan) : undefined;
  const peringatan = terpilih && perluPeringatan(terpilih.tingkat) ? terpilih : null;

  return (
    <div className="space-y-5">
      <TeksSistem
        baris={[
          "Pilih jalur latihanmu.",
          "Jalur menentukan jadwal mingguan, quest harian, dan target nutrisi.",
          "Sistem menandai jalur yang cocok dengan tinggi & beratmu.",
        ]}
      />

      {saran.data && <BarImt imt={saran.data.imt} className="rounded-lg border border-border bg-input/10 p-3" />}

      {daftar.isPending && <p className="sys-text animate-pulse text-sm text-neon">Memuat jalur...</p>}
      <PesanGalat>{daftar.error?.message}</PesanGalat>

      {daftar.data && (
        <div role="radiogroup" aria-label="Program latihan" className="space-y-2">
          {Object.entries(daftar.data).map(([kunci, p]) => {
            const c = cocok.get(kunci);
            return (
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
                <span className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      "block text-sm font-semibold",
                      pilihan === kunci ? "text-neon" : "text-foreground",
                    )}
                  >
                    {namaProgram(kunci)}
                  </span>
                  {c && c.tingkat !== "cocok" && <LencanaTingkat tingkat={c.tingkat} />}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                  {p.deskripsi}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {peringatan && <PeringatanProgram kecocokan={peringatan} onPilih={setPilihan} />}

      <PesanGalat>{galat}</PesanGalat>

      <div className="grid grid-cols-[auto_1fr] gap-2">
        <Button type="button" variant="ghost" className="h-10" onClick={onKembali} disabled={menyimpan}>
          Kembali
        </Button>
        <Button
          type="button"
          className="h-10 font-semibold"
          variant={peringatan ? "secondary" : "default"}
          disabled={!pilihan || menyimpan}
          onClick={() => pilihan && onPilih(pilihan)}
        >
          {menyimpan
            ? "Menghitung..."
            : peringatan
              ? `Tetap pakai ${namaProgram(peringatan.program)}`
              : "Simpan & hitung kebutuhan"}
        </Button>
      </div>
    </div>
  );
}
