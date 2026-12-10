"use client";

import { Scale } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fmtAngka } from "@/lib/format";
import { useCatatBerat } from "@/lib/queries";

/** Isian "berat hari ini". Timbang dua kali di hari yang sama = menimpa catatan hari itu. */
export function CatatBerat({ beratKini, id = "berat-hari-ini" }: { beratKini: number; id?: string }) {
  const catat = useCatatBerat();
  const [teks, setTeks] = useState("");
  const n = Number(teks.replace(",", "."));
  const valid = teks.trim() !== "" && Number.isFinite(n) && n >= 30 && n <= 300;
  const salah = teks.trim() !== "" && !valid;

  return (
    <form
      className="flex items-start gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        catat.mutate(Math.round(n * 100) / 100, {
          onSuccess: (p) => {
            setTeks("");
            toast.success(`Berat ${fmtAngka(p.berat_kg)} kg tercatat untuk hari ini`);
          },
          onError: (err) => toast.error(err.message),
        });
      }}
    >
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="sr-only">
          Berat hari ini (kg)
        </label>
        <Input
          id={id}
          type="number"
          inputMode="decimal"
          step="0.1"
          min={30}
          max={300}
          placeholder={`Berat hari ini, mis. ${fmtAngka(beratKini)}`}
          value={teks}
          aria-invalid={salah}
          aria-describedby={salah ? `${id}-error` : undefined}
          onChange={(e) => setTeks(e.target.value)}
        />
        {salah && (
          <p id={`${id}-error`} className="mt-1 text-xs text-destructive">
            Isi 30–300 kg
          </p>
        )}
      </div>
      <Button type="submit" disabled={!valid || catat.isPending} className="shrink-0">
        <Scale /> {catat.isPending ? "Menyimpan..." : "Catat berat"}
      </Button>
    </form>
  );
}
