"use client";

import { cn } from "cn";
import { useEffect, useRef, useState } from "react";

import type { Peraga, Sorotan } from "@/lib/peraga/mesin";
import { GERAKAN_3D, SUDUT_3D, type Sudut3D } from "@/lib/peraga3d/gerakan";
import { buatPanggung, type Panggung } from "@/lib/peraga3d/panggung";

/** Peraga 3D: diputar dengan digeser, atau lewat tombol sudut pandang. Dimuat hanya saat dibuka. */
export default function Peraga3D({ nama, p: peraga, waktu, sorot }: { nama: string; p: Peraga; waktu: number; sorot: Sorotan }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const panggung = useRef<Panggung | null>(null);
  const waktuKini = useRef(waktu);
  const [gagal, setGagal] = useState(false);
  const kunciSorot = JSON.stringify(sorot);

  useEffect(() => {
    const el = canvas.current;
    const wadah = el?.parentElement;
    if (!el || !wadah) return;
    const css = getComputedStyle(document.documentElement);
    const w = (n: string) => css.getPropertyValue(`--peraga-${n}`).trim();
    let p: Panggung;
    try {
      p = buatPanggung(
        el,
        peraga,
        GERAKAN_3D[nama],
        {
          latar: w("latar"),
          tubuh: w("tubuh"),
          rambut: w("rambut"),
          sorot: w("sorot"),
          bantu: w("bantu"),
          alat: w("alat"),
        },
      );
    } catch {
      queueMicrotask(() => setGagal(true));
      return;
    }
    panggung.current = p;
    p.sorot(JSON.parse(kunciSorot) as Sorotan);
    p.perbarui(waktuKini.current);
    const ro = new ResizeObserver(() => p.ukuran(wadah.clientWidth, wadah.clientHeight));
    ro.observe(wadah);
    return () => {
      ro.disconnect();
      panggung.current = null;
      p.buang();
    };
  }, [nama, peraga, kunciSorot]);

  useEffect(() => {
    waktuKini.current = waktu;
    panggung.current?.perbarui(waktu);
  }, [waktu]);

  if (gagal) {
    return (
      <p className="grid aspect-4/3 w-full place-items-center p-6 text-center text-sm text-muted-foreground">
        Browser ini tidak bisa menampilkan 3D. Pakai tampilan 2D saja.
      </p>
    );
  }
  return (
    <div>
      <div className="relative aspect-4/3 w-full">
        <canvas
          ref={canvas}
          role="img"
          aria-label={`Peraga 3D ${nama}, geser untuk memutar`}
          className="absolute inset-0 size-full cursor-grab active:cursor-grabbing"
        />
        <span className="pointer-events-none absolute top-3 left-3 text-[11px] text-muted-foreground">Geser untuk memutar</span>
      </div>
      <div className="grid grid-cols-5 border-t border-border" role="group" aria-label="Sudut pandang">
        {(Object.keys(SUDUT_3D) as Sudut3D[]).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => panggung.current?.lihat(s)}
            className={cn(
              "h-10 border-l border-border text-[11px] font-medium text-muted-foreground transition-colors first:border-l-0 sm:text-xs",
              "hover:bg-muted hover:text-foreground",
            )}
          >
            {SUDUT_3D[s].label}
          </button>
        ))}
      </div>
    </div>
  );
}
