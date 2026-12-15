/**
 * Bentuk tubuh manekin: kontur tiap ruas dan letak tiap otot, untuk tampak samping, depan, belakang.
 *
 * Semua titik ditulis di koordinat ruas [f, o]: f = posisi sepanjang ruas (0 = pangkal, 1 = ujung),
 * o = jarak tegak lurus dari sumbu ruas (satuan gambar).
 * - Tampak samping: o positif = sisi depan tubuh (dada, bisep, paha depan), negatif = belakang.
 * - Tampak depan/belakang: o positif = sisi luar (menjauhi garis tengah tubuh).
 */

export type JenisRuas = "badan" | "lenganAtas" | "lenganBawah" | "paha" | "betis";
export type Sudut = "samping" | "depan" | "belakang";
export type TitikRuas = [number, number];
export type Otot = { otot: string; p: TitikRuas[] };
type Bagian = { kontur: TitikRuas[]; otot: Otot[] };

const o = (otot: string, ...p: TitikRuas[]): Otot => ({ otot, p });

const SAMPING: Record<JenisRuas, Bagian> = {
  badan: {
    kontur: [
      [-0.14, 3], [0, 6], [0.2, 6.1], [0.42, 6.2], [0.6, 8.4], [0.78, 9.6], [0.93, 7.6], [1.06, 3.6],
      [1.1, -2.5], [0.96, -6], [0.75, -7], [0.52, -6], [0.3, -4.8], [0.12, -5.6], [0, -6.5], [-0.12, -4.5],
    ],
    otot: [
      o("lats", [0.42, -5.4], [0.4, -2.4], [0.58, 0.2], [0.78, 0.4], [0.8, -3], [0.64, -6.4]),
      o("punggung_bawah", [0.04, -3], [0.22, -2], [0.4, -2.6], [0.42, -5.2], [0.28, -4.4], [0.1, -5.2]),
      o("punggung_tengah", [0.66, -6.6], [0.8, -3.2], [0.9, -2.6], [0.95, -5.6], [0.8, -6.6]),
      o("trapezius", [0.92, -6], [0.92, -2.8], [1.04, -0.8], [1.22, -0.6], [1.16, -3], [1.03, -4.8]),
      o("perut", [0.04, 5.5], [0.17, 5.7], [0.17, 2.6], [0.05, 2.6]),
      o("perut", [0.2, 5.7], [0.33, 5.6], [0.33, 2.4], [0.2, 2.5]),
      o("perut", [0.36, 5.7], [0.5, 6.5], [0.5, 2.8], [0.36, 2.5]),
      o("perut_samping", [0.08, 1.8], [0.3, 1.6], [0.5, 2], [0.48, 0], [0.34, -1.8], [0.1, -2]),
      o("dada", [0.57, 7.6], [0.7, 8.9], [0.84, 8.5], [0.94, 6.4], [0.92, 2.6], [0.74, 1.6], [0.6, 3.4]),
    ],
  },
  lenganAtas: {
    kontur: [
      [-0.2, 1.5], [-0.08, 4.4], [0.12, 5.4], [0.36, 4.4], [0.6, 5], [0.88, 3.4], [1.03, 2.6],
      [1.05, -2.4], [0.9, -3.4], [0.6, -5], [0.36, -4.5], [0.12, -5.2], [-0.08, -4.2], [-0.2, -1.5],
    ],
    otot: [
      o("bahu_depan", [-0.08, 1.6], [0.02, 4.3], [0.16, 4.7], [0.36, 3], [0.4, 1.4], [0.15, 1.8]),
      o("bahu_samping", [-0.13, 0], [0.02, 1.5], [0.24, 1.4], [0.46, 0.2], [0.24, -1.2], [0.02, -1.4]),
      o("bahu_belakang", [-0.08, -1.6], [0.15, -1.7], [0.4, -1.2], [0.34, -3.1], [0.14, -4.6], [0.02, -4]),
      o("bisep", [0.42, 3.2], [0.6, 4.4], [0.82, 3.3], [0.94, 1.6], [0.7, 0.5], [0.5, 0.8]),
      o("trisep", [0.4, -1.4], [0.65, -0.6], [0.86, -1.4], [0.86, -3], [0.6, -4.4], [0.42, -3.8]),
    ],
  },
  lenganBawah: {
    kontur: [
      [-0.08, 1.8], [0.04, 3.2], [0.24, 4.1], [0.55, 3], [0.88, 2.1], [1.02, 2],
      [1.02, -2], [0.88, -2.1], [0.55, -3], [0.24, -3.9], [0.04, -3], [-0.08, -1.8],
    ],
    otot: [
      o("lengan_bawah", [0.06, 1], [0.22, 3.5], [0.5, 2.6], [0.74, 1.5], [0.45, 0.4]),
      o("lengan_bawah", [0.08, -0.6], [0.45, -0.5], [0.72, -1.4], [0.48, -2.6], [0.22, -3.3]),
    ],
  },
  paha: {
    kontur: [
      [-0.14, 2.5], [-0.02, 5.4], [0.2, 7], [0.45, 7.1], [0.75, 5.4], [0.92, 4.5], [1.04, 3.4],
      [1.05, -3], [0.9, -4], [0.62, -5.6], [0.38, -6], [0.16, -7], [-0.04, -6.8], [-0.16, -3],
    ],
    otot: [
      o("bokong", [-0.1, -2.6], [0.04, -0.6], [0.22, -1], [0.32, -3.6], [0.22, -5.9], [0.02, -6.3], [-0.08, -5]),
      o("paha_depan", [0.06, 4.6], [0.22, 6.4], [0.48, 6.5], [0.74, 4.9], [0.84, 3.6], [0.5, 3.4], [0.2, 3.2]),
      o("paha_depan", [0.2, 2.4], [0.5, 2.6], [0.8, 2.8], [0.93, 2.2], [0.78, -0.4], [0.45, -0.6], [0.24, 0.4]),
      o("paha_belakang", [0.34, -3.4], [0.45, -1.6], [0.74, -1.4], [0.95, -2.2], [0.84, -3.8], [0.6, -5], [0.38, -5.4]),
    ],
  },
  betis: {
    kontur: [
      [-0.08, 2.4], [0.04, 3.6], [0.2, 3.8], [0.5, 3.2], [0.8, 2.5], [1.04, 2.4],
      [1.05, -2.4], [0.85, -2.4], [0.62, -3.8], [0.4, -5.6], [0.2, -5.6], [0.04, -3.8], [-0.08, -2.4],
    ],
    otot: [
      o("betis", [0.08, -2.6], [0.22, -1.2], [0.44, -1.4], [0.58, -2.8], [0.42, -4.9], [0.22, -5]),
      o("betis", [0.3, -0.6], [0.5, -0.4], [0.8, -1], [0.68, -2.2], [0.5, -1.4]),
      o("", [0.14, 2.8], [0.45, 2.6], [0.74, 1.8], [0.5, 0.8], [0.18, 0.9]),
    ],
  },
};

