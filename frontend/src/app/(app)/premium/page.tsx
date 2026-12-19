"use client";

import { cn } from "cn";
import { Check, Crown, FlaskConical, Hourglass, Loader2, Receipt, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { toast } from "sonner";

import { GerbangApp } from "@/components/gerbang-app";
import { JudulHalaman } from "@/components/system/judul";
import { MemuatSistem, PesanGalat, SystemPanel } from "@/components/system/panel";
import { Button } from "@/components/ui/button";
import { tanggalKalender } from "@/lib/format";
import { useBayarUji, useCheckout, useDaftarPaket, useLangganan } from "@/lib/queries";
import { fmtRupiah } from "@/lib/toko";
import type { KodePaket, Paket, Pembayaran, Periode } from "@/lib/types";

const URUTAN: KodePaket[] = ["gratis", "premium", "pro"];

const STATUS: Record<Pembayaran["status"], { label: string; kelas: string }> = {
  lunas: { label: "Lunas", kelas: "bg-chart-3/15 text-chart-3" },
  menunggu: { label: "Menunggu", kelas: "bg-gold/15 text-gold" },
  gagal: { label: "Gagal", kelas: "bg-destructive/15 text-destructive" },
  kedaluwarsa: { label: "Kedaluwarsa", kelas: "bg-muted text-muted-foreground" },
};

/** Pilihan bulanan / tahunan bergaya segmented control iOS. */
function PilihPeriode({ nilai, onUbah }: { nilai: Periode; onUbah: (p: Periode) => void }) {
  return (
    <div role="radiogroup" aria-label="Periode tagihan" className="inline-flex rounded-full bg-muted p-1">
      {(["bulan", "tahun"] as const).map((p) => (
        <button
          key={p}
          type="button"
          role="radio"
          aria-checked={nilai === p}
          onClick={() => onUbah(p)}
          className="tekan relative rounded-full px-4 py-1.5 text-sm font-medium"
        >
          {nilai === p && (
            <motion.span
              layoutId="periode-aktif"
              className="absolute inset-0 rounded-full bg-card shadow-sm ring-1 ring-white/10"
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
            />
          )}
          <span className={cn("relative", nilai === p ? "text-foreground" : "text-muted-foreground")}>
            {p === "bulan" ? "Bulanan" : "Tahunan"}
            {p === "tahun" && <span className="ml-1.5 text-xs text-chart-3">hemat ±35%</span>}
          </span>
        </button>
      ))}
    </div>
  );
}

function KartuPaket({
  p,
  periode,
  aktif,
  bisaBeli,
  sibuk,
  onPilih,
  urutan,
}: {
  p: Paket;
  periode: Periode;
  aktif: boolean;
  bisaBeli: boolean;
  sibuk: boolean;
  onPilih: () => void;
  urutan: number;
}) {
  const harga = periode === "tahun" ? p.harga_tahun : p.harga_bulan;
  const unggulan = p.kode === "pro";
  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 30, delay: urutan * 0.06 }}
      className={cn(
        "sys-panel flex flex-col p-5",
        unggulan && "ring-1 ring-primary/60",
        aktif && "ring-1 ring-chart-3/60",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          {p.kode === "pro" ? <Crown className="size-5 text-gold" /> : p.kode === "premium" ? <Sparkles className="size-5 text-neon" /> : null}
          {p.nama}
        </h2>
        {aktif ? (
          <span className="rounded-full bg-chart-3/15 px-2.5 py-0.5 text-xs font-medium text-chart-3">Paket kamu</span>
        ) : unggulan ? (
          <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-medium text-neon">Paling lengkap</span>
        ) : null}
      </div>
      <p className="mt-3">
        <span className="text-3xl font-bold tracking-tight tabular-nums">{harga ? fmtRupiah(harga) : "Rp0"}</span>
        <span className="ml-1 text-sm text-muted-foreground">{harga ? `/${periode}` : "selamanya"}</span>
      </p>
      {periode === "tahun" && harga > 0 && (
        <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">≈ {fmtRupiah(Math.round(harga / 12))} per bulan</p>
      )}
      <ul className="mt-4 flex-1 space-y-2">
        {p.fitur.map((f) => (
          <li key={f} className="flex gap-2 text-sm leading-snug">
            <Check className="mt-0.5 size-4 shrink-0 text-chart-3" />
            <span>{f}</span>
          </li>
        ))}
      </ul>
      {p.kode !== "gratis" && (
        <Button
          className="mt-5 h-11 w-full rounded-full font-semibold"
          variant={unggulan ? "default" : "secondary"}
          disabled={!bisaBeli || sibuk}
          onClick={onPilih}
        >
          {sibuk && <Loader2 className="animate-spin" />}
          {aktif ? "Perpanjang" : `Pilih ${p.nama}`}
        </Button>
      )}
    </motion.article>
  );
}

