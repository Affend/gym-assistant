"use client";

import { cn } from "cn";
import { motion } from "motion/react";

import type { Stats } from "@/lib/types";

export const INFO_STAT: { kunci: keyof Stats; kode: string; nama: string; warna: string }[] = [
  { kunci: "str", kode: "STR", nama: "Kekuatan", warna: "var(--chart-5)" },
  { kunci: "end", kode: "END", nama: "Daya Tahan", warna: "var(--chart-3)" },
  { kunci: "vit", kode: "VIT", nama: "Vitalitas", warna: "var(--chart-4)" },
  { kunci: "disc", kode: "DISC", nama: "Disiplin", warna: "var(--violet)" },
];

// Skala visual bar: stat 30 = penuh (nilainya tetap ditampilkan apa adanya).
const SKALA_BAR = 30;

export function DaftarStat({ stats, tunda = 0 }: { stats: Stats; tunda?: number }) {
  return (
    <ul className="space-y-3">
      {INFO_STAT.map((s, i) => (
        <li key={s.kunci} className="grid grid-cols-[3.5rem_1fr_2.5rem] items-center gap-3">
          <span className="sys-text text-xs" title={s.nama}>
            <span className="font-semibold" style={{ color: s.warna }}>
              {s.kode}
            </span>
          </span>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <motion.div
              className="h-full rounded-full"
              style={{ background: s.warna, boxShadow: `0 0 10px ${s.warna}` }}
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, (stats[s.kunci] / SKALA_BAR) * 100)}%` }}
              transition={{ delay: tunda + i * 0.15, duration: 0.7, ease: "easeOut" }}
            />
          </div>
          <span className="sys-text text-right text-sm tabular-nums">{stats[s.kunci]}</span>
        </li>
      ))}
    </ul>
  );
}

const WARNA_RANK: Record<string, string> = {
  E: "var(--muted-foreground)",
  D: "var(--chart-3)",
  C: "var(--neon)",
  B: "var(--violet)",
  A: "var(--chart-5)",
  S: "var(--gold)",
};

export function LencanaRank({
  rank,
  besar = false,
  className,
}: {
  rank: string;
  besar?: boolean;
  className?: string;
}) {
  const warna = WARNA_RANK[rank] ?? "var(--neon)";
  return (
    <div
      className={cn(
        "sys-text relative grid place-items-center rounded-lg border-2 font-bold",
        besar ? "size-28 text-6xl" : "size-14 text-3xl",
        className,
      )}
      style={{
        borderColor: warna,
        color: warna,
        boxShadow: `0 0 24px -4px ${warna}, inset 0 0 18px -6px ${warna}`,
        textShadow: `0 0 16px ${warna}`,
      }}
      aria-label={`Rank ${rank}`}
    >
      {rank}
    </div>
  );
}

export function BarXp({ persen, className }: { persen: number; className?: string }) {
  return (
    <div className={cn("h-2.5 overflow-hidden rounded-full bg-muted", className)}>
      <motion.div
        className="neon-gradient h-full rounded-full shadow-[0_0_12px_var(--neon)]"
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(0, Math.min(100, persen))}%` }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      />
    </div>
  );
}
