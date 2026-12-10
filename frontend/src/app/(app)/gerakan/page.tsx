"use client";

import { cn } from "cn";
import { BookOpen, Camera, Search } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";

import { GerbangApp } from "@/components/gerbang-app";
import { IlustrasiAlat } from "@/components/gerakan/ilustrasi-alat";
import { didukungKamera, KoreksiForm } from "@/components/kamera";
import { JudulHalaman } from "@/components/system/judul";
import { MemuatSistem, PesanGalat } from "@/components/system/panel";
import { Input } from "@/components/ui/input";
import { namaSplit } from "@/lib/format";
import { cocokCari, labelAlat, labelOtot } from "@/lib/gerakan";
import { useDaftarGerakan } from "@/lib/queries";
import type { Gerakan } from "@/lib/types";

import { DetailGerakan } from "./_komponen/detail-gerakan";

const SEMUA = "semua";
const KAMERA = "kamera";

function Chip({ aktif, onClick, children }: { aktif: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={aktif}
      onClick={onClick}
      className={cn(
        "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
        aktif
          ? "border-neon bg-neon/15 text-neon shadow-[0_0_14px_-6px_var(--neon)]"
          : "border-border bg-card/50 text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function KartuGerakan({ g, i, onPilih }: { g: Gerakan; i: number; onPilih: () => void }) {
  return (
    <motion.li
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(i, 12) * 0.025, duration: 0.25 }}
    >
      <button
        type="button"
        onClick={onPilih}
        className="group flex h-full w-full flex-col overflow-hidden rounded-xl border border-border bg-card/60 text-left transition-all hover:-translate-y-0.5 hover:border-neon/45 hover:shadow-[0_0_24px_-10px_var(--neon)]"
      >
        <span className="relative grid h-24 place-items-center bg-linear-to-br from-neon/8 to-violet/12">
          <IlustrasiAlat alat={g.alat} className="h-16 w-24 transition-transform group-hover:scale-105" />
          {didukungKamera(g.nama) && (
            <span
              className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-black/40 text-neon"
              title="Bisa dicek pakai kamera"
            >
              <Camera className="size-3.5" />
            </span>
          )}
          {!g.utama && (
            <span className="sys-text absolute top-2 left-2 rounded-full bg-violet/25 px-2 py-0.5 text-[10px] text-violet">
              variasi
            </span>
          )}
        </span>
        <span className="flex flex-1 flex-col gap-1 p-3">
          <span className="text-sm leading-snug font-semibold">{g.nama}</span>
          <span className="sys-text text-[11px] text-muted-foreground">
            {namaSplit(g.kategori)} · {labelAlat(g.alat)}
          </span>
          <span className="mt-auto pt-1.5 text-[11px] text-foreground/80">
            {g.otot
              .slice(0, 2)
              .map((o) => `${labelOtot(o.otot)} ${o.persen}%`)
              .join(" · ")}
          </span>
        </span>
      </button>
    </motion.li>
  );
}

function IsiKatalog() {
  const gerakan = useDaftarGerakan();
  const [cari, setCari] = useState("");
  const [filter, setFilter] = useState(SEMUA);
  const [dipilih, setDipilih] = useState<number | null>(null);
  const [kamera, setKamera] = useState<string | null>(null);

  const semua = gerakan.data ?? [];
  const kategori = [...new Set(semua.map((g) => g.kategori))];
  const tampil = semua.filter(
    (g) =>
      cocokCari(g, cari) &&
      (filter === SEMUA || (filter === KAMERA ? didukungKamera(g.nama) : g.kategori === filter)),
  );
  const detail = semua.find((g) => g.id === dipilih);

  const pilih = (id: number | null) => {
    setDipilih(id);
    window.scrollTo({ top: 0 });
  };

  return (
    <>
      {detail ? (
        <DetailGerakan
          key={detail.id}
          g={detail}
          semua={semua}
          onKembali={() => pilih(null)}
          onPilih={pilih}
          onKamera={() => setKamera(detail.nama)}
        />
      ) : (
        <>
          <JudulHalaman
            ikon={BookOpen}
            label="Katalog Gerakan"
            judul="Kenali gerakanmu"
            sub="Alat yang dipakai, otot yang bekerja, dan teknik yang benar."
          />
          <div className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder="Cari gerakan, otot, atau alat"
                aria-label="Cari gerakan"
                className="h-10 pl-9"
              />
            </div>
            <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
              <Chip aktif={filter === SEMUA} onClick={() => setFilter(SEMUA)}>
                Semua
              </Chip>
              <Chip aktif={filter === KAMERA} onClick={() => setFilter(KAMERA)}>
                <Camera className="size-3.5" /> Bisa dicek kamera
              </Chip>
              {kategori.map((k) => (
                <Chip key={k} aktif={filter === k} onClick={() => setFilter(k)}>
                  {namaSplit(k)}
                </Chip>
              ))}
            </div>
          </div>

          {gerakan.isPending && <MemuatSistem pesan="Memuat katalog gerakan..." />}
          <PesanGalat>{gerakan.error?.message}</PesanGalat>
          {gerakan.data && (
            <p className="sys-text text-xs text-muted-foreground">
              {tampil.length} dari {semua.length} gerakan
            </p>
          )}
          {gerakan.data && tampil.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">Tidak ada gerakan yang cocok.</p>
          )}
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {tampil.map((g, i) => (
              <KartuGerakan key={g.id} g={g} i={i} onPilih={() => pilih(g.id)} />
            ))}
          </ul>
        </>
      )}
      {kamera && <KoreksiForm nama={kamera} onTutup={() => setKamera(null)} />}
    </>
  );
}

export default function GerakanPage() {
  return (
    <GerbangApp>
      <IsiKatalog />
    </GerbangApp>
  );
}