// Setengah badan (sisi luar positif); dicerminkan ke sisi lain.
const BADAN_DEPAN: Bagian = {
  kontur: [
    [1.14, 3.4], [1.06, 8], [0.97, 12.6], [0.8, 12.8], [0.62, 11], [0.36, 8.2], [0.16, 8.6], [0, 10.6],
    [-0.14, 10.4], [-0.24, 4],
  ],
  otot: [
    o("trapezius", [1.0, 2.2], [1.2, 2.6], [1.07, 7.4], [1.0, 8]),
    o("lats", [0.78, 12.2], [0.62, 10.6], [0.46, 8.8], [0.58, 9.2], [0.7, 10.6]),
    o("perut_samping", [0.54, 5.4], [0.58, 9], [0.36, 7.3], [0.14, 7.8], [0.06, 5.4], [0.3, 5]),
    o("perut", [0.46, 0.5], [0.46, 4.4], [0.58, 4.8], [0.58, 0.5]),
    o("perut", [0.31, 0.5], [0.31, 4.2], [0.43, 4.4], [0.43, 0.5]),
    o("perut", [0.16, 0.5], [0.16, 4.2], [0.28, 4.2], [0.28, 0.5]),
    o("perut", [-0.1, 0.5], [0.02, 3.6], [0.13, 4.2], [0.13, 0.5]),
    o("dada", [0.94, 0.7], [0.96, 6.5], [0.87, 11.4], [0.72, 10.8], [0.63, 6.4], [0.65, 0.7]),
  ],
};

