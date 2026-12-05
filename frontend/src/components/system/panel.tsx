"use client";

import { cn } from "cn";
import { motion } from "motion/react";

import { Button } from "@/components/ui/button";

/** Jendela "Sistem": kaca gelap dengan garis neon dan judul bergaya terminal. */
export function SystemPanel({
  judul,
  kanan,
  className,
  children,
}: {
  judul?: string;
  kanan?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className={cn("sys-panel p-5 sm:p-6", className)}
    >
      {judul && (
        <header className="mb-5 flex items-center justify-between gap-3 border-b border-border pb-3">
          <h2 className="sys-label flex items-center gap-2">
            <span className="inline-block size-1.5 animate-pulse rounded-full bg-neon shadow-[0_0_8px_var(--neon)]" />
            {judul}
          </h2>
          {kanan}
        </header>
      )}
      {children}
    </motion.section>
  );
}

/** Baris-baris pesan Sistem yang muncul bergantian. */
export function TeksSistem({
  baris,
  className,
  jeda = 0.35,
}: {
  baris: string[];
  className?: string;
  jeda?: number;
}) {
  return (
    <div className={cn("sys-text space-y-1.5 text-sm leading-relaxed text-foreground/90", className)}>
      {baris.map((teks, i) => (
        <motion.p
          key={teks}
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: i * jeda, duration: 0.3 }}
        >
          <span className="mr-2 text-neon">›</span>
          {teks}
        </motion.p>
      ))}
    </div>
  );
}

/** Pesan error bergaya Sistem (untuk error dari server / validasi gabungan). */
export function PesanGalat({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p
      role="alert"
      className="sys-text rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
    >
      [!] {children}
    </p>
  );
}

/** Layar tunggu saat data user dimuat. */
export function MemuatSistem({ pesan = "Menghubungkan ke Sistem..." }: { pesan?: string }) {
  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <p className="sys-text animate-pulse text-sm text-neon text-glow">{pesan}</p>
    </div>
  );
}

/** Panel error koneksi dengan tombol coba lagi. */
export function KoneksiTerputus({ pesan, onUlang }: { pesan?: string; onUlang: () => void }) {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 items-center px-4 py-10">
      <SystemPanel judul="Koneksi Terputus" className="w-full">
        <PesanGalat>{pesan ?? "Gagal memuat data"}</PesanGalat>
        <Button className="mt-4 h-10 w-full font-semibold" onClick={onUlang}>
          Coba lagi
        </Button>
      </SystemPanel>
    </div>
  );
}
