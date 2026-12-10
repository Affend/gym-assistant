"use client";

import { cn } from "cn";
import { Camera, CheckCircle2, RotateCcw } from "lucide-react";
import { useState } from "react";

import { type HasilKamera, KoreksiForm } from "@/components/kamera";
import { PesanGalat, TeksSistem } from "@/components/system/panel";
import { Button } from "@/components/ui/button";
import type { AwakeningIn } from "@/lib/types";

// Batas sama dengan backend (AwakeningIn).
const MAKS_PUSHUP = 200;
const MAKS_PLANK = 1800;

type Tes = "Push Up" | "Plank";

/** Perkiraan stat awal — rumus yang sama dengan backend (services/awakening.py). */
function perkiraan(pushup: number | null, plank: number | null) {
  return {
    str: 1 + Math.floor(Math.min(pushup ?? 0, 60) / 6),
    end: 1 + Math.floor(Math.min(plank ?? 0, 300) / 30),
  };
}

function formatDetik(detik: number) {
  const m = Math.floor(detik / 60);
  return m > 0 ? `${m}:${String(detik % 60).padStart(2, "0")}` : `${detik} detik`;
}

function KartuTes({
  judul,
  petunjuk,
  hasil,
  onMulai,
}: {
  judul: string;
  petunjuk: string;
  hasil: string | null;
  onMulai: () => void;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border p-3.5 transition-colors",
        hasil ? "border-neon/50 bg-neon/5" : "border-border bg-input/10",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-semibold">{judul}</p>
          <p className="text-xs leading-relaxed text-muted-foreground">{petunjuk}</p>
        </div>
        {hasil && (
          <p className="sys-text flex shrink-0 items-center gap-1.5 text-lg font-semibold text-neon text-glow">
            <CheckCircle2 className="size-4" />
            {hasil}
          </p>
        )}
      </div>
      <Button
        type="button"
        size="sm"
        variant={hasil ? "secondary" : "default"}
        className="mt-3 w-full font-semibold"
        onClick={onMulai}
      >
        {hasil ? <RotateCcw /> : <Camera />}
        {hasil ? "Ulangi tes" : "Mulai tes dengan kamera"}
      </Button>
    </div>
  );
}

export function LangkahTes({
  mengirim,
  galat,
  onKirim,
}: {
  mengirim: boolean;
  galat?: string;
  onKirim: (body: AwakeningIn) => void;
}) {
  const [pushup, setPushup] = useState<number | null>(null);
  const [plank, setPlank] = useState<number | null>(null);
  const [kamera, setKamera] = useState<Tes | null>(null);
  const stat = perkiraan(pushup, plank);

  function pakai(hasil: HasilKamera) {
    if (kamera === "Push Up" && "rep" in hasil) setPushup(Math.min(MAKS_PUSHUP, hasil.rep));
    if (kamera === "Plank" && "detik" in hasil) setPlank(Math.min(MAKS_PLANK, hasil.detik));
    setKamera(null);
  }

  return (
    <div className="space-y-5">
      <TeksSistem
        baris={[
          "Tahap terakhir: uji kemampuan dasar.",
          "Push-up dan plank dihitung langsung oleh kamera — hanya gerakan dengan posisi benar yang terhitung.",
          "Hasilnya jadi patokan rekor pribadimu.",
        ]}
      />

      <div className="space-y-3">
        <KartuTes
          judul="Push-up terbanyak tanpa berhenti"
          petunjuk="Taruh HP/laptop ±2 m di samping badanmu, rendah dekat lantai. Rep dihitung kalau dada turun sampai siku ±90° lalu lengan lurus lagi, bertumpu di telapak tangan dan ujung kaki."
          hasil={pushup === null ? null : `${pushup} rep`}
          onMulai={() => setKamera("Push Up")}
        />
        <KartuTes
          judul="Plank terlama"
          petunjuk="Tumpu siku tepat di bawah bahu, badan lurus sampai tumit. Waktu berhenti kalau badan turun ke lantai atau bertumpu di lutut — yang dicatat tahanan terlama tanpa putus."
          hasil={plank === null ? null : formatDetik(plank)}
          onMulai={() => setKamera("Plank")}
        />
      </div>

      <div className="sys-text flex items-center justify-between rounded-lg border border-violet/30 bg-violet/5 px-3 py-2 text-xs">
        <span className="text-muted-foreground">Perkiraan stat awal</span>
        <span>
          <span className="text-chart-5">STR {stat.str}</span>
          <span className="mx-2 text-muted-foreground">·</span>
          <span className="text-chart-3">END {stat.end}</span>
        </span>
      </div>

      <PesanGalat>{galat}</PesanGalat>

      <div className="grid grid-cols-[auto_1fr] gap-2">
        <Button
          type="button"
          variant="ghost"
          className="h-10"
          disabled={mengirim}
          onClick={() => onKirim({ pushup_maks: null, plank_detik: null })}
        >
          Lewati tes
        </Button>
        <Button
          type="button"
          className="h-10 font-semibold"
          disabled={(pushup === null && plank === null) || mengirim}
          onClick={() => onKirim({ pushup_maks: pushup, plank_detik: plank })}
        >
          {mengirim ? "Mengkalibrasi..." : "Kirim hasil"}
        </Button>
      </div>
      <p className="text-center text-[11px] text-muted-foreground">
        Tes hanya sekali. Video diproses di perangkatmu, tidak dikirim ke server. Tidak punya kamera? Lewati tes —
        stat awal dimulai dari 1 dan naik lewat latihan.
      </p>

      {kamera && <KoreksiForm nama={kamera} mode="tes" onTutup={() => setKamera(null)} onPakai={pakai} />}
    </div>
  );
}