const BADAN_BELAKANG: Bagian = {
  kontur: BADAN_DEPAN.kontur,
  otot: [
    o("lats", [0.72, 11.8], [0.58, 10.2], [0.38, 7.4], [0.26, 3], [0.46, 2.6], [0.58, 5.6]),
    o("punggung_tengah", [0.92, 9.8], [0.78, 5.2], [0.6, 1.4], [0.56, 3.8], [0.64, 7.6], [0.76, 11.2]),
    o("punggung_bawah", [0.42, 0.5], [0.4, 2.2], [0.22, 4.6], [0.02, 4.8], [-0.02, 0.5]),
    o("trapezius", [1.26, 0.4], [1.2, 2.8], [1.06, 8.6], [0.96, 9], [0.8, 3.6], [0.56, 0.4]),
  ],
};

const KONTUR_LENGAN_ATAS: TitikRuas[] = [
  [-0.22, 1], [-0.12, 4.2], [0.12, 5.8], [0.36, 4.7], [0.62, 4.8], [0.9, 3.3], [1.03, 2.5],
  [1.03, -2.5], [0.9, -3.3], [0.62, -4.8], [0.36, -4.4], [0.1, -4.4], [-0.1, -3.6], [-0.2, -1.5],
];
const LENGAN_BAWAH_DEPAN: Bagian = {
  kontur: SAMPING.lenganBawah.kontur,
  otot: SAMPING.lenganBawah.otot,
};
const KONTUR_PAHA: TitikRuas[] = [
  [-0.14, 2], [0, 6], [0.22, 7.3], [0.5, 6.9], [0.8, 4.9], [1.02, 3.8],
  [1.04, -3.6], [0.86, -4.9], [0.55, -5.8], [0.22, -6.2], [0, -5.6], [-0.1, -2.5],
];
const KONTUR_BETIS: TitikRuas[] = [
  [-0.06, 3], [0.1, 3.9], [0.3, 5], [0.56, 4], [0.84, 2.6], [1.04, 2.4],
  [1.04, -2.4], [0.84, -2.6], [0.6, -3.8], [0.35, -5.1], [0.12, -4], [-0.06, -3],
];

const DEPAN: Record<JenisRuas, Bagian> = {
  badan: BADAN_DEPAN,
  lenganAtas: {
    kontur: KONTUR_LENGAN_ATAS,
    otot: [
      o("bahu_samping", [-0.12, 2.8], [0.08, 5.1], [0.28, 4.5], [0.42, 2.6], [0.16, 2.2]),
      o("bahu_depan", [-0.12, 1.8], [0.14, 1.4], [0.42, 1.6], [0.32, -1.8], [0.06, -3.2]),
      o("trisep", [0.46, 3.4], [0.64, 4.3], [0.86, 3], [0.68, 2.8]),
      o("bisep", [0.4, -0.6], [0.46, 2.4], [0.66, 2.3], [0.92, 0.8], [0.86, -2], [0.62, -4.2], [0.42, -3.4]),
    ],
  },
  lenganBawah: LENGAN_BAWAH_DEPAN,
  paha: {
    kontur: KONTUR_PAHA,
    otot: [
      o("paha_depan", [0.14, 5.8], [0.4, 6.3], [0.78, 4.3], [0.86, 2.4], [0.5, 2.4], [0.18, 3.2]),
      o("paha_depan", [0.08, 2.2], [0.48, 1.7], [0.82, 1.4], [0.82, -1], [0.45, -1.8], [0.12, -1]),
      o("paha_depan", [0.5, -2.6], [0.78, -1.7], [0.94, -2.2], [0.86, -4.2], [0.64, -5]),
      o("bokong", [-0.06, 4], [0.06, 6], [0.16, 6.6], [0.08, 4.2]),
      o("paha_belakang", [0.2, -5.6], [0.5, -5.3], [0.4, -3.6], [0.22, -4]),
    ],
  },
  betis: {
    kontur: KONTUR_BETIS,
    otot: [
      o("betis", [0.1, 3.2], [0.3, 4.4], [0.56, 3.3], [0.4, 2.4], [0.2, 2.2]),
      o("betis", [0.12, -3.2], [0.22, -2], [0.45, -2.2], [0.6, -3.2], [0.36, -4.5]),
      o("", [0.12, 1.2], [0.45, 1.4], [0.74, 0.6], [0.45, -1.2], [0.14, -1]),
    ],
  },
};