/** Mode uji (komputer pengembang): pengganti halaman bayar Midtrans. */
function BayarUji({ orderId, jumlah }: { orderId: string; jumlah?: number }) {
  const router = useRouter();
  const bayar = useBayarUji();
  return (
    <SystemPanel judul="Mode uji pembayaran">
      <p className="flex gap-2 text-sm text-muted-foreground">
        <FlaskConical className="mt-0.5 size-4 shrink-0 text-gold" />
        Midtrans belum dipasang, jadi pembayaran disimulasikan. Tombol ini hanya ada di komputer pengembang — tidak
        pernah muncul di Vercel.
      </p>
      <p className="sys-text mt-3 text-xs text-muted-foreground">
        Pesanan {orderId}
        {jumlah ? ` · ${fmtRupiah(jumlah)}` : ""}
      </p>
      <div className="mt-4 flex gap-2">
        <Button
          disabled={bayar.isPending}
          onClick={() =>
            bayar.mutate(orderId, {
              onSuccess: () => {
                toast.success("Pembayaran uji berhasil — paket aktif");
                router.replace("/premium");
              },
              onError: (e) => toast.error(e.message),
            })
          }
        >
          {bayar.isPending && <Loader2 className="animate-spin" />} Bayar (uji)
        </Button>
        <Button variant="ghost" onClick={() => router.replace("/premium")}>
          Batal
        </Button>
      </div>
    </SystemPanel>
  );
}

