"use client";

import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect } from "react";
import { toast } from "sonner";

import { INFO_STAT, LencanaRank } from "@/components/system/stats";
import { Button } from "@/components/ui/button";
import { LABEL_TIPE_QUEST } from "@/lib/format";
import { sorotan, useSorotan } from "@/lib/hadiah";
import type { Hadiah, Stats } from "@/lib/types";

function ChipStat({ stat }: { stat: Partial<Stats> }) {
  const naik = INFO_STAT.filter((s) => stat[s.kunci]);
  if (naik.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {naik.map((s) => (
        <span
          key={s.kunci}
          className="sys-text rounded border px-1.5 py-0.5 text-[11px]"
          style={{ borderColor: s.warna, color: s.warna }}
        >
          {s.kode} +{stat[s.kunci]}
        </span>
      ))}
    </div>
  );
}

function ToastSistem({
  label,
  judul,
  xp,
  baris = [],
  stat,
  aksen = "var(--neon)",
}: {
  label: string;
  judul?: string;
  xp?: number;
  baris?: string[];
  stat?: Partial<Stats>;
  aksen?: string;
}) {
  return (
    <div className="sys-panel w-[min(92vw,22rem)] space-y-1.5 px-4 py-3" style={{ borderColor: aksen }}>
      <div className="flex items-center justify-between gap-3">
        <p className="sys-label" style={{ color: aksen }}>
          {label}
        </p>
        {xp !== undefined && xp !== 0 && (
          <span className="sys-text text-sm font-semibold" style={{ color: xp > 0 ? aksen : "var(--destructive)" }}>
            {xp > 0 ? "+" : ""}
            {xp} XP
          </span>
        )}
      </div>
      {judul && <p className="text-sm font-medium text-foreground">{judul}</p>}
      {baris.map((b) => (
        <p key={b} className="text-xs text-muted-foreground">
          {b}
        </p>
      ))}
      {stat && <ChipStat stat={stat} />}
    </div>
  );
}

/** Tampilkan semua yang didapat dari satu aksi: quest selesai, XP, stat, level/rank naik. */
function umumkan(h: Hadiah, pesanKosong?: string) {
  if (h.level_up || h.rank_up) {
    sorotan.tambah({ jenis: h.rank_up ? "rank" : "level", level: h.level, rank: h.rank, stat_naik: h.stat_naik });
  }
  for (const q of h.quest_selesai) {
    toast.custom(
      () => (
        <ToastSistem
          label={`${LABEL_TIPE_QUEST[q.tipe] ?? "Quest"} selesai`}
          judul={q.judul}
          xp={q.xp_reward}
          aksen="var(--gold)"
        />
      ),
      { duration: 6000 },
    );
  }

  const rincian = h.rincian.filter((r) => r.sumber !== "quest");
  const xpSisa = rincian.reduce((n, r) => n + r.jumlah, 0);
  if (rincian.length > 0) {
    toast.custom(
      () => (
        <ToastSistem
          label={xpSisa < 0 ? "Koreksi XP" : "XP diperoleh"}
          xp={xpSisa}
          baris={rincian.slice(0, 4).map((r) => r.keterangan ?? r.sumber)}
          stat={h.level_up || h.rank_up ? undefined : h.stat_naik}
        />
      ),
      { duration: rincian.length > 1 ? 5000 : 2500 },
    );
  } else if (h.quest_selesai.length === 0 && pesanKosong) {
    toast.custom(() => <ToastSistem label="Tercatat" judul={pesanKosong} />, { duration: 2500 });
  }
}

/**
 * Dipanggil setelah setiap aksi yang mengembalikan `hadiah`: segarkan data status/quest/jadwal,
 * lalu tampilkan notifikasi Sistem.
 */
export function useTerimaHadiah() {
  const qc = useQueryClient();
  return useCallback(
    (h: Hadiah, pesanKosong?: string) => {
      void qc.invalidateQueries({ queryKey: ["me"] });
      void qc.invalidateQueries({ queryKey: ["quests"] });
      umumkan(h, pesanKosong);
    },
    [qc],
  );
}

/** Layar penuh untuk Level naik / Rank naik. Dipasang sekali di layout aplikasi. */
export function OverlayHadiah() {
  const s = useSorotan();

  useEffect(() => {
    if (!s) return;
    const tutupDenganEsc = (e: KeyboardEvent) => e.key === "Escape" && sorotan.tutup();
    window.addEventListener("keydown", tutupDenganEsc);
    return () => window.removeEventListener("keydown", tutupDenganEsc);
  }, [s]);

  return (
    <AnimatePresence>
      {s && (
        <motion.div
          key={s.id}
          role="dialog"
          aria-modal="true"
          aria-label={s.jenis === "rank" ? `Rank naik ke ${s.rank}` : `Level naik ke ${s.level}`}
          className="fixed inset-0 z-50 grid place-items-center bg-background/80 p-6 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => sorotan.tutup()}
        >
          <motion.div
            className="sys-panel w-full max-w-sm space-y-5 p-8 text-center"
            initial={{ scale: 0.85, y: 24 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 200, damping: 18 }}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="sys-label">{s.jenis === "rank" ? "Ujian Rank Lulus" : "Level Naik"}</p>

            {s.jenis === "rank" ? (
              <motion.div
                className="flex justify-center"
                initial={{ opacity: 0, scale: 0.4, filter: "blur(10px)" }}
                animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                transition={{ delay: 0.25, type: "spring", stiffness: 180, damping: 14 }}
              >
                <LencanaRank rank={s.rank} besar />
              </motion.div>
            ) : (
              <motion.p
                className="sys-text text-7xl font-bold text-neon text-glow"
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.2, type: "spring", stiffness: 220, damping: 12 }}
              >
                {s.level}
              </motion.p>
            )}

            <p className="sys-text text-sm text-foreground/90">
              {s.jenis === "rank"
                ? `Rank ${s.rank} terbuka. Batas level naik, quest jadi lebih berat.`
                : `Kamu sekarang Level ${s.level}. Pertahankan ritmenya.`}
            </p>
            <div className="flex justify-center">
              <ChipStat stat={s.stat_naik} />
            </div>
            <Button autoFocus className="h-10 w-full font-semibold" onClick={() => sorotan.tutup()}>
              Lanjut
            </Button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
