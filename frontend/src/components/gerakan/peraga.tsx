"use client";

import { cn } from "cn";
import { Pause, Play } from "lucide-react";
import { useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

import { labelOtot } from "@/lib/gerakan";
import { peragaUntuk } from "@/lib/peraga/data";
import {
  adegan,
  bingkai,
  bisaDisorot,
  durasi,
  keadaanDi,
  jalurLekuk,
  langkahSampul,
  waktuLangkah,
  type Bentuk,
  type Peraga,
  type Pose,
  type Sorotan,
  type Warna,
} from "@/lib/peraga/mesin";
import { punya3D } from "@/lib/peraga3d/gerakan";
import type { OtotGerakan } from "@/lib/types";

// three.js baru diunduh saat tombol 3D ditekan.
const Peraga3D = dynamic(() => import("./peraga-3d"), {
  ssr: false,
  loading: () => (
    <div className="grid aspect-4/3 w-full animate-pulse place-items-center text-sm text-muted-foreground">Memuat 3D...</div>
  ),
});

/**
 * Peraga gerakan: manekin 2D beranimasi (dibuat sendiri dari pose kunci, bukan video/foto).
 * Warna mengikuti variabel --peraga-* di globals.css.
 */

const WARNA: Record<Warna, string> = {
  tubuh: "var(--peraga-tubuh)",
  tubuhJauh: "var(--peraga-tubuh-jauh)",
  otot: "var(--peraga-otot)",
  ototJauh: "var(--peraga-otot-jauh)",
  garisTubuh: "var(--peraga-garis-tubuh)",
  rambut: "var(--peraga-rambut)",
  sorot: "var(--peraga-sorot)",
  sorotJauh: "var(--peraga-sorot-jauh)",
  bantu: "var(--peraga-bantu)",
  bantuJauh: "var(--peraga-bantu-jauh)",
  alat: "var(--peraga-alat)",
  alatIsi: "var(--peraga-alat-isi)",
  alatGelap: "var(--peraga-alat-gelap)",
  kabel: "var(--peraga-kabel)",
  lantai: "var(--peraga-lantai)",
};

type Kotak = [number, number, number, number];
const BINGKAI = new Map<string, Kotak>();
function bingkaiUntuk(nama: string, p: Peraga): Kotak {
  let b = BINGKAI.get(nama);
  if (!b) {
    b = bingkai(p);
    BINGKAI.set(nama, b);
  }
  return b;
}

/** Otot yang diwarnai di manekin: penggerak utama (≥ 20%) terang, otot bantu (≥ 5%) lebih redup. */
export function ototSorot(otot: OtotGerakan[]): Sorotan {
  const bisa = otot.filter((o) => bisaDisorot(o.otot));
  const besar = bisa.filter((o) => o.persen >= 20);
  const utama = (besar.length ? besar : bisa.slice(0, 1)).map((o) => o.otot);
  return { utama, bantu: bisa.filter((o) => o.persen >= 5 && !utama.includes(o.otot)).map((o) => o.otot) };
}

export const punyaPeraga = (nama: string) => peragaUntuk(nama) !== null;

const f = (n: number) => Math.round(n * 10) / 10;
const titik = (p: [number, number][]) => p.map((q) => `${f(q[0])},${f(q[1])}`).join(" ");

function Gambar({ bentuk }: { bentuk: Bentuk[] }) {
  return bentuk.map((b, i) => {
    switch (b.t) {
      case "garis":
        return (
          <line
            key={i}
            x1={f(b.a[0])}
            y1={f(b.a[1])}
            x2={f(b.b[0])}
            y2={f(b.b[1])}
            stroke={WARNA[b.warna]}
            strokeWidth={b.w}
            strokeLinecap="round"
          />
        );
      case "bulat":
        return (
          <circle
            key={i}
            cx={f(b.c[0])}
            cy={f(b.c[1])}
            r={f(b.r)}
            fill={b.isi ? WARNA[b.isi] : "none"}
            fillOpacity={b.tembus}
            stroke={b.garis ? WARNA[b.garis] : undefined}
            strokeWidth={b.w}
          />
        );
      case "poli":
        return (
          <polygon
            key={i}
            points={titik(b.p)}
            fill={WARNA[b.isi]}
            stroke={b.garis ? WARNA[b.garis] : undefined}
            strokeWidth={b.w}
            strokeLinejoin="round"
          />
        );
      case "lekuk":
        return (
          <path
            key={i}
            d={jalurLekuk(b.p)}
            fill={WARNA[b.isi]}
            stroke={b.garis ? WARNA[b.garis] : undefined}
            strokeWidth={b.w}
            strokeLinejoin="round"
          />
        );
      case "kurva":
        return (
          <path
            key={i}
            d={`M${f(b.a[0])} ${f(b.a[1])}Q${f(b.k[0])} ${f(b.k[1])} ${f(b.b[0])} ${f(b.b[1])}`}
            fill="none"
            stroke={WARNA[b.warna]}
            strokeWidth={b.w}
            strokeLinecap="round"
          />
        );
    }
  });
}

function Svg({
  nama,
  p,
  pose,
  sorot,
  judul,
  className,
}: {
  nama: string;
  p: Peraga;
  pose: Pose;
  sorot: Sorotan;
  judul?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox={bingkaiUntuk(nama, p).map(f).join(" ")}
      className={className}
      role={judul ? "img" : undefined}
      aria-label={judul}
      aria-hidden={judul ? undefined : true}
    >
      <Gambar bentuk={adegan(p, pose, sorot)} />
    </svg>
  );
}

const poseLangkah = (p: Peraga, i: number) => keadaanDi(p, waktuLangkah(p, i)).pose;

/** Gambar diam satu fase gerakan (bawaan: pose sampul). */
export function PeragaDiam({
  nama,
  otot = [],
  langkah,
  className,
  judul,
}: {
  nama: string;
  otot?: OtotGerakan[];
  langkah?: number;
  className?: string;
  judul?: string;
}) {
  const p = peragaUntuk(nama);
  if (!p) return null;
  return (
    <Svg
      nama={nama}
      p={p}
      pose={poseLangkah(p, langkah ?? langkahSampul(p))}
      sorot={ototSorot(otot)}
      judul={judul}
      className={className}
    />
  );
}

/** Jam animasi berbasis requestAnimationFrame; berhenti saat `jalan` false. */
function useJam(total: number, jalan: boolean, kecepatan: number) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!jalan) return;
    let id = 0;
    let lalu = performance.now();
    const tik = (kini: number) => {
      const dt = Math.min(0.1, (kini - lalu) / 1000);
      lalu = kini;
      setT((x) => (x + dt * kecepatan) % total);
      id = requestAnimationFrame(tik);
    };
    id = requestAnimationFrame(tik);
    return () => cancelAnimationFrame(id);
  }, [jalan, kecepatan, total]);
  return [t, setT] as const;
}

