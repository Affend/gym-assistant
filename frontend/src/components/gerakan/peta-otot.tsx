import { cn } from "cn";

import { labelOtot } from "@/lib/gerakan";
import type { OtotGerakan } from "@/lib/types";

/**
 * Peta otot tubuh depan & belakang. Makin besar persen sebuah otot, makin terang warnanya.
 * Bentuk tubuh digambar setengah (sisi kiri) lalu dicerminkan, supaya simetris.
 * viewBox satu tubuh 100×205.
 */
type Bagian = { otot: string; d: string };

const TUBUH_SETENGAH = [
  "M50 32 L43 32 Q34 34 26 37 Q20 40 21 48 L27 54 Q28 80 34 100 L31 114 L50 117 Z",
  "M21 44 Q15 50 15 62 L15 78 L23 79 Q26 66 27 54 Z",
  "M15 80 Q11 96 12 110 L17 111 Q21 96 23 81 Z",
  "M31 112 Q28 132 32 150 L46 150 Q49 132 50 117 Z",
  "M32 152 Q30 172 35 192 L44 192 Q47 172 46 152 Z",
  "M35 193 L44 193 L45 200 L31 200 Q31 196 35 193 Z",
];

const BAHU_SAMPING = "M22 41 Q17 46 18 56 L21.5 56 Q21 48 24 42 Z";
const LENGAN_BAWAH = "M16 81 Q12.5 94 13 107 L16.5 108 Q20 95 22 82 Z";

const DEPAN: Bagian[] = [
  { otot: "trapezius", d: "M44 31 Q36 33 30 36 L42 37 Z" },
  { otot: "bahu_samping", d: BAHU_SAMPING },
  { otot: "bahu_depan", d: "M29 37 Q22 39 21 47 Q22 53 25 55 Q27 46 33 40 Z" },
  { otot: "dada", d: "M49 40 L34 40 Q27 48 28 58 Q37 65 49 62 Z" },
  { otot: "bisep", d: "M25 57 Q19 63 18 76 L23 77 Q26 68 27 59 Z" },
  { otot: "lengan_bawah", d: LENGAN_BAWAH },
  { otot: "perut", d: "M49 65 L42 66 Q41 84 42 102 L49 105 Z" },
  { otot: "perut_samping", d: "M40 68 Q34 72 33 84 Q35 96 40 102 Q38.5 85 40 68 Z" },
  { otot: "paha_depan", d: "M33 117 Q30 132 33 148 L45 148 Q48 132 48 120 Z" },
];

const BELAKANG: Bagian[] = [
  { otot: "trapezius", d: "M50 29 L44 31 Q35 34 29 37 L40 42 L50 50 Z" },
  { otot: "bahu_samping", d: BAHU_SAMPING },
  { otot: "bahu_belakang", d: "M29 37 Q22 39 21 47 Q23 52 26 53 Q28 45 34 40 Z" },
  { otot: "punggung_tengah", d: "M49 52 L41 44 L35 45 Q36 56 42 63 L49 66 Z" },
  { otot: "lats", d: "M34 47 Q27 58 30 72 Q35 86 43 92 L44 70 Q37 64 35 52 Z" },
  { otot: "punggung_bawah", d: "M49 70 L45 70 Q43 87 43 104 L49 106 Z" },
  { otot: "trisep", d: "M23 47 Q18 55 17 72 L22 76 Q25 63 27 52 Z" },
  { otot: "lengan_bawah", d: LENGAN_BAWAH },
  { otot: "bokong", d: "M49 108 L36 106 Q30 114 33 125 Q41 131 49 127 Z" },
  { otot: "paha_belakang", d: "M33 129 Q31 140 33 150 L46 150 Q48 140 48 131 Z" },
  { otot: "betis", d: "M33 155 Q30 165 34 178 L44 178 Q47 165 45 155 Z" },
];

const CERMIN = "translate(100 0) scale(-1 1)";

function Tubuh({ bagian, persen, maks, x }: { bagian: Bagian[]; persen: Map<string, number>; maks: number; x: number }) {
  const setengah = (
    <>
      {TUBUH_SETENGAH.map((d) => (
        <path key={d} d={d} className="fill-muted stroke-border" strokeWidth="0.8" />
      ))}
      {bagian.map((b) => {
        const p = persen.get(b.otot) ?? 0;
        return (
          <path
            key={b.otot}
            d={b.d}
            className={p ? "fill-neon stroke-neon" : "fill-foreground/6 stroke-foreground/10"}
            fillOpacity={p ? 0.28 + (0.72 * p) / maks : undefined}
            strokeWidth="0.6"
          >
            <title>{p ? `${labelOtot(b.otot)} ${p}%` : labelOtot(b.otot)}</title>
          </path>
        );
      })}
    </>
  );
  return (
    <g transform={`translate(${x} 0)`}>
      <ellipse cx="50" cy="16" rx="9.5" ry="11.5" className="fill-muted stroke-border" strokeWidth="0.8" />
      <path d="M45 26h10v8h-10z" className="fill-muted" />
      {setengah}
      <g transform={CERMIN}>{setengah}</g>
    </g>
  );
}

export function PetaOtot({ otot, className }: { otot: OtotGerakan[]; className?: string }) {
  const persen = new Map(otot.map((o) => [o.otot, o.persen]));
  const maks = Math.max(1, ...otot.map((o) => o.persen));
  const ringkas = otot.map((o) => `${labelOtot(o.otot)} ${o.persen}%`).join(", ");
  return (
    <svg
      viewBox="0 0 220 218"
      className={cn("w-full", className)}
      role="img"
      aria-label={`Peta otot yang bekerja: ${ringkas || "tidak ada data"}`}
    >
      <Tubuh bagian={DEPAN} persen={persen} maks={maks} x={0} />
      <Tubuh bagian={BELAKANG} persen={persen} maks={maks} x={120} />
      <text x="50" y="214" textAnchor="middle" className="fill-muted-foreground font-mono text-[9px]">
        DEPAN
      </text>
      <text x="170" y="214" textAnchor="middle" className="fill-muted-foreground font-mono text-[9px]">
        BELAKANG
      </text>
    </svg>
  );
}

/** Daftar otot + batang persen, otot terbesar dulu. */
export function DaftarOtot({ otot, className }: { otot: OtotGerakan[]; className?: string }) {
  const maks = Math.max(1, ...otot.map((o) => o.persen));
  return (
    <ul className={cn("space-y-2.5", className)}>
      {otot.map((o, i) => (
        <li key={o.otot}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className={cn(i === 0 ? "font-semibold text-foreground" : "text-foreground/85")}>
              {labelOtot(o.otot)}
              {i === 0 && <span className="sys-text ml-2 text-[10px] text-neon uppercase">utama</span>}
            </span>
            <span className="sys-text text-xs text-muted-foreground tabular-nums">{o.persen}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-neon shadow-[0_0_8px_-1px_var(--neon)]"
              style={{ width: `${o.persen}%`, opacity: 0.4 + (0.6 * o.persen) / maks }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
