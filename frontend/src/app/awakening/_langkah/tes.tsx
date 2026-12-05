"use client";

import { cn } from "cn";
import { Pause, Play, RotateCcw } from "lucide-react";
import { useEffect, useEffectEvent, useState } from "react";

import { Field } from "@/components/system/field";
import { PesanGalat, TeksSistem } from "@/components/system/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AwakeningIn } from "@/lib/types";

// Batas sama dengan backend (AwakeningIn).
const MAKS_PUSHUP = 200;
const MAKS_PLANK = 1800;

function baca(teks: string, maks: number): { nilai: number | null; galat?: string } {
  if (teks.trim() === "") return { nilai: null };
  const n = Number(teks);
  if (!Number.isInteger(n) || n < 0) return { nilai: null, galat: "Isi bilangan bulat, minimal 0" };
  if (n > maks) return { nilai: null, galat: `Maksimal ${maks}` };
  return { nilai: n };
}

/** Perkiraan stat awal — rumus yang sama dengan backend (services/awakening.py). */
function perkiraan(pushup: number | null, plank: number | null) {
  return {
    str: 1 + Math.floor(Math.min(pushup ?? 0, 60) / 6),
    end: 1 + Math.floor(Math.min(plank ?? 0, 300) / 30),
  };
}

function formatWaktu(ms: number) {
  const detik = Math.floor(ms / 1000);
  const m = Math.floor(detik / 60);
  return `${String(m).padStart(2, "0")}:${String(detik % 60).padStart(2, "0")}.${Math.floor((ms % 1000) / 100)}`;
}

/** Stopwatch plank: hitung mundur 3 detik untuk ambil posisi, lalu jalan sampai dihentikan. */
function StopwatchPlank({ onBerhenti }: { onBerhenti: (detik: number) => void }) {
  const [hitungMundur, setHitungMundur] = useState<number | null>(null);
  const [mulaiPada, setMulaiPada] = useState<number | null>(null);
  const [ms, setMs] = useState(0);
  const berhentiOtomatis = useEffectEvent(onBerhenti);

  useEffect(() => {
    if (hitungMundur === null) return;
    const id = window.setTimeout(() => {
      if (hitungMundur > 1) {
        setHitungMundur(hitungMundur - 1);
      } else {
        setHitungMundur(null);
        setMulaiPada(Date.now());
      }
    }, 1000);
    return () => window.clearTimeout(id);
  }, [hitungMundur]);

  useEffect(() => {
    if (mulaiPada === null) return;
    const id = window.setInterval(() => {
      const lalu = Date.now() - mulaiPada;
      if (lalu >= MAKS_PLANK * 1000) {
        setMs(MAKS_PLANK * 1000);
        setMulaiPada(null);
        berhentiOtomatis(MAKS_PLANK);
      } else {
        setMs(lalu);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [mulaiPada]);

  const jalan = mulaiPada !== null;
  const bersiap = hitungMundur !== null;

  function berhenti() {
    if (mulaiPada === null) return;
    const lalu = Date.now() - mulaiPada;
    setMs(lalu);
    setMulaiPada(null);
    onBerhenti(Math.min(MAKS_PLANK, Math.floor(lalu / 1000)));
  }

  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-input/10 p-3">
      <p
        aria-live="polite"
        className={cn(
          "sys-text flex-1 text-2xl tabular-nums",
          jalan ? "text-neon text-glow" : bersiap ? "text-gold" : "text-foreground",
        )}
      >
        {bersiap ? `Bersiap... ${hitungMundur}` : formatWaktu(ms)}
      </p>
      {jalan ? (
        <Button type="button" size="sm" variant="secondary" onClick={berhenti}>
          <Pause /> Stop
        </Button>
      ) : (
        <Button
          type="button"
          size="sm"
          disabled={bersiap}
          onClick={() => {
            setMs(0);
            setHitungMundur(3);
          }}
        >
          <Play /> Mulai
        </Button>
      )}
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        aria-label="Ulang stopwatch"
        disabled={jalan}
        onClick={() => {
          setHitungMundur(null);
          setMs(0);
        }}
      >
        <RotateCcw />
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
  const [pushup, setPushup] = useState("");
  const [plank, setPlank] = useState("");
  const p = baca(pushup, MAKS_PUSHUP);
  const pl = baca(plank, MAKS_PLANK);
  const kosong = p.nilai === null && pl.nilai === null;
  const ada_galat = Boolean(p.galat || pl.galat);
  const stat = perkiraan(p.nilai, pl.nilai);

  return (
    <div className="space-y-5">
      <TeksSistem
        baris={[
          "Tahap terakhir: uji kemampuan dasar.",
          "Lakukan sekarang, atau isi dari hasil terbaikmu baru-baru ini.",
          "Angka ini jadi patokan rekor pribadimu — isi dengan jujur.",
        ]}
      />

      <Field
        id="pushup"
        label="Push-up terbanyak tanpa berhenti"
        error={p.galat}
        hint="Form yang benar: dada hampir menyentuh lantai, badan lurus."
      >
        <Input
          id="pushup"
          type="number"
          inputMode="numeric"
          min={0}
          max={MAKS_PUSHUP}
          placeholder="mis. 20"
          value={pushup}
          aria-invalid={!!p.galat}
          onChange={(e) => setPushup(e.target.value)}
        />
      </Field>

      <Field
        id="plank"
        label="Plank terlama (detik)"
        error={pl.galat}
        hint="Pakai stopwatch, atau isi manual."
      >
        <div className="space-y-2">
          <StopwatchPlank onBerhenti={(d) => setPlank(String(d))} />
          <Input
            id="plank"
            type="number"
            inputMode="numeric"
            min={0}
            max={MAKS_PLANK}
            placeholder="mis. 60"
            value={plank}
            aria-invalid={!!pl.galat}
            onChange={(e) => setPlank(e.target.value)}
          />
        </div>
      </Field>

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
          disabled={kosong || ada_galat || mengirim}
          onClick={() => onKirim({ pushup_maks: p.nilai, plank_detik: pl.nilai })}
        >
          {mengirim ? "Mengkalibrasi..." : "Kirim hasil"}
        </Button>
      </div>
      <p className="text-center text-[11px] text-muted-foreground">
        Tes hanya sekali. Kalau dilewati, stat awal dimulai dari 1 dan naik lewat latihan.
      </p>
    </div>
  );
}
