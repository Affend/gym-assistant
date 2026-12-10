"use client";

import { cn } from "cn";

import { GrafikBerat } from "@/components/fokus/grafik-berat";
import { fmtAngka, tanggalKalender } from "@/lib/format";
import type { ProgresProgram, StatusProgres } from "@/lib/types";

export const INFO_STATUS: Record<StatusProgres, { label: string; kelas: string }> = {
  berkembang: { label: "Berkembang", kelas: "border-chart-3/50 bg-chart-3/15 text-chart-3" },
  terlalu_dini: { label: "Terlalu dini", kelas: "border-neon/40 bg-neon/10 text-neon" },
  perlu_timbang: { label: "Perlu timbang", kelas: "border-gold/50 bg-gold/15 text-gold" },
  stagnan: { label: "Belum berkembang", kelas: "border-gold/50 bg-gold/15 text-gold" },
  berlawanan: { label: "Berlawanan arah", kelas: "border-destructive/50 bg-destructive/15 text-red-300" },
};

export function LencanaStatus({ status }: { status: StatusProgres }) {
  const info = INFO_STATUS[status];
  return (
    <span className={cn("sys-text shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold", info.kelas)}>
      {info.label}
    </span>
  );
}

/** Selisih berat sejak mulai, hijau kalau searah dengan tujuan program. */
export function Selisih({ g }: { g: ProgresProgram }) {
  if (g.selisih_kg === null) return <span className="text-muted-foreground">belum timbang ulang</span>;
  const s = g.selisih_kg;
  const searah = g.arah === "turun" ? s < 0 : g.arah === "naik" ? s > 0 : Math.abs(s) < 1;
  return (
    <span className={cn(s === 0 ? "text-muted-foreground" : searah ? "text-chart-3" : "text-gold")}>
      {s > 0 ? "+" : ""}
      {fmtAngka(s)} kg
    </span>
  );
}

function Angka({ label, nilai, sub }: { label: string; nilai: React.ReactNode; sub: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-background/40 p-2.5">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="sys-text mt-0.5 text-sm font-semibold">{nilai}</dd>
      <dd className="text-[11px]">{sub}</dd>
    </div>
  );
}

/** Kesimpulan perkembangan sejak program dimulai: status, penjelasan, angka, dan grafik berat. */
export function RingkasanProgres({ g }: { g: ProgresProgram }) {
  const berat = (kg: number | null) => (kg === null ? "–" : fmtAngka(kg));
  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">{g.judul}</p>
          <p className="sys-text text-[11px] text-muted-foreground">
            Mulai {tanggalKalender(g.mulai)} · hari ke-{g.hari_berjalan + 1}
          </p>
        </div>
        <LencanaStatus status={g.status} />
      </div>
      <p className="text-sm leading-relaxed text-foreground/85">{g.pesan}</p>
      <dl className="grid grid-cols-3 gap-2">
        <Angka label="Berat" nilai={`${berat(g.berat_awal)} → ${berat(g.berat_kini)}`} sub={<Selisih g={g} />} />
        <Angka
          label="Latihan"
          nilai={`${fmtAngka(g.latihan_per_minggu)}×`}
          sub={<span className="text-muted-foreground">per minggu · jadwal {g.target_latihan_per_minggu}×</span>}
        />
        <Angka
          label="Daily quest"
          nilai={`${g.quest_selesai}/${g.quest_total}`}
          sub={<span className="text-muted-foreground">selesai</span>}
        />
      </dl>
      <GrafikBerat titik={g.riwayat_berat} />
    </div>
  );
}
