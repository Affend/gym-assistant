"use client";

import { AlertTriangle, ArrowLeft, Camera, MessageCircleQuestion } from "lucide-react";

import { IlustrasiAlat } from "@/components/gerakan/ilustrasi-alat";
import { DaftarOtot, PetaOtot } from "@/components/gerakan/peta-otot";
import { didukungKamera } from "@/components/kamera";
import { SystemPanel } from "@/components/system/panel";
import { Button } from "@/components/ui/button";
import { buddy } from "@/lib/buddy";
import { namaSplit } from "@/lib/format";
import { labelAlat, labelOtot, ototUtama, pecahTeknik } from "@/lib/gerakan";
import type { Gerakan } from "@/lib/types";

function Lencana({ children, terang }: { children: React.ReactNode; terang?: boolean }) {
  return (
    <span
      className={
        terang
          ? "sys-text rounded-full border border-neon/50 bg-neon/15 px-2.5 py-0.5 text-[11px] text-neon"
          : "sys-text rounded-full border border-border bg-card/60 px-2.5 py-0.5 text-[11px] text-muted-foreground"
      }
    >
      {children}
    </span>
  );
}

export function DetailGerakan({
  g,
  semua,
  onKembali,
  onPilih,
  onKamera,
}: {
  g: Gerakan;
  semua: Gerakan[];
  onKembali: () => void;
  onPilih: (id: number) => void;
  onKamera: () => void;
}) {
  const teknik = g.teknik ? pecahTeknik(g.teknik) : null;
  const utama = ototUtama(g);
  const serupa = semua.filter((x) => x.id !== g.id && utama && ototUtama(x) === utama).slice(0, 4);

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" className="-ml-2" onClick={onKembali}>
        <ArrowLeft /> Semua gerakan
      </Button>

      <SystemPanel>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="grid h-32 shrink-0 place-items-center rounded-2xl border border-neon/25 bg-linear-to-br from-neon/10 to-violet/15 sm:w-52">
            <IlustrasiAlat alat={g.alat} className="h-24 w-36" judul={`Ilustrasi alat: ${labelAlat(g.alat)}`} />
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <p className="sys-label">{namaSplit(g.kategori)}</p>
              <h1 className="mt-0.5 text-2xl font-bold tracking-tight sm:text-3xl">{g.nama}</h1>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Lencana terang>{labelAlat(g.alat)}</Lencana>
              <Lencana>
                {g.set} × {g.rep}
              </Lencana>
              <Lencana>{g.utama ? "Ada di program" : "Variasi"}</Lencana>
            </div>
            <div className="flex flex-wrap gap-2">
              {didukungKamera(g.nama) && (
                <Button className="font-semibold" onClick={onKamera}>
                  <Camera /> Cek form pakai kamera
                </Button>
              )}
              <Button
                variant="secondary"
                onClick={() => buddy.tanya(`Jelasin cara ${g.nama} yang benar dan otot apa aja yang kena.`)}
              >
                <MessageCircleQuestion /> Tanya Buddy
              </Button>
            </div>
          </div>
        </div>
      </SystemPanel>

      {g.otot.length > 0 && (
        <SystemPanel judul="Otot yang bekerja">
          <div className="grid items-center gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <PetaOtot otot={g.otot} className="mx-auto max-w-72" />
            <div>
              <DaftarOtot otot={g.otot} />
              <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                Persentase adalah perkiraan peran tiap otot (penggerak utama, pembantu, penstabil) — bukan hasil ukur
                alat, dan bisa berubah sedikit tergantung variasi teknikmu.
              </p>
            </div>
          </div>
        </SystemPanel>
      )}

      {teknik && (
        <SystemPanel judul="Teknik yang benar">
          <p className="text-[15px] leading-relaxed font-medium">{teknik.inti}</p>
          <ol className="mt-4 space-y-3">
            {teknik.langkah.map((l, i) => (
              <li key={l} className="flex gap-3 text-sm leading-relaxed text-foreground/90">
                <span className="sys-text grid size-6 shrink-0 place-items-center rounded-full border border-neon/40 bg-neon/10 text-[11px] text-neon">
                  {i + 1}
                </span>
                <span className="pt-0.5">{l}</span>
              </li>
            ))}
          </ol>
          {teknik.kesalahan.length > 0 && (
            <div className="mt-5 rounded-xl border border-gold/35 bg-gold/8 p-4">
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-gold">
                <AlertTriangle className="size-4" /> Kesalahan umum
              </p>
              <ul className="space-y-1.5 text-sm text-foreground/90">
                {teknik.kesalahan.map((k) => (
                  <li key={k} className="flex gap-2">
                    <span className="text-gold">×</span>
                    {k}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </SystemPanel>
      )}

      {serupa.length > 0 && utama && (
        <SystemPanel judul={`Gerakan lain untuk ${labelOtot(utama).toLowerCase()}`}>
          <ul className="grid gap-2 sm:grid-cols-2">
            {serupa.map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  onClick={() => onPilih(x.id)}
                  className="flex w-full items-center gap-3 rounded-xl border border-border bg-card/50 p-2.5 text-left transition-colors hover:border-neon/40 hover:bg-neon/5"
                >
                  <IlustrasiAlat alat={x.alat} className="h-9 w-14 shrink-0" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{x.nama}</span>
                    <span className="sys-text block text-[11px] text-muted-foreground">
                      {labelAlat(x.alat)} · {x.otot[0]?.persen}% {labelOtot(utama).toLowerCase()}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </SystemPanel>
      )}
    </div>
  );
}