const BELAKANG: Record<JenisRuas, Bagian> = {
  badan: BADAN_BELAKANG,
  lenganAtas: {
    kontur: KONTUR_LENGAN_ATAS,
    otot: [
      o("bahu_samping", [-0.12, 2.8], [0.08, 5.1], [0.28, 4.5], [0.42, 2.6], [0.16, 2.2]),
      o("bahu_belakang", [-0.12, 1.8], [0.14, 1.4], [0.42, 1.6], [0.32, -1.8], [0.06, -3.2]),
      o("trisep", [0.4, 0.3], [0.44, 3.4], [0.64, 4.2], [0.84, 2.8], [0.76, 0.3]),
      o("trisep", [0.42, -0.5], [0.8, -0.5], [0.88, -2.4], [0.62, -4.2], [0.42, -3.4]),
    ],
  },
  lenganBawah: LENGAN_BAWAH_DEPAN,
  paha: {
    kontur: KONTUR_PAHA,
    otot: [
      o("bokong", [-0.2, -4.6], [-0.16, 3], [0, 5.8], [0.18, 5.8], [0.28, 0], [0.2, -5.6], [0, -6.2]),
      o("paha_belakang", [0.34, 0.6], [0.38, 5.6], [0.6, 5.2], [0.92, 2.8], [0.7, 0.6]),
      o("paha_belakang", [0.34, -0.4], [0.7, -0.4], [0.92, -2.6], [0.6, -4.8], [0.36, -5.2]),
    ],
  },
  betis: {
    kontur: KONTUR_BETIS,
    otot: [
      o("betis", [0.08, 0.4], [0.14, 3.2], [0.32, 4.4], [0.54, 2.6], [0.46, 0.4]),
      o("betis", [0.08, -0.4], [0.5, -0.4], [0.6, -2.4], [0.36, -4.5], [0.14, -3.2]),
    ],
  },
};

/**
 * Besar massa otot per ruas (pengali o). Sisi belakang badan & paha tidak ditambah di tampak samping,
 * karena sisi itu menempel bangku, sandaran, atau lantai.
 */
const MASSA: Record<Sudut, Record<JenisRuas, { depan: number; belakang: number }>> = {
  samping: {
    badan: { depan: 1.15, belakang: 1.04 },
    lenganAtas: { depan: 1.22, belakang: 1.2 },
    lenganBawah: { depan: 1.18, belakang: 1.15 },
    paha: { depan: 1.16, belakang: 1.04 },
    betis: { depan: 1.05, belakang: 1.15 },
  },
  depan: {
    badan: { depan: 1.16, belakang: 1.16 },
    lenganAtas: { depan: 1.25, belakang: 1.2 },
    lenganBawah: { depan: 1.2, belakang: 1.2 },
    paha: { depan: 1.12, belakang: 1.06 },
    betis: { depan: 1.12, belakang: 1.12 },
  },
  belakang: {
    badan: { depan: 1.16, belakang: 1.16 },
    lenganAtas: { depan: 1.25, belakang: 1.2 },
    lenganBawah: { depan: 1.2, belakang: 1.2 },
    paha: { depan: 1.12, belakang: 1.06 },
    betis: { depan: 1.12, belakang: 1.12 },
  },
};

const besarkan = (b: Bagian, k: { depan: number; belakang: number }): Bagian => {
  const t = ([f, x]: TitikRuas): TitikRuas => [f, x * (x > 0 ? k.depan : k.belakang)];
  return { kontur: b.kontur.map(t), otot: b.otot.map((m) => ({ ...m, p: m.p.map(t) })) };
};
const semuaRuas = (sudut: Sudut, r: Record<JenisRuas, Bagian>): Record<JenisRuas, Bagian> => ({
  badan: besarkan(r.badan, MASSA[sudut].badan),
  lenganAtas: besarkan(r.lenganAtas, MASSA[sudut].lenganAtas),
  lenganBawah: besarkan(r.lenganBawah, MASSA[sudut].lenganBawah),
  paha: besarkan(r.paha, MASSA[sudut].paha),
  betis: besarkan(r.betis, MASSA[sudut].betis),
});

export const TUBUH: Record<Sudut, Record<JenisRuas, Bagian>> = {
  samping: semuaRuas("samping", SAMPING),
  depan: semuaRuas("depan", DEPAN),
  belakang: semuaRuas("belakang", BELAKANG),
};

/** Semua otot yang punya bentuk di manekin. */
export const DAFTAR_OTOT = new Set(
  Object.values(TUBUH).flatMap((s) => Object.values(s).flatMap((b) => b.otot.map((x) => x.otot))).filter(Boolean),
);
