"use client";

import { motion } from "motion/react";

import { TeksSistem } from "@/components/system/panel";
import { Button } from "@/components/ui/button";
import { namaProgram } from "@/lib/program";
import type { Profile } from "@/lib/types";


const angka = new Intl.NumberFormat("id-ID");

export function LangkahTarget({ profil, onLanjut }: { profil: Profile; onLanjut: () => void }) {
  const kartu = [
    { label: "Energi harian (TDEE)", nilai: angka.format(profil.tdee_estimasi), satuan: "kkal" },
    { label: "Target kalori", nilai: angka.format(profil.target_kalori_harian), satuan: "kkal" },
    { label: "Target protein", nilai: angka.format(profil.target_protein_harian_g), satuan: "g" },
  ];

  return (
    <div className="space-y-5">
      <TeksSistem
        baris={[
          "Data tubuh tersimpan.",
          `Kebutuhan harian terkalibrasi untuk jalur ${namaProgram(profil.program)}.`,
        ]}
      />

      <div className="grid gap-2 sm:grid-cols-3">
        {kartu.map((k, i) => (
          <motion.div
            key={k.label}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 + i * 0.15 }}
            className="rounded-lg border border-border bg-input/10 p-3"
          >
            <p className="text-[11px] text-muted-foreground">{k.label}</p>
            <p className="sys-text mt-1 text-xl font-semibold text-neon text-glow">
              {k.nilai} <span className="text-xs font-normal text-muted-foreground">{k.satuan}</span>
            </p>
          </motion.div>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        Usia {profil.usia} th · {profil.tinggi_cm} cm · {profil.berat_kg} kg. Angka ini perkiraan;
        sesuaikan bertahap sesuai progresmu.
      </p>

      <Button className="h-10 w-full font-semibold" onClick={onLanjut}>
        Lanjut ke uji kemampuan
      </Button>
    </div>
  );
}
