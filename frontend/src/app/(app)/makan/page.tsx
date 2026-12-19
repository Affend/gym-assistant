"use client";

import { cn } from "cn";
import { Droplet, Dumbbell, Lock, MessageCircleQuestion, ShoppingBasket, Sparkles, Utensils } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";

import { GerbangApp } from "@/components/gerbang-app";
import { JudulHalaman } from "@/components/system/judul";
import { MemuatSistem, PesanGalat, SystemPanel } from "@/components/system/panel";
import { Button } from "@/components/ui/button";
import { buddy } from "@/lib/buddy";
import { fmtAngka, namaSplit, tanggalKalender } from "@/lib/format";
import { useMenu } from "@/lib/queries";
import type { JadwalMenu, MenuHari } from "@/lib/types";

const KATEGORI: Record<string, string> = { protein: "Protein", karbo: "Karbohidrat", lemak: "Lemak sehat", sayur: "Sayur" };

function PilihHari({ hari, pilih, onPilih, hariIni }: { hari: MenuHari[]; pilih: number; onPilih: (i: number) => void; hariIni: string }) {
  return (
    <div role="tablist" aria-label="Pilih hari" className="grid grid-cols-7 gap-1 rounded-2xl bg-muted/70 p-1">
      {hari.map((h, i) => (
        <button
          key={h.tanggal}
          type="button"
          role="tab"
          aria-selected={pilih === i}
          onClick={() => onPilih(i)}
          className="tekan relative rounded-xl py-1.5 text-center"
        >
          {pilih === i && (
            <motion.span
              layoutId="hari-menu"
              className="absolute inset-0 rounded-xl bg-card shadow-sm ring-1 ring-white/10"
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
            />
          )}
          <span className={cn("relative block text-[11px]", h.tanggal === hariIni ? "font-semibold text-neon" : "text-muted-foreground")}>
            {h.hari.slice(0, 3)}
          </span>
          <span className="relative block text-sm font-semibold tabular-nums">{Number(h.tanggal.slice(8, 10))}</span>
        </button>
      ))}
    </div>
  );
}

function Ringkas({ label, nilai, target, satuan }: { label: string; nilai: number; target: number; satuan: string }) {
  const persen = Math.min(100, Math.round((nilai / target) * 100));
  return (
    <div className="rounded-2xl bg-muted/60 p-3">
      <p className="sys-label">{label}</p>
      <p className="mt-0.5 font-semibold tabular-nums">
        {fmtAngka(nilai)} <span className="text-xs font-normal text-muted-foreground">/ {fmtAngka(target)} {satuan}</span>
      </p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-background/60">
        <motion.div
          className="h-full rounded-full bg-primary"
          initial={{ width: 0 }}
          animate={{ width: `${persen}%` }}
          transition={{ type: "spring", stiffness: 120, damping: 22 }}
        />
      </div>
    </div>
  );
}

