"use client";

import { cn } from "cn";
import { TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { INFO_TINGKAT, namaProgram } from "@/lib/program";
import type { Imt, Kecocokan, TingkatCocok } from "@/lib/types";

/** Lencana kecil "Disarankan" / "Tidak disarankan" untuk program. */
export function LencanaTingkat({ tingkat, className }: { tingkat: TingkatCocok; className?: string }) {
  const info = INFO_TINGKAT[tingkat];
  return (
    <span
      className={cn(
        "sys-text inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold",
        info.kelas,
        className,
      )}
    >
      {info.label}
    </span>
  );
}

/** Peringatan kalau program kurang cocok dengan IMT, plus tombol untuk memilih program yang disarankan. */
export function PeringatanProgram({
  kecocokan,
  onPilih,
  className,
}: {
  kecocokan: Kecocokan;
  onPilih?: (program: string) => void;
  className?: string;
}) {
  const tidak = kecocokan.tingkat === "tidak_disarankan";
  return (
    <div
      role="status"
      className={cn(
        "rounded-lg border p-3",
        tidak ? "border-destructive/40 bg-destructive/10" : "border-gold/40 bg-gold/10",
        className,
      )}
    >
      <p className={cn("flex items-center gap-1.5 text-sm font-semibold", tidak ? "text-red-300" : "text-gold")}>
        <TriangleAlert className="size-4 shrink-0" />
        {namaProgram(kecocokan.program)} {tidak ? "tidak disarankan" : "perlu perhatian"} untuk badanmu
      </p>
      <p className="mt-1 text-xs leading-relaxed text-foreground/85">{kecocokan.pesan}</p>
      {onPilih && kecocokan.saran.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {kecocokan.saran.map((k) => (
            <Button key={k} type="button" size="sm" variant="secondary" onClick={() => onPilih(k)}>
              Pilih {namaProgram(k)}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

// Skala bar IMT 15–32, dibagi sesuai kategori (Kemenkes RI + zona ramping).
const SKALA_MIN = 15;
const SKALA_MAX = 32;
const SEGMEN = [
  { sampai: 17, kelas: "bg-destructive/70" },
  { sampai: 18.5, kelas: "bg-gold/70" },
  { sampai: 20, kelas: "bg-neon/45" },
  { sampai: 25, kelas: "bg-chart-3/75" },
  { sampai: 27, kelas: "bg-gold/70" },
  { sampai: SKALA_MAX, kelas: "bg-destructive/70" },
];
const lebar = (a: number, b: number) => `${((b - a) / (SKALA_MAX - SKALA_MIN)) * 100}%`;
const fmt = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

/** Bar IMT dengan penanda posisi user dan rentang berat normal untuk tingginya. */
export function BarImt({ imt, className }: { imt: Imt; className?: string }) {
  const posisi = Math.min(SKALA_MAX, Math.max(SKALA_MIN, imt.nilai));
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-xs text-muted-foreground">Indeks Massa Tubuh (IMT)</p>
        <p className="text-right">
          <span className="sys-text text-xl font-bold text-foreground">{fmt.format(imt.nilai)}</span>{" "}
          <span className="text-xs text-muted-foreground">{imt.label}</span>
        </p>
      </div>
      <div
        role="meter"
        aria-valuemin={SKALA_MIN}
        aria-valuemax={SKALA_MAX}
        aria-valuenow={imt.nilai}
        aria-valuetext={`IMT ${fmt.format(imt.nilai)}, ${imt.label}`}
        aria-label="Indeks Massa Tubuh"
        className="relative mt-2 h-2.5"
      >
        <div className="flex h-full overflow-hidden rounded-full">
          {SEGMEN.map((s, i) => (
            <span
              key={s.sampai}
              className={s.kelas}
              style={{ width: lebar(i === 0 ? SKALA_MIN : SEGMEN[i - 1].sampai, s.sampai) }}
            />
          ))}
        </div>
        <span
          className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground shadow-[0_0_10px_var(--neon)]"
          style={{ left: lebar(SKALA_MIN, posisi) }}
        />
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
        <span>Kurus</span>
        <span>Normal</span>
        <span>Berlebih</span>
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground">
        Berat normal untuk tinggimu: {Math.round(imt.berat_normal_min)}–{Math.round(imt.berat_normal_max)} kg.
      </p>
    </div>
  );
}
