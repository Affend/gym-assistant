"use client";

import { cn } from "cn";
import { Check, Moon, X } from "lucide-react";

import { GerbangApp } from "@/components/gerbang-app";
import { namaProgram } from "@/app/awakening/_langkah/program";
import { MemuatSistem, PesanGalat } from "@/components/system/panel";
import { namaSplit, tanggalKalender } from "@/lib/format";
import { useJadwal } from "@/lib/queries";
import type { HariJadwal } from "@/lib/types";

function TandaHari({ h }: { h: HariJadwal }) {
  if (h.status_quest === "selesai") {
    return (
      <span className="sys-text flex items-center gap-1 text-[11px] text-chart-3">
        <Check className="size-3.5" /> Quest selesai
      </span>
    );
  }
  if (h.status_quest === "gagal") {
    return (
      <span className="sys-text flex items-center gap-1 text-[11px] text-destructive">
        <X className="size-3.5" /> Terlewat
      </span>
    );
  }
  if (h.jumlah_set > 0) {
    return <span className="sys-text text-[11px] text-neon">{h.jumlah_set} set tercatat</span>;
  }
  return null;
}

function KartuHari({ h }: { h: HariJadwal }) {
  return (
    <article
      className={cn(
        "rounded-lg border p-4 transition-colors",
        h.hari_ini
          ? "sys-panel border-neon/60"
          : "border-border bg-card/50",
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className={cn("sys-label", !h.hari_ini && "text-muted-foreground")}>
            {h.hari} · {tanggalKalender(h.tanggal)}
            {h.hari_ini && " · hari ini"}
          </p>
          <h2 className="mt-1 flex items-center gap-2 font-semibold">
            {!h.split && <Moon className="size-4 text-violet" />}
            {h.split ? namaSplit(h.split) : "Rest Day · Recovery"}
          </h2>
        </div>
        <TandaHari h={h} />
      </header>

      {h.split ? (
        <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
          {h.gerakan.map((g) => (
            <li
              key={g.id}
              className="flex items-center justify-between gap-2 rounded-md bg-input/10 px-2.5 py-1.5 text-sm"
            >
              <span className="truncate">{g.nama}</span>
              <span className="sys-text shrink-0 text-xs text-muted-foreground">
                {g.set}×{g.rep}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">
          Stretching, jalan kaki santai, dan tidur cukup — lapor di Quest Board.
        </p>
      )}
    </article>
  );
}

function IsiJadwal() {
  const jadwal = useJadwal();

  if (jadwal.isError) return <PesanGalat>{jadwal.error.message}</PesanGalat>;
  if (!jadwal.data) return <MemuatSistem pesan="Membaca jadwal minggu ini..." />;
  const j = jadwal.data;

  return (
    <>
      <div>
        <p className="sys-label">Jadwal Mingguan</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">Program {namaProgram(j.program)}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{j.deskripsi_program}</p>
        <p className="sys-text mt-2 text-xs text-muted-foreground">
          Rank {j.rank}: maksimal {j.maks_set} set per gerakan. Naik rank = volume bertambah.
        </p>
      </div>
      <div className="space-y-3">
        {j.hari.map((h) => (
          <KartuHari key={h.indeks} h={h} />
        ))}
      </div>
    </>
  );
}

export default function JadwalPage() {
  return (
    <GerbangApp>
      <IsiJadwal />
    </GerbangApp>
  );
}
