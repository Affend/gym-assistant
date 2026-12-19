"use client";

import { AlertTriangle, ArrowLeft, Camera, MessageCircleQuestion } from "lucide-react";

import { IlustrasiAlat } from "@/components/gerakan/ilustrasi-alat";
import { PeragaDiam, PeragaGerakan, punyaPeraga } from "@/components/gerakan/peraga";
import { DaftarOtot, PetaOtot } from "@/components/gerakan/peta-otot";
import { didukungKamera } from "@/components/kamera";
import { SystemPanel } from "@/components/system/panel";
import { Button } from "@/components/ui/button";
import { buddy } from "@/lib/buddy";
import { namaSplit } from "@/lib/format";
import { gayaVariasi, labelAlat, labelOtot, ototUtama, pecahTeknik, variasiDari } from "@/lib/gerakan";
import type { Gerakan } from "@/lib/types";

function Lencana({ children, terang }: { children: React.ReactNode; terang?: boolean }) {
  return (
    <span
      className={
        terang
          ? "rounded-sm bg-primary/15 px-2 py-0.5 text-xs font-medium text-neon"
          : "rounded-sm bg-muted px-2 py-0.5 text-xs text-muted-foreground tabular-nums"
      }
    >
      {children}
    </span>
  );
}

function KartuGerakan({ g, sub, onPilih }: { g: Gerakan; sub: string; onPilih: (id: number) => void }) {
  return (
    <button
      type="button"
      onClick={() => onPilih(g.id)}
      className="tekan flex w-full items-center gap-3 rounded-xl border border-border bg-card p-2 text-left transition-colors hover:border-muted-foreground/70 hover:bg-muted/40"
    >
      <span className="block w-16 shrink-0 overflow-hidden rounded-lg bg-(--peraga-latar)">
        {punyaPeraga(g.nama) ? (
          <PeragaDiam nama={g.nama} otot={g.otot} className="block aspect-4/3 w-full" />
        ) : (
          <IlustrasiAlat alat={g.alat} className="aspect-4/3 w-full text-muted-foreground" />
        )}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{g.nama}</span>
        <span className="block text-[11px] text-muted-foreground tabular-nums">{sub}</span>
      </span>
    </button>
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
  const variasi = variasiDari(g.nama).flatMap((v) => {
    const x = semua.find((s) => s.nama === v.nama);
    return x ? [{ ...v, g: x }] : [];
  });
  const gaya = gayaVariasi(g.nama);
  const serupa = semua
    .filter((x) => x.id !== g.id && utama && ototUtama(x) === utama && !variasi.some((v) => v.g.id === x.id))
    .slice(0, 4);
  const adaPeraga = punyaPeraga(g.nama);

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" className="-ml-2" onClick={onKembali}>
        <ArrowLeft /> Semua gerakan
      </Button>

      <SystemPanel>
        <div className="grid gap-6 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:items-start">
          {adaPeraga ? (
            <PeragaGerakan nama={g.nama} otot={g.otot} />
          ) : (
            <div className="grid aspect-4/3 place-items-center rounded-md border border-border bg-(--peraga-latar) text-muted-foreground">
              <IlustrasiAlat alat={g.alat} className="h-24 w-36" judul={`Ilustrasi alat: ${labelAlat(g.alat)}`} />
            </div>
          )}
          <div className="min-w-0 space-y-4">
            <div>
              <p className="sys-label">{namaSplit(g.kategori)}</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{g.nama}</h1>
              {gaya && <p className="mt-1 text-sm text-muted-foreground">{gaya}</p>}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Lencana terang>{labelAlat(g.alat)}</Lencana>
              <Lencana>
                {g.set} × {g.rep}
              </Lencana>
              <Lencana>{g.utama ? "Ada di program" : "Variasi"}</Lencana>
            </div>
            {adaPeraga && (
              <p className="text-sm leading-relaxed text-muted-foreground">
                Bagian tubuh berwarna biru pada peraga adalah otot utama yang bekerja. Klik gambar fase untuk berhenti
                di posisi itu, atau putar pelan dengan tombol 0,5×.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {didukungKamera(g.nama) && (
                <Button onClick={onKamera}>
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

      {variasi.length > 0 && (
        <SystemPanel judul="Variasi gerakan ini">
          <ul className="grid gap-2 sm:grid-cols-2">
            {variasi.map((v) => (
              <li key={v.g.id}>
                <KartuGerakan g={v.g} sub={v.ket} onPilih={onPilih} />
              </li>
            ))}
          </ul>
        </SystemPanel>
      )}

      {teknik && (
        <SystemPanel judul="Teknik yang benar">
          <p className="text-[15px] leading-relaxed font-medium">{teknik.inti}</p>
          <ol className="mt-4 space-y-3">
            {teknik.langkah.map((l, i) => (
              <li key={l} className="flex gap-3 text-sm leading-relaxed text-foreground/90">
                <span className="grid size-6 shrink-0 place-items-center rounded-sm bg-muted text-xs font-semibold tabular-nums">
                  {i + 1}
                </span>
                <span className="pt-0.5">{l}</span>
              </li>
            ))}
          </ol>
          {teknik.kesalahan.length > 0 && (
            <div className="mt-5 border-l-2 border-gold bg-gold/8 p-4">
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

      {serupa.length > 0 && utama && (
        <SystemPanel judul={`Gerakan lain untuk ${labelOtot(utama).toLowerCase()}`}>
          <ul className="grid gap-2 sm:grid-cols-2">
            {serupa.map((x) => (
              <li key={x.id}>
                <KartuGerakan
                  g={x}
                  sub={`${labelAlat(x.alat)} · ${x.otot[0]?.persen}% ${labelOtot(utama).toLowerCase()}`}
                  onPilih={onPilih}
                />
              </li>
            ))}
          </ul>
        </SystemPanel>
      )}
    </div>
  );
}
