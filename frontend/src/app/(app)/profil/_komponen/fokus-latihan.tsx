"use client";

import { ArrowRightLeft, MessageCircleQuestion } from "lucide-react";
import { useState } from "react";

import { LencanaTingkat, PeringatanProgram } from "@/components/fokus/kecocokan";
import { PesanGalat, SystemPanel } from "@/components/system/panel";
import { Button } from "@/components/ui/button";
import { buddy } from "@/lib/buddy";
import { fmtAngka } from "@/lib/format";
import { namaProgram, perluPeringatan } from "@/lib/program";
import { useDaftarProgram, useProgresProgram } from "@/lib/queries";
import type { Profile } from "@/lib/types";

import { GantiFokus } from "./ganti-fokus";
import { RingkasanProgres } from "./progres";

export function FokusLatihan({ profil }: { profil: Profile }) {
  const progres = useProgresProgram();
  const daftar = useDaftarProgram();
  /** null = tertutup; { awal } = alur ganti fokus terbuka (awal = program yang langsung terpilih). */
  const [ganti, setGanti] = useState<{ awal: string | null } | null>(null);
  const deskripsi = daftar.data?.[profil.program]?.deskripsi;
  const target = [
    { label: "Target kalori", nilai: fmtAngka(profil.target_kalori_harian), satuan: "kkal" },
    { label: "Target protein", nilai: fmtAngka(profil.target_protein_harian_g), satuan: "g" },
    { label: "Energi harian", nilai: fmtAngka(profil.tdee_estimasi), satuan: "kkal" },
  ];

  return (
    <SystemPanel judul="Fokus Latihan" kanan={<LencanaTingkat tingkat={profil.kecocokan.tingkat} />}>
      <div className="space-y-5">
        <div>
          <p className="text-2xl font-bold tracking-tight text-neon text-glow">{namaProgram(profil.program)}</p>
          {deskripsi && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{deskripsi}</p>}
        </div>

        <dl className="grid grid-cols-3 gap-2">
          {target.map((t) => (
            <div key={t.label} className="rounded-lg border border-border bg-input/10 p-2.5">
              <dt className="text-[11px] text-muted-foreground">{t.label}</dt>
              <dd className="sys-text mt-0.5 font-semibold">
                {t.nilai} <span className="text-[11px] font-normal text-muted-foreground">{t.satuan}</span>
              </dd>
            </div>
          ))}
        </dl>

        {perluPeringatan(profil.kecocokan.tingkat) && !ganti && (
          <PeringatanProgram kecocokan={profil.kecocokan} onPilih={(k) => setGanti({ awal: k })} />
        )}

        <section aria-label="Perkembangan program" className="rounded-lg border border-border bg-input/10 p-3.5">
          <p className="sys-label mb-3">Perkembangan program</p>
          {progres.isError ? (
            <PesanGalat>{progres.error.message}</PesanGalat>
          ) : progres.data ? (
            <RingkasanProgres g={progres.data} />
          ) : (
            <p className="sys-text animate-pulse text-sm text-neon">Menghitung perkembangan...</p>
          )}
        </section>

        {ganti ? (
          <GantiFokus profil={profil} progres={progres.data} awal={ganti.awal} onTutup={() => setGanti(null)} />
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            <Button className="font-semibold" onClick={() => setGanti({ awal: null })}>
              <ArrowRightLeft /> Ganti fokus latihan
            </Button>
            <Button
              variant="outline"
              onClick={() => buddy.tanya("Sudah ada perkembangan belum sejak aku mulai program ini? Perlu ganti fokus?")}
            >
              <MessageCircleQuestion /> Tanya Buddy
            </Button>
          </div>
        )}
      </div>
    </SystemPanel>
  );
}
