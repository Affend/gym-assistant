"use client";

import type { LucideIcon } from "lucide-react";
import { motion } from "motion/react";

/** Judul halaman: ikon bercahaya, label kecil, judul besar, dan keterangan opsional. */
export function JudulHalaman({
  ikon: Ikon,
  label,
  judul,
  sub,
  kanan,
}: {
  ikon: LucideIcon;
  label: string;
  judul: React.ReactNode;
  sub?: React.ReactNode;
  kanan?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className="flex flex-wrap items-end justify-between gap-4"
    >
      <div className="flex min-w-0 items-center gap-3.5">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-neon/30 bg-linear-to-br from-neon/15 to-violet/20 text-neon shadow-[0_0_24px_-6px_var(--neon)]">
          <Ikon className="size-5.5" />
        </span>
        <div className="min-w-0">
          <p className="sys-label">{label}</p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight sm:text-3xl">{judul}</h1>
          {sub && <p className="mt-1 text-sm text-muted-foreground">{sub}</p>}
        </div>
      </div>
      {kanan}
    </motion.div>
  );
}
