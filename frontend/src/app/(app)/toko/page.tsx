"use client";

import { cn } from "cn";
import { Handshake, MapPin, Minus, Plus, ShoppingBag, ShoppingCart, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { GerbangApp } from "@/components/gerbang-app";
import { JudulHalaman } from "@/components/system/judul";
import { SystemPanel } from "@/components/system/panel";
import { Button } from "@/components/ui/button";
import {
  bacaKeranjang,
  fmtRupiah,
  KATEGORI,
  MAKS_JUMLAH,
  PARTNER_GYM,
  PRODUK,
  simpanKeranjang,
  type KategoriProduk,
  type Keranjang,
  type Produk,
} from "@/lib/toko";

import { Kemasan } from "./_komponen/kemasan";

type Filter = KategoriProduk | "semua";
const FILTER: Filter[] = ["semua", ...(Object.keys(KATEGORI) as KategoriProduk[])];

function Jumlah({ nama, n, onUbah }: { nama: string; n: number; onUbah: (n: number) => void }) {
  return (
    <div className="flex items-center rounded-md border border-border">
      <Button variant="ghost" size="icon-lg" aria-label={`Kurangi ${nama}`} onClick={() => onUbah(n - 1)}>
        {n === 1 ? <Trash2 /> : <Minus />}
      </Button>
      <span className="min-w-6 text-center text-sm font-semibold tabular-nums">{n}</span>
      <Button
        variant="ghost"
        size="icon-lg"
        aria-label={`Tambah ${nama}`}
        disabled={n >= MAKS_JUMLAH}
        onClick={() => onUbah(n + 1)}
      >
        <Plus />
      </Button>
    </div>
  );
}

function KartuProduk({ p, n, onUbah }: { p: Produk; n: number; onUbah: (n: number) => void }) {
  return (
    <li className="flex flex-col overflow-hidden rounded-md border border-border bg-card">
      <div className="relative grid place-items-center border-b border-border bg-(--peraga-latar) py-3">
        <Kemasan bentuk={p.bentuk} warna={p.warna} className="h-28 sm:h-32" />
        {p.hargaCoret && (
          <span className="absolute top-2 left-2 rounded-sm bg-destructive/25 px-1.5 py-0.5 text-[11px] font-semibold text-red-200">
            -{Math.round((1 - p.harga / p.hargaCoret) * 100)}%
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="text-[11px] text-muted-foreground">{p.merek}</p>
        <h3 className="text-sm leading-snug font-semibold">{p.nama}</h3>
        <p className="text-[11px] text-muted-foreground">
          {p.ukuran}
          {p.rasa && ` · ${p.rasa}`}
        </p>
        <p className="text-xs text-foreground/80">{p.ringkas}</p>
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer py-1 text-neon">Detail</summary>
          <ul className="list-disc space-y-0.5 pl-4">
            {p.detail.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </details>
        <div className="mt-auto space-y-2 pt-2">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-semibold tabular-nums">{fmtRupiah(p.harga)}</span>
            {p.hargaCoret && (
              <s className="text-[11px] text-muted-foreground tabular-nums">{fmtRupiah(p.hargaCoret)}</s>
            )}
          </p>
          {n > 0 ? (
            <div className="flex h-10 items-center">
              <Jumlah nama={p.nama} n={n} onUbah={onUbah} />
            </div>
          ) : (
            <Button className="h-10 w-full" aria-label={`Tambah ${p.nama} ke keranjang`} onClick={() => onUbah(1)}>
              <Plus /> Keranjang
            </Button>
          )}
        </div>
      </div>
    </li>
  );
}

function IsiToko() {
  const [filter, setFilter] = useState<Filter>("semua");
  const [keranjang, setKeranjang] = useState<Keranjang>(bacaKeranjang);

  const ubah = (id: string, n: number) => {
    const baru = { ...keranjang };
    if (n <= 0) delete baru[id];
    else baru[id] = Math.min(n, MAKS_JUMLAH);
    setKeranjang(baru);
    simpanKeranjang(baru);
  };

  const isi = PRODUK.filter((p) => keranjang[p.id]);
  const jumlah = isi.reduce((s, p) => s + keranjang[p.id], 0);
  const total = isi.reduce((s, p) => s + keranjang[p.id] * p.harga, 0);
  const tampil = PRODUK.filter((p) => filter === "semua" || p.kategori === filter);

  return (
    <>
      <JudulHalaman
        ikon={ShoppingBag}
        label="Toko"
        judul="Suplemen & partner"
        sub="Pelengkap latihan dari partner Gym Assistant."
        kanan={
          jumlah > 0 && (
            <Button asChild variant="outline" className="h-10">
              <a href="#keranjang">
                <ShoppingCart /> {jumlah} barang
              </a>
            </Button>
          )
        }
      />
      <p className="rounded-md border border-gold/40 bg-gold/10 px-3 py-2 text-xs text-gold">
        Toko ini masih contoh. Merek, harga, dan promo di bawah belum nyata, dan belum ada pembelian sungguhan.
      </p>

      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {FILTER.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={filter === k}
            onClick={() => setFilter(k)}
            className={cn(
              "h-9 shrink-0 rounded-sm border px-3 text-xs font-medium transition-colors",
              filter === k
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {k === "semua" ? "Semua" : KATEGORI[k]}
          </button>
        ))}
      </div>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tampil.map((p) => (
          <KartuProduk key={p.id} p={p} n={keranjang[p.id] ?? 0} onUbah={(n) => ubah(p.id, n)} />
        ))}
      </ul>

      <div id="keranjang" className="scroll-mt-20">
        <SystemPanel judul="Keranjang">
          {isi.length === 0 ? (
            <p className="text-sm text-muted-foreground">Keranjang masih kosong.</p>
          ) : (
            <>
              <ul className="divide-y divide-border">
                {isi.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 py-2.5">
                    <Kemasan bentuk={p.bentuk} warna={p.warna} className="size-11 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{p.nama}</p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {fmtRupiah(p.harga * keranjang[p.id])}
                      </p>
                    </div>
                    <Jumlah nama={p.nama} n={keranjang[p.id]} onUbah={(n) => ubah(p.id, n)} />
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
                <span className="text-sm text-muted-foreground">Total</span>
                <span className="text-lg font-semibold tabular-nums">{fmtRupiah(total)}</span>
              </div>
              <Button
                className="mt-3 h-11 w-full font-semibold"
                onClick={() =>
                  toast.info("Pembayaran belum tersedia", {
                    description: "Toko masih versi contoh. Keranjangmu tetap tersimpan.",
                  })
                }
              >
                Beli
              </Button>
            </>
          )}
        </SystemPanel>
      </div>

      <SystemPanel judul="Gym partner">
        <ul className="grid gap-3 sm:grid-cols-3">
          {PARTNER_GYM.map((g) => (
            <li key={g.nama} className="rounded-md border border-border p-3">
              <p className="text-sm font-semibold">{g.nama}</p>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                <MapPin className="size-3.5" /> {g.kota}
              </p>
              <p className="mt-2 text-xs text-neon">{g.promo}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
          <Handshake className="mt-0.5 size-4 shrink-0" />
          Tempat ini disiapkan untuk gym dan merek suplemen yang bekerja sama.
        </p>
      </SystemPanel>

      <p className="text-xs text-muted-foreground">
        Suplemen hanya pelengkap makan dan latihan. Kalau hamil, punya penyakit, atau rutin minum obat, tanya dokter
        dulu. Pastikan produk yang kamu beli terdaftar di BPOM.
      </p>
    </>
  );
}

export default function TokoPage() {
  return (
    <GerbangApp>
      <IsiToko />
    </GerbangApp>
  );
}