/** true selama elemen terlihat di layar (animasi di luar layar tidak perlu jalan). */
function useTerlihat<T extends Element>() {
  const ref = useRef<T>(null);
  const [terlihat, setTerlihat] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setTerlihat(e.isIntersecting), { rootMargin: "80px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, terlihat] as const;
}

/** Kelompok langkah berlabel sama yang berurutan (siklus lari/kayuh punya banyak pose, satu label). */
function fase(p: Peraga) {
  const hasil: { mulai: number; label: string }[] = [];
  p.langkah.forEach((l, i) => {
    if (!hasil.some((h) => h.label === l.label)) hasil.push({ mulai: i, label: l.label });
  });
  return hasil;
}

/** Arti warna di manekin: otot utama dan otot bantu. */
function KeteranganOtot({ sorot }: { sorot: Sorotan }) {
  const baris = [
    { judul: "Otot utama", otot: sorot.utama, warna: "bg-(--peraga-sorot)" },
    { judul: "Otot bantu", otot: sorot.bantu ?? [], warna: "bg-(--peraga-bantu)" },
  ].filter((b) => b.otot.length > 0);
  if (!baris.length) return null;
  return (
    <dl className="space-y-1 text-xs">
      {baris.map((b) => (
        <div key={b.judul} className="flex gap-2">
          <dt className="flex shrink-0 items-center gap-1.5 self-start text-muted-foreground">
            <span className={cn("size-2.5 rounded-full", b.warna)} aria-hidden />
            {b.judul}
          </dt>
          <dd>{b.otot.map(labelOtot).join(", ")}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Pemutar peraga lengkap: animasi berulang, tombol putar/jeda & kecepatan, keterangan fase yang
 * sedang tampil, dan deret gambar diam tiap fase (bisa diklik untuk berhenti di fase itu).
 */
export function PeragaGerakan({
  nama,
  otot = [],
  className,
}: {
  nama: string;
  otot?: OtotGerakan[];
  className?: string;
}) {
  const p = peragaUntuk(nama);
  const kurangiGerak = useReducedMotion();
  const [pilihan, setPilihan] = useState<boolean | null>(null);
  const [lambat, setLambat] = useState(false);
  const [tigaD, setTigaD] = useState(false);
  const [ref, terlihat] = useTerlihat<HTMLDivElement>();
  const main = pilihan ?? !kurangiGerak;
  const total = p ? durasi(p) : 1;
  const [t, setT] = useJam(total, Boolean(p) && main && terlihat, lambat ? 0.5 : 1);

  if (!p) return null;
  const sorot = ototSorot(otot);
  const { pose, langkah } = keadaanDi(p, t);
  const daftarFase = fase(p);
  const faseKini = daftarFase.findIndex((d) => d.label === p.langkah[langkah].label);

  return (
    <figure className={cn("space-y-3", className)}>
      {punya3D(nama) && (
        <div className="flex w-fit rounded-sm border border-border p-0.5" role="group" aria-label="Tampilan peraga">
          {[false, true].map((x) => (
            <button
              key={String(x)}
              type="button"
              aria-pressed={tigaD === x}
              onClick={() => setTigaD(x)}
              className={cn(
                "h-8 rounded-[2px] px-4 text-xs font-semibold transition-colors",
                tigaD === x ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {x ? "3D" : "2D"}
            </button>
          ))}
        </div>
      )}
      <div ref={ref} className="relative overflow-hidden rounded-md border border-border bg-(--peraga-latar)">
        {tigaD ? (
          <Peraga3D nama={nama} p={p} waktu={t} sorot={sorot} />
        ) : (
          <Svg
            nama={nama}
            p={p}
            pose={pose}
            sorot={sorot}
            judul={`Peraga gerakan ${nama}`}
            className="block aspect-4/3 w-full"
          />
        )}
        {p.catatan && !tigaD && (
          <span className="absolute top-2 left-2 rounded-sm bg-background/75 px-2 py-0.5 text-[11px] text-muted-foreground">
            {p.catatan}
          </span>
        )}
        <div className={cn("absolute right-2 flex gap-1", tigaD ? "top-2" : "bottom-2")}>
          <button
            type="button"
            onClick={() => setLambat((x) => !x)}
            aria-pressed={lambat}
            className={cn(
              "h-8 rounded-sm border px-2 text-xs font-medium tabular-nums transition-colors",
              lambat
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background/80 text-muted-foreground hover:text-foreground",
            )}
            title="Putar pelan"
          >
            0,5×
          </button>
          <button
            type="button"
            onClick={() => setPilihan(!main)}
            className="grid size-8 place-items-center rounded-sm border border-border bg-background/80 text-foreground transition-colors hover:bg-muted"
            aria-label={main ? "Jeda animasi" : "Putar animasi"}
          >
            {main ? <Pause className="size-4" /> : <Play className="size-4" />}
          </button>
        </div>
      </div>

      <figcaption className="flex min-h-10 gap-2.5 text-sm leading-snug" aria-live={main ? "off" : "polite"}>
        <span className="mt-px grid h-5 min-w-5 shrink-0 place-items-center rounded-sm bg-primary px-1 text-[11px] font-semibold text-primary-foreground tabular-nums">
          {faseKini + 1}
        </span>
        <span>{p.langkah[langkah].label}</span>
      </figcaption>

      <KeteranganOtot sorot={sorot} />

      {daftarFase.length > 1 && (
        <ol className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-1.5" aria-label="Fase gerakan">
          {daftarFase.map((d, i) => (
            <li key={d.label}>
              <button
                type="button"
                onClick={() => {
                  setPilihan(false);
                  setT(waktuLangkah(p, d.mulai));
                }}
                className={cn(
                  "relative block w-full overflow-hidden rounded-sm border bg-(--peraga-latar) transition-colors",
                  i === faseKini ? "border-primary" : "border-border hover:border-muted-foreground",
                )}
                aria-label={`Fase ${i + 1}: ${d.label}`}
                title={d.label}
              >
                <Svg nama={nama} p={p} pose={poseLangkah(p, d.mulai)} sorot={sorot} className="block aspect-4/3 w-full" />
                <span className="absolute top-0.5 left-1 text-[10px] font-semibold text-muted-foreground tabular-nums">
                  {i + 1}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </figure>
  );
}

/** Gambar kartu: diam di pose sampul, beranimasi saat kartu disorot/difokus (`aktif`). */
export function PeragaKartu({
  nama,
  otot = [],
  aktif,
  className,
}: {
  nama: string;
  otot?: OtotGerakan[];
  aktif: boolean;
  className?: string;
}) {
  const p = peragaUntuk(nama);
  const kurangiGerak = useReducedMotion();
  const jalan = Boolean(p) && aktif && !kurangiGerak;
  const awal = p ? waktuLangkah(p, langkahSampul(p)) : 0;
  const [t] = useJam(p ? durasi(p) : 1, jalan, 1);
  if (!p) return null;
  const pose = jalan ? keadaanDi(p, (awal + t) % durasi(p)).pose : poseLangkah(p, langkahSampul(p));
  return <Svg nama={nama} p={p} pose={pose} sorot={ototSorot(otot)} className={className} />;
}