function IsiHari({ h, m }: { h: MenuHari; m: JadwalMenu }) {
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        <Ringkas label="Kalori" nilai={h.kalori} target={m.target_kalori} satuan="kkal" />
        <Ringkas label="Protein" nilai={h.protein_g} target={m.target_protein_g} satuan="g" />
        <Ringkas label="Air minum" nilai={h.target_minum_ml / 1000} target={h.target_minum_ml / 1000} satuan="L" />
      </div>

      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Dumbbell className="size-4" />
        {h.latihan ? `Hari latihan ${namaSplit(h.latihan)} — diasumsikan latihan sekitar pukul 17.00` : "Rest day — fokus pemulihan"}
      </p>

      <ol className="relative space-y-3 before:absolute before:top-2 before:bottom-2 before:left-[1.65rem] before:w-px before:bg-border">
        {h.makan.map((w, i) => (
          <motion.li
            key={w.jam}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 30, delay: i * 0.04 }}
            className="relative flex gap-3"
          >
            <span className="sys-text relative z-10 grid h-8 w-14 shrink-0 place-items-center rounded-full bg-card text-xs font-semibold ring-1 ring-border">
              {w.jam}
            </span>
            <div className="sys-panel min-w-0 flex-1 p-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-semibold">{w.nama}</h3>
                <span className="sys-text shrink-0 text-xs text-muted-foreground">
                  {w.kalori} kkal · {w.protein_g} g protein
                </span>
              </div>
              <ul className="mt-2 space-y-1">
                {w.isi.map((b) => (
                  <li key={b.nama} className="flex justify-between gap-2 text-sm">
                    <span>{b.nama}</span>
                    <span className="sys-text text-muted-foreground">{b.porsi}</span>
                  </li>
                ))}
              </ul>
              {w.catatan && <p className="mt-2 rounded-xl bg-primary/10 px-2.5 py-1.5 text-xs text-neon">{w.catatan}</p>}
            </div>
          </motion.li>
        ))}
      </ol>

      <SystemPanel judul="Jadwal minum" kanan={<Droplet className="size-4 text-neon" />}>
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {h.minum.map((d) => (
            <li key={`${d.jam}-${d.ket}`} className="flex items-center gap-3 rounded-xl bg-muted/50 px-3 py-2 text-sm">
              <span className="sys-text w-11 shrink-0 font-semibold">{d.jam}</span>
              <span className="min-w-0 flex-1 truncate text-muted-foreground">{d.ket}</span>
              <span className="sys-text shrink-0">{d.ml} ml</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">
          Target {fmtAngka(h.target_minum_ml / 1000)} L (±35 ml per kg berat badan{h.latihan ? ", +0,5 L di hari latihan" : ""}).
          Tambah kalau cuaca panas atau banyak berkeringat.
        </p>
      </SystemPanel>
    </>
  );
}

function Terkunci() {
  return (
    <SystemPanel>
      <div className="flex flex-col items-center gap-3 py-2 text-center">
        <span className="grid size-11 place-items-center rounded-full bg-primary/15 text-neon">
          <Lock className="size-5" />
        </span>
        <div>
          <p className="font-semibold">Menu 7 hari & daftar belanja</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Paket Gratis menampilkan contoh menu hari ini. Premium membuka jadwal makan & minum seminggu penuh plus
            daftar belanjanya.
          </p>
        </div>
        <Button asChild className="rounded-full">
          <Link href="/premium">
            <Sparkles /> Lihat Premium
          </Link>
        </Button>
      </div>
    </SystemPanel>
  );
}

function IsiMakan() {
  const menu = useMenu();
  const [pilih, setPilih] = useState<number | null>(null);

  if (menu.isError) return <PesanGalat>{menu.error.message}</PesanGalat>;
  if (!menu.data) return <MemuatSistem pesan="Menyusun menu..." />;
  const m = menu.data;
  const awal = Math.max(0, m.hari.findIndex((h) => h.tanggal === m.hari_ini));
  const h = m.hari[pilih ?? awal];

  return (
    <>
      <JudulHalaman
        ikon={Utensils}
        label="Jadwal Makan & Minum"
        judul={m.lengkap ? "Menu minggu ini" : "Menu hari ini"}
        sub={`Target harian ${fmtAngka(m.target_kalori)} kkal · protein ${m.target_protein_g} g, dari program dan berat badanmu.`}
        kanan={
          <Button variant="outline" size="sm" onClick={() => buddy.tanya("Bisa ganti menu makanku hari ini dengan makanan yang lebih gampang dicari?")}>
            <MessageCircleQuestion /> Tanya Buddy
          </Button>
        }
      />
      {m.lengkap && <PilihHari hari={m.hari} pilih={pilih ?? awal} onPilih={setPilih} hariIni={m.hari_ini} />}
      <p className="sys-label -mb-2">
        {h.hari} · {tanggalKalender(h.tanggal)}
      </p>
      <IsiHari h={h} m={m} />
      {m.belanja ? (
        <SystemPanel judul="Daftar belanja minggu ini" kanan={<ShoppingBasket className="size-4 text-muted-foreground" />}>
          <div className="grid gap-4 sm:grid-cols-2">
            {Object.entries(KATEGORI).map(([kat, label]) => {
              const isi = m.belanja!.filter((b) => b.kategori === kat);
              if (!isi.length) return null;
              return (
                <div key={kat}>
                  <p className="sys-label mb-1.5">{label}</p>
                  <ul className="space-y-1">
                    {isi.map((b) => (
                      <li key={b.nama} className="flex justify-between gap-2 text-sm">
                        <span>{b.nama}</span>
                        <span className="sys-text text-muted-foreground">{b.jumlah}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </SystemPanel>
      ) : (
        <Terkunci />
      )}
      <p className="text-center text-xs text-muted-foreground">
        Porsi adalah perkiraan dari data gizi umum. Punya kondisi medis atau alergi? Sesuaikan dengan saran ahli gizi.
      </p>
    </>
  );
}

export default function MakanPage() {
  return (
    <GerbangApp>
      <IsiMakan />
    </GerbangApp>
  );
}