function IsiPremium() {
  const params = useSearchParams();
  const daftar = useDaftarPaket();
  const [menungguKonfirmasi, setMenunggu] = useState(params.get("bayar") === "selesai");
  const saya = useLangganan();
  const checkout = useCheckout();
  const router = useRouter();
  const [periode, setPeriode] = useState<Periode>("bulan");
  const [dipilih, setDipilih] = useState<string | null>(null);
  const uji = params.get("uji");

  // Kembali dari Midtrans: status langganan diperbarui lewat webhook, jadi cek ulang sebentar.
  const { refetch } = saya;
  useEffect(() => {
    if (!menungguKonfirmasi) return;
    let n = 0;
    const t = setInterval(() => {
      n++;
      void refetch();
      if (n >= 10) {
        clearInterval(t);
        setMenunggu(false);
      }
    }, 3000);
    return () => clearInterval(t);
  }, [menungguKonfirmasi, refetch]);

  if (daftar.isError) return <PesanGalat>{daftar.error.message}</PesanGalat>;
  if (saya.isError) return <PesanGalat>{saya.error.message}</PesanGalat>;
  if (!daftar.data || !saya.data) return <MemuatSistem pesan="Memuat paket..." />;
  const d = daftar.data;
  const s = saya.data;
  const pesananUji = s.riwayat.find((r) => r.order_id === uji);

  function pilih(p: Paket) {
    if (p.kode === "gratis") return;
    setDipilih(p.kode);
    checkout.mutate(
      { paket: p.kode, periode },
      {
        onSuccess: (r) => {
          if (r.url.startsWith("/")) router.push(r.url);
          else window.location.href = r.url; // halaman bayar Midtrans
        },
        onError: (e) => toast.error(e.message),
        onSettled: () => setDipilih(null),
      },
    );
  }

  return (
    <>
      <JudulHalaman
        ikon={Crown}
        label="Langganan"
        judul="Latihan lebih jauh dengan Premium"
        sub="Pelatih AI yang menyemangati dan membenarkan gerakanmu, plus jadwal makan & minum sesuai programmu."
      />

      {!d.berbayar_aktif && (
        <p className="rounded-2xl border border-chart-3/30 bg-chart-3/10 px-4 py-3 text-sm">
          Semua fitur sedang <b>terbuka gratis</b> untuk semua akun. Paket di bawah ini baru berlaku setelah pembayaran
          dibuka.
        </p>
      )}

      {menungguKonfirmasi && s.paket === "gratis" && (
        <p className="flex items-center gap-2 rounded-2xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm">
          <Hourglass className="size-4 text-gold" /> Menunggu konfirmasi pembayaran dari Midtrans… halaman ini
          diperbarui otomatis.
        </p>
      )}

      {uji && d.mode_uji && <BayarUji orderId={uji} jumlah={pesananUji?.jumlah} />}

      {d.berbayar_aktif && s.paket !== "gratis" && (
        <SystemPanel>
          <p className="sys-label">Paket aktif</p>
          <p className="mt-1 text-xl font-semibold">{d.paket.find((p) => p.kode === s.paket)?.nama}</p>
          {s.berakhir && (
            <p className="text-sm text-muted-foreground">Berlaku sampai {tanggalKalender(s.berakhir.slice(0, 10))}</p>
          )}
        </SystemPanel>
      )}

      <div className="flex justify-center">
        <PilihPeriode nilai={periode} onUbah={setPeriode} />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {d.paket.map((p, i) => (
          <KartuPaket
            key={p.kode}
            p={p}
            periode={periode}
            aktif={d.berbayar_aktif && s.paket === p.kode}
            bisaBeli={d.berbayar_aktif && URUTAN.indexOf(p.kode) >= URUTAN.indexOf(s.paket)}
            sibuk={dipilih === p.kode}
            onPilih={() => pilih(p)}
            urutan={i}
          />
        ))}
      </div>

      <SystemPanel judul="Segera hadir untuk pelanggan">
        <ul className="grid gap-2 text-sm sm:grid-cols-2">
          <li className="rounded-xl bg-muted/60 px-3 py-2">Program lanjutan: beban naik otomatis & minggu deload</li>
          <li className="rounded-xl bg-muted/60 px-3 py-2">Laporan progres mingguan dari AI</li>
        </ul>
      </SystemPanel>

      {s.riwayat.length > 0 && (
        <SystemPanel judul="Riwayat pembayaran" kanan={<Receipt className="size-4 text-muted-foreground" />}>
          <ul className="divide-y divide-border">
            {s.riwayat.map((r) => (
              <li key={r.order_id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="min-w-0">
                  <span className="block font-medium">
                    {d.paket.find((p) => p.kode === r.paket)?.nama} · 1 {r.periode}
                  </span>
                  <span className="sys-text block truncate text-xs text-muted-foreground">
                    {tanggalKalender(r.created_at.slice(0, 10))} · {r.order_id}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="tabular-nums">{fmtRupiah(r.jumlah)}</span>
                  <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", STATUS[r.status].kelas)}>
                    {STATUS[r.status].label}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </SystemPanel>
      )}

      <p className="text-center text-xs text-muted-foreground">
        Pembayaran diproses Midtrans (QRIS, e-wallet, transfer bank). Langganan tidak diperpanjang otomatis.
      </p>
    </>
  );
}

export default function PremiumPage() {
  return (
    <GerbangApp>
      <Suspense fallback={<MemuatSistem pesan="Memuat paket..." />}>
        <IsiPremium />
      </Suspense>
    </GerbangApp>
  );
}
