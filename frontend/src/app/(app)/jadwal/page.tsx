"use client";

import { cn } from "cn";
import { CalendarDays, Check, MessageCircleQuestion, Moon, Utensils, X } from "lucide-react";
import Link from "next/link";
import { motion } from "motion/react";

import { GerbangApp } from "@/components/gerbang-app";
import { JudulHalaman } from "@/components/system/judul";
import { MemuatSistem, PesanGalat } from "@/components/system/panel";
import { Button } from "@/components/ui/button";
import { buddy } from "@/lib/buddy";
import { namaSplit, tanggalKalender } from "@/lib/format";
import { namaProgram } from "@/lib/program";
import { useJadwal } from "@/lib/queries";
import type { HariJadwal } from "@/lib/types";

function TandaHari({ h }: { h: HariJadwal }) {
  if (h.status_quest === "selesai") {
    return (
      <span className="sys-text flex items-center gap-1 rounded-full bg-chart-3/15 px-2 py-0.5 text-[11px] text-chart-3">
        <Check className="size-3.5" /> Quest selesai
      </span>
    );
  }
  if (h.status_quest === "gagal") {
    return (
      <span className="sys-text flex items-center gap-1 rounded-full bg-destructive/15 px-2 py-0.5 text-[11px] text-destructive">
        <X className="size-3.5" /> Terlewat
      </span>
    );
  }
  if (h.jumlah_set > 0) {
    return (
      <span className="sys-text rounded-full bg-neon/15 px-2 py-0.5 text-[11px] text-neon">
        {h.jumlah_set} set tercatat
      </span>
    );
  }
  return null;
}

/** Pita 7 hari: sekilas lihat hari mana yang sudah beres minggu ini. */
function PitaMinggu({ hari }: { hari: HariJadwal[] }) {
  const beres = hari.filter((h) => h.status_quest === "selesai").length;
  return (
    <div className="sys-panel p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="sys-label">Minggu ini</p>
        <p className="sys-text text-xs text-muted-foreground">
          <span className="text-foreground">{beres}</span>/7 quest selesai
        </p>
      </div>
      <ol className="grid grid-cols-7 gap-1.5">
        {hari.map((h) => (
          <li key={h.indeks} className="flex flex-col items-center gap-1.5">
            <span className={cn("text-[11px]", h.hari_ini ? "font-semibold text-neon" : "text-muted-foreground")}>
              {h.hari.slice(0, 3)}
            </span>
            <span
              className={cn(
                "grid size-9 place-items-center rounded-xl border text-xs transition-colors",
                h.status_quest === "selesai" && "border-chart-3/60 bg-chart-3/20 text-chart-3",
                h.status_quest === "gagal" && "border-destructive/50 bg-destructive/15 text-destructive",
                !h.status_quest && h.hari_ini && "border-neon bg-neon/15 text-neon",
                !h.status_quest && !h.hari_ini && "border-border bg-card/50 text-muted-foreground",
              )}
              title={h.split ? namaSplit(h.split) : "Rest Day"}
            >
              {h.status_quest === "selesai" ? (
                <Check className="size-4" />
              ) : h.status_quest === "gagal" ? (
                <X className="size-4" />
              ) : h.split ? (
                Number(h.tanggal.slice(8, 10))
              ) : (
                <Moon className="size-3.5" />
              )}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function KartuHari({ h, urutan }: { h: HariJadwal; urutan: number }) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: urutan * 0.04, duration: 0.3 }}
      className={cn(
        "rounded-2xl border p-4 transition-colors",
        h.hari_ini ? "sys-panel border-neon/60" : "border-border bg-card/50 hover:border-neon/30",
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "sys-text grid size-11 shrink-0 place-items-center rounded-xl border text-center leading-none",
              h.hari_ini ? "border-neon/60 bg-neon/15 text-neon" : "border-border bg-input/10 text-muted-foreground",
            )}
          >
            <span>
              <span className="block text-base font-semibold">{Number(h.tanggal.slice(8, 10))}</span>
              <span className="block text-[9px] uppercase">{h.hari.slice(0, 3)}</span>
            </span>
          </span>
          <div>
            <p className={cn("sys-label", !h.hari_ini && "text-muted-foreground")}>
              {h.hari} · {tanggalKalender(h.tanggal)}
              {h.hari_ini && " · hari ini"}
            </p>
            <h2 className="mt-0.5 flex items-center gap-2 font-semibold">
              {!h.split && <Moon className="size-4 text-violet" />}
              {h.split ? namaSplit(h.split) : "Rest Day · Recovery"}
            </h2>
          </div>
        </div>
        <TandaHari h={h} />
      </header>

      {h.split ? (
        <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
          {h.gerakan.map((g) => (
            <li
              key={g.id}
              className="flex items-center justify-between gap-2 rounded-lg bg-input/10 px-2.5 py-1.5 text-sm"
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
    </motion.article>
  );
}

function IsiJadwal() {
  const jadwal = useJadwal();

  if (jadwal.isError) return <PesanGalat>{jadwal.error.message}</PesanGalat>;
  if (!jadwal.data) return <MemuatSistem pesan="Membaca jadwal minggu ini..." />;
  const j = jadwal.data;

  return (
    <>
      <JudulHalaman
        ikon={CalendarDays}
        label="Jadwal Mingguan"
        judul={`Program ${namaProgram(j.program)}`}
        sub={j.deskripsi_program}
        kanan={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="secondary" size="sm">
              <Link href="/makan">
                <Utensils /> Jadwal makan
              </Link>
            </Button>
            <Button variant="outline" size="sm" onClick={() => buddy.tanya("Jelasin jadwal latihan mingguanku dari Senin sampai Minggu")}>
              <MessageCircleQuestion /> Tanya Buddy
            </Button>
          </div>
        }
      />
      <p className="sys-text -mt-2 text-xs text-muted-foreground">
        Rank {j.rank}: maksimal {j.maks_set} set per gerakan. Naik rank = volume bertambah.
      </p>
      <PitaMinggu hari={j.hari} />
      <div className="space-y-3">
        {j.hari.map((h, i) => (
          <KartuHari key={h.indeks} h={h} urutan={i} />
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
