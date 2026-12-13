"use client";

import { cn } from "cn";
import { Check, Dumbbell, PlayCircle, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { DialogCaraGerakan } from "@/components/gerakan/cara-gerakan";
import { PeragaDiam, punyaPeraga } from "@/components/gerakan/peraga";
import { BarXp } from "@/components/system/stats";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fmtAngka, LABEL_TIPE_QUEST, sisaWaktu } from "@/lib/format";
import { useDaftarGerakan, useLaporQuest } from "@/lib/queries";
import type { Gerakan, Progres, Quest, Tugas } from "@/lib/types";

const WARNA_TIPE: Record<string, string> = {
  daily: "var(--neon)",
  penalti: "var(--destructive)",
  ujian_rank: "var(--gold)",
};

const STATUS: Record<string, { label: string; kelas: string }> = {
  aktif: { label: "Aktif", kelas: "text-neon" },
  selesai: { label: "Selesai", kelas: "text-chart-3" },
  gagal: { label: "Gagal", kelas: "text-destructive" },
  kadaluarsa: { label: "Kadaluarsa", kelas: "text-muted-foreground" },
};

// Langkah input & batas lapor per satuan (sama dengan BATAS_LAPOR di backend).
const LAPOR: Record<string, { step: number; maks: number }> = {
  menit: { step: 1, maks: 600 },
  langkah: { step: 100, maks: 100_000 },
  jam: { step: 0.5, maks: 24 },
};

export function targetTugas(t: Tugas) {
  if (t.target_set) return `${t.target_set} set × ${t.target_rep}`;
  return `${fmtAngka(t.target ?? 0)} ${t.satuan ?? ""}`.trim();
}

function nilaiProgres(t: Tugas, p: Progres) {
  const satuan = t.target_set ? "set" : (t.satuan ?? "");
  return `${fmtAngka(p.nilai)}/${fmtAngka(p.target)} ${satuan}`.trim();
}

function LaporTugas({ quest, indeks, tugas }: { quest: Quest; indeks: number; tugas: Tugas }) {
  const [nilai, setNilai] = useState("");
  const lapor = useLaporQuest();
  const aturan = LAPOR[tugas.satuan ?? ""] ?? { step: 1, maks: 100_000 };
  const angka = Number(nilai);
  const valid = nilai !== "" && Number.isFinite(angka) && angka >= 0 && angka <= aturan.maks;

  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        lapor.mutate(
          { id: quest.id, tugas: indeks, nilai: angka },
          { onSuccess: () => setNilai(""), onError: (err) => toast.error(err.message) },
        );
      }}
    >
      <Input
        type="number"
        inputMode="decimal"
        min={0}
        max={aturan.maks}
        step={aturan.step}
        placeholder={String(tugas.target ?? "")}
        aria-label={`Lapor ${tugas.nama} (${tugas.satuan})`}
        value={nilai}
        onChange={(e) => setNilai(e.target.value)}
        className="h-8 w-28"
      />
      <Button type="submit" size="sm" variant="secondary" disabled={!valid || lapor.isPending}>
        Lapor
      </Button>
    </form>
  );
}

export function QuestCard({ quest, kini }: { quest: Quest; kini: number }) {
  const warna = WARNA_TIPE[quest.tipe] ?? "var(--neon)";
  const status = STATUS[quest.status] ?? STATUS.aktif;
  const aktif = quest.status === "aktif";
  // Tugas latihan dicocokkan ke katalog supaya ada peraga "cara melakukan".
  const katalog = useDaftarGerakan();
  const gerakanTugas = (t: Tugas) =>
    t.exercise_id != null ? katalog.data?.find((g) => g.id === t.exercise_id) : undefined;
  const [cara, setCara] = useState<Gerakan | null>(null);

  return (
    <article
      className={cn("sys-panel space-y-4 p-5", !aktif && "opacity-80")}
      style={{ borderLeft: `3px solid ${warna}` }}
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <span className="sys-label flex items-center gap-1.5" style={{ color: warna }}>
          {quest.dibuat_ai && <Sparkles className="size-3" aria-label="Disusun AI" />}
          {LABEL_TIPE_QUEST[quest.tipe] ?? quest.tipe}
        </span>
        <span className="sys-text text-xs">
          <span className={status.kelas}>{status.label}</span>
          {aktif && quest.berakhir_at && (
            <span className="text-muted-foreground"> · {sisaWaktu(quest.berakhir_at, kini)}</span>
          )}
          <span className="ml-2 text-gold">+{quest.xp_reward} XP</span>
        </span>
      </header>

      <div>
        <h3 className="text-base font-semibold">{quest.judul}</h3>
        {quest.deskripsi && <p className="mt-1 text-sm text-muted-foreground">{quest.deskripsi}</p>}
      </div>

      <div className="space-y-1">
        <BarXp persen={quest.persen} />
        <p className="sys-text text-right text-[11px] text-muted-foreground">{fmtAngka(quest.persen)}%</p>
      </div>

      <ul className="space-y-3">
        {quest.tugas.map((t, i) => {
          const p = quest.progres[i];
          const g = gerakanTugas(t);
          const adaCara = g && punyaPeraga(g.nama);
          return (
            <li key={`${t.nama}-${i}`} className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={cn(
                      "grid size-5 shrink-0 place-items-center rounded-sm border",
                      p?.tuntas ? "border-chart-3 bg-chart-3/20 text-chart-3" : "border-input",
                    )}
                  >
                    {p?.tuntas && <Check className="size-3.5" />}
                  </span>
                  {adaCara && (
                    <button
                      type="button"
                      onClick={() => setCara(g)}
                      className="block w-14 shrink-0 overflow-hidden rounded-sm border border-border bg-(--peraga-latar) transition-colors hover:border-muted-foreground"
                      aria-label={`Lihat cara ${g.nama}`}
                    >
                      <PeragaDiam nama={g.nama} otot={g.otot} className="block aspect-4/3 w-full" />
                    </button>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm">{t.nama}</p>
                    <p className="sys-text text-[11px] text-muted-foreground">
                      {targetTugas(t)}
                      {adaCara && (
                        <>
                          {" · "}
                          <button
                            type="button"
                            onClick={() => setCara(g)}
                            className="inline-flex items-center gap-1 font-medium text-neon hover:underline"
                          >
                            <PlayCircle className="size-3" /> Lihat cara
                          </button>
                        </>
                      )}
                    </p>
                  </div>
                </div>
                {p && (
                  <span className={cn("sys-text shrink-0 text-xs", p.tuntas ? "text-chart-3" : "text-foreground")}>
                    {nilaiProgres(t, p)}
                  </span>
                )}
              </div>
              {aktif && quest.jenis === "recovery" && !p?.tuntas && (
                <div className="pl-7">
                  <LaporTugas quest={quest} indeks={i} tugas={t} />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {aktif && quest.jenis !== "recovery" && (
        <Link href="/latihan" className={cn(buttonVariants(), "h-9 w-full font-semibold")}>
          <Dumbbell /> Catat latihan
        </Link>
      )}

      {cara && <DialogCaraGerakan g={cara} onTutup={() => setCara(null)} />}
    </article>
  );
}
