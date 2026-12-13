"use client";

import type { LucideIcon } from "lucide-react";
import { motion } from "motion/react";

/** Judul halaman: ikon, label kecil, judul besar, dan keterangan opsional. */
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
        <span className="grid size-11 shrink-0 place-items-center rounded-md bg-card text-neon ring-1 ring-border">
          <Ikon className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="sys-label">{label}</p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight sm:text-3xl">{judul}</h1>
          {sub && <p className="mt-1 text-sm text-muted-foreground">{sub}</p>}
        </div>
      </div>
      {kanan}
    </motion.div>
  );
}
