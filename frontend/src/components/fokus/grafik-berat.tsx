"use client";

import { fmtAngka, tanggalKalender } from "@/lib/format";

// Koordinat dalam persen (0–100) supaya garis memenuhi lebar panel berapa pun ukurannya.
const PAD_X = 2;
const PAD_Y = 14;

const hari = (ymd: string) => Date.parse(`${ymd}T00:00:00Z`) / 86_400_000;

/** Grafik garis berat badan (minimal 2 timbangan). Sumbu X mengikuti tanggal, bukan urutan. */
export function GrafikBerat({ titik }: { titik: { tanggal: string; berat_kg: number }[] }) {
  if (titik.length < 2) return null;
  const awal = titik[0];
  const akhir = titik[titik.length - 1];
  const nilai = titik.map((t) => t.berat_kg);
  const min = Math.min(...nilai) - 0.5;
  const max = Math.max(...nilai) + 0.5;
  const rentangHari = Math.max(1, hari(akhir.tanggal) - hari(awal.tanggal));
  const x = (ymd: string) => PAD_X + ((hari(ymd) - hari(awal.tanggal)) / rentangHari) * (100 - 2 * PAD_X);
  const y = (kg: number) => PAD_Y + ((max - kg) / (max - min)) * (100 - 2 * PAD_Y);
  const garis = titik.map((t) => `${x(t.tanggal).toFixed(2)},${y(t.berat_kg).toFixed(2)}`).join(" ");

  return (
    <figure className="space-y-1">
      <div
        className="relative h-24"
        role="img"
        aria-label={`Berat dari ${fmtAngka(awal.berat_kg)} kg (${tanggalKalender(awal.tanggal)}) sampai ${fmtAngka(akhir.berat_kg)} kg (${tanggalKalender(akhir.tanggal)})`}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
          <defs>
            <linearGradient id="isi-berat" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--neon)" stopOpacity="0.25" />
              <stop offset="100%" stopColor="var(--neon)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <polygon points={`${x(awal.tanggal)},100 ${garis} ${x(akhir.tanggal)},100`} fill="url(#isi-berat)" />
          <polyline
            points={garis}
            fill="none"
            stroke="var(--neon)"
            strokeWidth="2"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {titik.map((t) => (
          <span
            key={t.tanggal}
            title={`${tanggalKalender(t.tanggal)}: ${fmtAngka(t.berat_kg)} kg`}
            className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-neon bg-background"
            style={{ left: `${x(t.tanggal)}%`, top: `${y(t.berat_kg)}%` }}
          />
        ))}
      </div>
      <figcaption className="sys-text flex justify-between text-[10px] text-muted-foreground">
        <span>
          {tanggalKalender(awal.tanggal)} · {fmtAngka(awal.berat_kg)} kg
        </span>
        <span>
          {tanggalKalender(akhir.tanggal)} · {fmtAngka(akhir.berat_kg)} kg
        </span>
      </figcaption>
    </figure>
  );
}
