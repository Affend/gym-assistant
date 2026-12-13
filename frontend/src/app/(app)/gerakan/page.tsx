"use client";

import { cn } from "cn";
import { BookOpen, Camera, Search } from "lucide-react";
import { motion } from "motion/react";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import { GerbangApp } from "@/components/gerbang-app";
import { IlustrasiAlat } from "@/components/gerakan/ilustrasi-alat";
import { PeragaKartu, punyaPeraga } from "@/components/gerakan/peraga";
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
        "flex shrink-0 items-center gap-1.5 rounded-sm border px-3 py-1.5 text-xs font-medium transition-colors",
        aktif
          ? "border-foreground bg-foreground text-background"
          : "border-border bg-card text-muted-foreground hover:border-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function KartuGerakan({ g, i, onPilih }: { g: Gerakan; i: number; onPilih: () => void }) {
  // Peraga di kartu diam di pose sampul dan baru bergerak saat kartu disorot / difokus.
  const [sorot, setSorot] = useState(false);
  return (
    <motion.li
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(i, 12) * 0.025, duration: 0.25 }}
    >
      <button
        type="button"
        onClick={onPilih}
        onMouseEnter={() => setSorot(true)}
        onMouseLeave={() => setSorot(false)}
        onFocus={() => setSorot(true)}
        onBlur={() => setSorot(false)}
        className="group flex h-full w-full flex-col overflow-hidden rounded-md border border-border bg-card text-left transition-colors hover:border-muted-foreground/70"
      >
        <span className="relative block border-b border-border bg-(--peraga-latar)">
          {punyaPeraga(g.nama) ? (
            <PeragaKartu nama={g.nama} otot={g.otot} aktif={sorot} className="block aspect-4/3 w-full" />
          ) : (
            <span className="grid aspect-4/3 place-items-center text-muted-foreground">
              <IlustrasiAlat alat={g.alat} className="h-16 w-24" />
            </span>
          )}
          {didukungKamera(g.nama) && (
            <span
              className="absolute top-2 right-2 grid size-6 place-items-center rounded-sm bg-background/80 text-neon"
              title="Bisa dicek pakai kamera"
            >
              <Camera className="size-3.5" />
            </span>
          )}
          {!g.utama && (
            <span className="absolute top-2 left-2 rounded-sm bg-background/80 px-1.5 py-0.5 text-[10px] text-muted-foreground">
              variasi
            </span>
          )}
        </span>
        <span className="flex flex-1 flex-col gap-1 p-3">
          <span className="text-sm leading-snug font-semibold">{g.nama}</span>
          <span className="text-[11px] text-muted-foreground">
            {namaSplit(g.kategori)} · {labelAlat(g.alat)}
          </span>
          <span className="mt-auto pt-1.5 text-[11px] text-foreground/80 tabular-nums">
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
  const params = useSearchParams();
  const [cari, setCari] = useState("");
  const [filter, setFilter] = useState(SEMUA);
  // `/gerakan?g=<id>` langsung membuka detail (dipakai tombol "Buka di katalog" di Quest).
  const [dipilih, setDipilih] = useState<number | null>(() => Number(params.get("g")) || null);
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
    window.history.replaceState(null, "", id ? `/gerakan?g=${id}` : "/gerakan");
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
            <p className="text-xs text-muted-foreground tabular-nums">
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
      <Suspense fallback={<MemuatSistem pesan="Memuat katalog gerakan..." />}>
        <IsiKatalog />
      </Suspense>
    </GerbangApp>
  );
}
