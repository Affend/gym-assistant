/**
 * Gerakan yang punya peraga 3D. Pose (pinggul, badan, tangan, kaki) diambil dari peraga 2D yang sama,
 * jadi 2D dan 3D selalu sinkron; di sini hanya ada hal yang tidak terlihat dari samping.
 * Arah [depan, atas, luar]. Berkas ini sengaja tanpa three.js supaya ringan diimpor halaman.
 */
export type Arah = [number, number, number];

export type Gerakan3D = {
  /** Jarak tangan & kaki dari garis tengah badan. */
  tanganZ: number;
  kakiZ: number;
  /** Jari kaki membuka keluar (derajat). */
  jariKeluar: number;
  /** Arah siku & lutut menonjol. */
  siku: Arah;
  lutut: Arah;
  /** Letak bar: di tangan, atau di punggung atas (tangan mengikuti bar). */
  bar: "tangan" | "punggung";
  bench?: boolean;
  /** Titik yang dilihat kamera [depan, atas] dan jaraknya. */
  fokus: [number, number];
  jarak: number;
};

export const GERAKAN_3D: Record<string, Gerakan3D> = {
  Deadlift: {
    tanganZ: 16,
    kakiZ: 8,
    jariKeluar: 8,
    siku: [-1, 0, 0.5],
    lutut: [1, 0.2, 0.22],
    bar: "tangan",
    fokus: [0, 58],
    jarak: 285,
  },
  Squat: {
    tanganZ: 27,
    kakiZ: 13,
    jariKeluar: 20,
    siku: [-0.5, -1, 0.1],
    lutut: [1, 0.2, 0.42],
    bar: "punggung",
    fokus: [0, 60],
    jarak: 290,
  },
  "Bench Press": {
    tanganZ: 24,
    kakiZ: 17,
    jariKeluar: 18,
    siku: [0.45, -1, 0.75],
    lutut: [1, 1, 0.35],
    bar: "tangan",
    bench: true,
    fokus: [1, 42],
    jarak: 265,
  },
};

export const punya3D = (nama: string) => nama in GERAKAN_3D;

export type Sudut3D = "serong" | "samping" | "depan" | "belakang" | "atas";

/** Arah kamera dari titik fokus [depan, atas, samping]. */
export const SUDUT_3D: Record<Sudut3D, { label: string; arah: Arah }> = {
  serong: { label: "Serong", arah: [0.8, 0.32, 0.85] },
  samping: { label: "Samping", arah: [0, 0.08, 1] },
  depan: { label: "Depan", arah: [1, 0.16, 0] },
  belakang: { label: "Belakang", arah: [-0.85, 0.3, 0.5] },
  atas: { label: "Atas", arah: [0.25, 1, 0.3] },
};
