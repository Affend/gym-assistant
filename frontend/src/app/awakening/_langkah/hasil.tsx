"use client";

import { motion } from "motion/react";

import { TeksSistem } from "@/components/system/panel";
import { BarXp, DaftarStat, LencanaRank } from "@/components/system/stats";
import { Button } from "@/components/ui/button";
import type { AwakeningOut } from "@/lib/types";

export function LangkahHasil({ hasil, onMasuk }: { hasil: AwakeningOut; onMasuk: () => void }) {
  const s = hasil.status;
  const baris = [
    "Kalibrasi selesai.",
    `Rank awal ditetapkan: ${s.rank}.`,
    s.level_minimal_ujian_rank
      ? `Capai Level ${s.level_minimal_ujian_rank} untuk membuka Ujian Rank ${s.rank_berikutnya}.`
      : "Kamu sudah di rank tertinggi.",
  ];

  return (
    <div className="space-y-6">
      <TeksSistem baris={baris} />

      <div className="flex items-center gap-5">
        <motion.div
          initial={{ opacity: 0, scale: 0.4, filter: "blur(10px)" }}
          animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
          transition={{ delay: 1.1, type: "spring", stiffness: 180, damping: 14 }}
        >
          <LencanaRank rank={s.rank} besar />
        </motion.div>
        <motion.div
          className="flex-1 space-y-2"
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 1.5 }}
        >
          <p className="sys-label">Level</p>
          <p className="sys-text text-4xl font-bold leading-none text-glow">{s.level}</p>
          <BarXp persen={s.progres_level_persen} />
          <p className="sys-text text-[11px] text-muted-foreground">
            {s.xp_di_level_ini} / {s.xp_untuk_naik_level} XP
          </p>
        </motion.div>
      </div>

      <div>
        <p className="sys-label mb-3">Stat awal</p>
        <DaftarStat stats={hasil.stat_awal} tunda={1.8} />
      </div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.6 }}>
        <Button className="h-10 w-full font-semibold" onClick={onMasuk}>
          Buka Status
        </Button>
      </motion.div>
    </div>
  );
}
