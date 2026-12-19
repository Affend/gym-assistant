/**
 * Pengaturan peraga 3D tiap gerakan (kunci = nama gerakan, sama dengan peraga 2D).
 *
 * - Gerakan yang digambar dari samping di 2D memakai pose 2D yang sama; di sini hanya ditambahkan
 *   kedalamannya (seberapa lebar tangan/kaki, arah siku & lutut).
 * - Gerakan yang digambar dari depan di 2D punya pose 3D sendiri di `kunci`, satu untuk tiap langkah 2D.
 *
 * Titik ditulis [x, y, z]: x ke depan dan y ke bawah seperti gambar 2D (lantai y = 160), z ke samping.
 * Arah ditulis [depan, atas, luar]. Berkas ini sengaja tanpa three.js supaya ringan diimpor halaman.
 */
import type { TitikTubuh } from "@/lib/peraga/mesin";

export type Arah = [number, number, number];
export type Titik3 = [number, number, number];
/** Satu nilai untuk kedua sisi (z positif = luar), atau [sisi +z, sisi -z] dengan z mutlak. */
export type Sisi<T> = T | [T, T];

/**
 * Arah genggaman: "z" = memegang bar melintang, "netral" = telapak saling berhadapan,
 * "x" = pegangan searah depan-belakang, "datar" = telapak terbuka menumpu.
 */
export type Genggam = "z" | "netral" | "x" | "datar";

export type Kunci3D = {
  pinggul: Titik3;
  /** Arah badan seperti di 2D (-90 = tegak). Dengan `rebah`, sudutnya di bidang samping (z), bukan depan. */
  badan: number;
  rebah?: boolean;
  kepala?: number;
  /** Putaran bahu terhadap pinggul (derajat). */
  putar?: number;
  bahuNaik?: number;
  tangan: Titik3 | [Titik3, Titik3];
  kaki: Titik3 | [Titik3, Titik3];
  siku?: Arah;
  lutut?: Arah;
  /** Arah telapak (derajat, 0 = rata menghadap depan). */
  telapak?: number;
  /** Putaran tali skipping (derajat, 0 = di bawah). */
  tali?: number;
};

export type Alat3D =
  | { jenis: "kotak"; pusat: Titik3; ukuran: Titik3; sudut?: number; ikut?: TitikTubuh; bahan?: "busa" | "besi" | "matras" }
  | { jenis: "batang"; a: Titik3; b: Titik3; r?: number }
  | { jenis: "roda"; pusat?: Titik3; ikut?: TitikTubuh; r: number; lebar: number; busa?: boolean }
  | { jenis: "kabel"; dari: Titik3; ke: "tangan" | "tangan0" | "tangan1" | "p0" | "p1"; r?: number; z?: number }
  /** Lengan mesin dari poros lutut ke rol di betis, dengan rangka ke dudukan. */
  | { jenis: "tuas"; poros: [number, number]; z: number }
  | { jenis: "pegangan"; lebar: number }
  | { jenis: "barbel"; di: TitikTubuh; geser?: [number, number]; r?: number }
  | { jenis: "dumbel"; di?: 0 | 1; tegak?: boolean }
  | { jenis: "kettlebell" }
  | { jenis: "bantalLengan" }
  | { jenis: "talikabel"; dari: Titik3 }
  | { jenis: "talilompat" };

export type Sudut3D = "serong" | "samping" | "depan" | "belakang" | "atas";

export type Gerakan3D = {
  /** Jarak tangan & kaki dari garis tengah badan. */
  tanganZ?: Sisi<number>;
  kakiZ?: Sisi<number>;
  /** Seberapa jauh siku & lutut membuka keluar (0 = lurus, 1 = ±45°). */
  sikuLuar?: number;
  lututLuar?: number;
  jariKeluar?: number;
  /** Arah siku & lutut yang dikunci (bawaan: mengikuti tekukan di gambar 2D). */
  siku?: Arah;
  lutut?: Arah;
  genggam?: Sisi<Genggam>;
  /** Geser tangan ke arah depan badan (mis. tangan di depan dada). */
  tanganMaju?: number;
  /** Putaran bahu (derajat) di tiap langkah 2D; tangan ikut berputar. */
  putar?: number[];
  /** Bar di punggung atas; tangan mengikuti bar. */
  barPunggung?: boolean;
  /** Pose 3D sendiri (satu per langkah 2D). `ayunBahu`: tangan bergerak melengkung mengitari bahu. */
  kunci?: Kunci3D[];
  ayunBahu?: boolean;
  /** Alat pengganti (bawaan: diterjemahkan dari alat 2D) dan alat tambahan. */
  alat?: Alat3D[];
  tambahan?: Alat3D[];
  /** Untuk alat terjemahan 2D: lebar bantalan, letak z-nya, jarak rangka kiri-kanan, lebar rol, jarak lengan mesin. */
  lebar?: number;
  kotakZ?: number;
  garisZ?: number;
  rodaLebar?: number;
  kabelZ?: number;
  /** Sudut kamera awal. */
  sudut?: Sudut3D;
};

const LANTAI = 160;
const DUDUK: Pick<Kunci3D, "pinggul" | "kaki" | "lutut"> = {
  pinggul: [100, 114, 0],
  kaki: [128, 156, 12],
  lutut: [1, 1, 0.35],
};
const KURSI: Alat3D[] = [
  { jenis: "kotak", pusat: [104, 124.5, 0], ukuran: [32, 6, 26] },
  { jenis: "kotak", pusat: [86.5, 86, 0], ukuran: [5, 54, 24] },
  { jenis: "batang", a: [104, 127, 0], b: [104, LANTAI, 0], r: 2.4 },
  { jenis: "batang", a: [86, 112, 0], b: [86, LANTAI, 0], r: 2 },
  { jenis: "kotak", pusat: [98, LANTAI - 1.5, 0], ukuran: [46, 3, 30], bahan: "besi" },
];
const BERDIRI: Pick<Kunci3D, "pinggul" | "badan" | "kaki" | "lutut"> = {
  pinggul: [120, 94.2, 0],
  badan: -90,
  kaki: [122, 156, 9],
  lutut: [1, 0.2, 0.2],
};
/** Palang pull up; tiangnya di belakang supaya badan tidak tertutup dari samping. */
const palang3 = (y: number): Alat3D[] => [
  { jenis: "batang", a: [121, y, -52], b: [121, y, 52], r: 1.3 },
  ...[52, -52].flatMap((z): Alat3D[] => [
    { jenis: "batang", a: [88, y, z], b: [122, y, z], r: 1.8 },
    { jenis: "batang", a: [88, y - 3, z], b: [88, LANTAI, z], r: 2.2 },
    { jenis: "kotak", pusat: [100, LANTAI - 1.2, z], ukuran: [60, 2.4, 6], bahan: "besi" },
  ]),
];
const TIANG_BENCH: Alat3D[] = [
  ...[33, -33].flatMap((z): Alat3D[] => [
    { jenis: "kotak", pusat: [76, 124, z], ukuran: [4, 72, 4], bahan: "besi" },
    { jenis: "kotak", pusat: [79, 91, z], ukuran: [7, 2.4, 4], bahan: "besi" },
    { jenis: "kotak", pusat: [81.5, 88, z], ukuran: [2, 6, 4], bahan: "besi" },
  ]),
  { jenis: "kotak", pusat: [76, LANTAI - 1.2, 0], ukuran: [4, 2.4, 70], bahan: "besi" },
];
const BENCH: Gerakan3D = {
  tanganZ: 24,
  kakiZ: 17,
  jariKeluar: 18,
  siku: [0.45, -1, 0.75],
  lutut: [1, 1, 0.35],
  lebar: 20,
};
const RUSIA = (s: 1 | -1): Kunci3D => ({
  pinggul: [100, 149, 0],
  badan: -116,
  kepala: 22,
  putar: 38 * s,
  tangan: [
    [110, 134, 22 * s + 2.5],
    [110, 134, 22 * s - 2.5],
  ],
  kaki: [146, 154, 8],
  siku: [-0.2, -0.6, 1.2],
  lutut: [0.3, 1, 0.25],
});

export const GERAKAN_3D: Record<string, Gerakan3D> = {
  // ---------------------------------------------------------------- Dada
  "Bench Press": { ...BENCH, tambahan: TIANG_BENCH },
  "Dumbbell Bench Press": BENCH,
  "Incline Dumbbell Press": { ...BENCH, tanganZ: 22 },
  "Chest Fly": {
    ayunBahu: true,
    genggam: "x",
    jariKeluar: 18,
    kunci: [[96, 82, 6.5] as Titik3, [97, 117, 52] as Titik3].map((tangan) => ({
      pinggul: [132, 122.5, 0],
      badan: 180,
      tangan,
      kaki: [162, 156, 17],
      siku: [0.2, -1, 0.5],
      lutut: [1, 1, 0.3],
    })),
    alat: [
      { jenis: "kotak", pusat: [107, 132, 0], ukuran: [80, 6, 20] },
      { jenis: "batang", a: [78, 135, 0], b: [78, LANTAI, 0], r: 2 },
      { jenis: "batang", a: [138, 135, 0], b: [138, LANTAI, 0], r: 2 },
      { jenis: "kotak", pusat: [78, LANTAI - 1.2, 0], ukuran: [4, 2.4, 30], bahan: "besi" },
      { jenis: "kotak", pusat: [138, LANTAI - 1.2, 0], ukuran: [4, 2.4, 30], bahan: "besi" },
      { jenis: "dumbel" },
    ],
  },
  "Push Up": { tanganZ: 20, kakiZ: 6, sikuLuar: 0.8, genggam: "datar" },
  "Chest Press Machine": {
    tanganZ: 20, kakiZ: 12, sikuLuar: 0.9, kabelZ: 20, lebar: 24, lututLuar: 0.3,
    tambahan: [
      { jenis: "batang", a: [84, 112, 0], b: [84, 26, 0], r: 2.6 },
      { jenis: "batang", a: [84, 27, 0], b: [112, 27, 0], r: 2.2 },
      { jenis: "batang", a: [112, 28, -22], b: [112, 28, 22], r: 2 },
    ],
  },
  "Pec Deck": {
    ayunBahu: true,
    genggam: "x",
    jariKeluar: 12,
    kunci: [
      { ...DUDUK, badan: -90, tangan: [103, 58, 35], siku: [-0.1, -1, 1] },
      { ...DUDUK, badan: -90, tangan: [121, 58, 7], siku: [1, -1, 0.35] },
    ],
    alat: [
      ...KURSI,
      { jenis: "batang", a: [84, 112, 0], b: [84, 22, 0], r: 2.6 },
      { jenis: "batang", a: [84, 24, 0], b: [102, 24, 0], r: 2.4 },
      { jenis: "kabel", dari: [102, 26, 14], ke: "tangan0", r: 1.3 },
      { jenis: "kabel", dari: [102, 26, -14], ke: "tangan1", r: 1.3 },
      { jenis: "bantalLengan" },
    ],
  },
  "Cable Crossover": {
    ayunBahu: true,
    genggam: "z",
    kunci: [
      { ...BERDIRI, pinggul: [114, 94.6, 0], badan: -80, tangan: [124, 44, 47], siku: [-0.8, -0.5, 0.4] },
      { ...BERDIRI, pinggul: [114, 94.6, 0], badan: -80, tangan: [140, 91, 4.5], siku: [-0.5, -0.2, 1] },
    ],
    alat: [
      ...[72, -72].flatMap((z): Alat3D[] => [
        { jenis: "batang", a: [108, 8, z], b: [108, LANTAI, z], r: 2.6 },
        { jenis: "kotak", pusat: [108, LANTAI - 1.2, z], ukuran: [40, 2.4, 8], bahan: "besi" },
      ]),
      { jenis: "batang", a: [108, 9, -72], b: [108, 9, 72], r: 2 },
      { jenis: "kabel", dari: [110, 20, 70], ke: "tangan0" },
      { jenis: "kabel", dari: [110, 20, -70], ke: "tangan1" },
    ],
  },

  // ---------------------------------------------------------------- Punggung
  Deadlift: { tanganZ: 16, kakiZ: 8, jariKeluar: 8, siku: [-1, 0, 0.5], lutut: [1, 0.2, 0.22] },
  // Kaki jauh lebih lebar dari conventional, jari & lutut keluar, tangan di dalam lutut, badan lebih tegak.
  "Sumo Deadlift": {
    jariKeluar: 35,
    genggam: "z",
    kunci: [
      { pinggul: [106, 131, 0], badan: -47, tangan: [128, 145, 9], kaki: [122, 156, 27], siku: [-1, 0, 0.3], lutut: [0.45, 0.15, 1] },
      { pinggul: [112, 116, 0], badan: -60, tangan: [128, 124, 9], kaki: [122, 156, 27], siku: [-1, 0, 0.3], lutut: [0.5, 0.2, 1] },
      { pinggul: [121, 97.5, 0], badan: -90, tangan: [123, 101.3, 9], kaki: [122, 156, 27], siku: [-1, 0, 0.3], lutut: [0.3, 0.1, 1] },
      { pinggul: [112, 116, 0], badan: -60, tangan: [128, 124, 9], kaki: [122, 156, 27], siku: [-1, 0, 0.3], lutut: [0.5, 0.2, 1] },
    ],
  },
  "Lat Pulldown": {
    tanganZ: 25,
    kakiZ: 10,
    sikuLuar: 1,
    sudut: "belakang",
    // Tiang mesin di depan (seperti aslinya) supaya punggung terlihat jelas.
    alat: [
      { jenis: "batang", a: [164, 4, 0], b: [164, LANTAI, 0], r: 2.8 },
      { jenis: "batang", a: [164, 5, 0], b: [114, 5, 0], r: 2.4 },
      { jenis: "kotak", pusat: [164, LANTAI - 1.2, 0], ukuran: [5, 2.4, 52], bahan: "besi" },
      { jenis: "kotak", pusat: [136, LANTAI - 1.2, 0], ukuran: [60, 2.4, 5], bahan: "besi" },
      { jenis: "kotak", pusat: [108, 127, 0], ukuran: [28, 6, 28] },
      { jenis: "batang", a: [108, 130, 0], b: [108, LANTAI, 0], r: 2.4 },
      { jenis: "batang", a: [141, 112, 0], b: [164, 112, 0], r: 1.8 },
      { jenis: "roda", pusat: [139, 112, 0], r: 4.2, lebar: 40, busa: true },
      { jenis: "kabel", dari: [114, 9, 0], ke: "tangan" },
      { jenis: "pegangan", lebar: 70 },
    ],
  },
  "Barbell Row": { tanganZ: 19, kakiZ: 9, jariKeluar: 8, sikuLuar: 0.4, lututLuar: 0.2, sudut: "belakang" },
  "Pull Up": { tanganZ: 25, kakiZ: 5, sikuLuar: 1.2, alat: palang3(17), sudut: "belakang" },
  "Chin Up": { tanganZ: 13, kakiZ: 5, sikuLuar: 0.15, alat: palang3(17), sudut: "belakang" },
  "Seated Cable Row": {
    tanganZ: 6,
    kakiZ: 9,
    sikuLuar: 0.2,
    genggam: "netral",
    lututLuar: 0.25,
    lebar: 24,
    sudut: "belakang",
    tambahan: [{ jenis: "pegangan", lebar: 12 }],
  },
  "One Arm Dumbbell Row": {
    tanganZ: [15, -13],
    kakiZ: [11, -9],
    sikuLuar: 0.1,
    genggam: ["netral", "datar"],
    kotakZ: -11,
    lebar: 22,
    sudut: "belakang",
  },
  "Back Extension": { tanganZ: -8, kakiZ: 6, sikuLuar: 2.5, tanganMaju: 4, genggam: "x", lebar: 26, sudut: "belakang" },

  // ---------------------------------------------------------------- Kaki
  Squat: { tanganZ: 27, kakiZ: 13, jariKeluar: 20, siku: [-0.5, -1, 0.1], lutut: [1, 0.2, 0.42], barPunggung: true },
  "Goblet Squat": { tanganZ: 4.5, kakiZ: 14, jariKeluar: 22, sikuLuar: 0.7, lututLuar: 0.5, genggam: "netral", tanganMaju: 3 },
  "Leg Press": { tanganZ: 19, kakiZ: 10, jariKeluar: 8, lututLuar: 0.25, lebar: 34, genggam: "x", garisZ: 14 },
  Lunges: { tanganZ: 15, kakiZ: 7, sikuLuar: 0.9, genggam: "datar" },
  "Leg Curl": { tanganZ: 13, kakiZ: 7, sikuLuar: 0.4, lebar: 26, sudut: "belakang", tambahan: [{ jenis: "tuas", poros: [65, 114], z: 16 }] },
  "Leg Extension": { tanganZ: 16, kakiZ: 8, sikuLuar: 0.3, lebar: 28, genggam: "x", tambahan: [{ jenis: "tuas", poros: [131, 114], z: 16 }] },
  "Romanian Deadlift": { tanganZ: 16, kakiZ: 8, jariKeluar: 6, sikuLuar: 0.4, lututLuar: 0.15, sudut: "belakang" },
  "Hip Thrust": { tanganZ: 24, kakiZ: 12, jariKeluar: 12, sikuLuar: 0.6, lututLuar: 0.25, lebar: 70 },
  "Calf Raise": { tanganZ: 18, kakiZ: 7, sikuLuar: 0.2, genggam: "netral", sudut: "belakang" },

  // ---------------------------------------------------------------- Bahu
  "Overhead Press": { tanganZ: 20, kakiZ: 9, jariKeluar: 10, sikuLuar: 0.35 },
  "Dumbbell Shoulder Press": {
    jariKeluar: 12,
    kunci: [
      { ...DUDUK, badan: -92, tangan: [104, 59, 33], siku: [0.25, -1, 0.5] },
      { ...DUDUK, badan: -92, tangan: [101, 36, 19], siku: [0.3, -0.3, 1] },
    ],
    alat: [...KURSI, { jenis: "dumbel" }],
  },
  "Lateral Raise": {
    ayunBahu: true,
    genggam: "x",
    kunci: [
      { ...BERDIRI, badan: -87, tangan: [126, 97.5, 18], siku: [-1, 0.1, 0.3] },
      { ...BERDIRI, badan: -87, tangan: [127, 57, 53], siku: [-1, 0.5, 0] },
    ],
    alat: [{ jenis: "dumbel" }],
  },
  "Front Raise": { tanganZ: 13, kakiZ: 8, sikuLuar: 0.4 },
  Shrug: {
    genggam: "x",
    sudut: "belakang",
    kunci: [0, 5].map((naik) => ({
      ...BERDIRI,
      bahuNaik: naik,
      tangan: [121, 98.5 - naik, 18.5] as Titik3,
      siku: [-1, 0, 0.3] as Arah,
    })),
    alat: [{ jenis: "dumbel" }],
  },
  "Face Pull": {
    genggam: "netral",
    sudut: "belakang",
    kunci: [
      { ...BERDIRI, badan: -93, tangan: [157, 52, 4], siku: [-0.1, -0.3, 1] },
      { ...BERDIRI, badan: -95, tangan: [126, 41, 19], siku: [-0.7, 0.25, 1] },
    ],
    alat: [
      { jenis: "batang", a: [204, 8, 0], b: [204, LANTAI, 0], r: 2.8 },
      { jenis: "kotak", pusat: [204, LANTAI - 1.2, 0], ukuran: [14, 2.4, 50], bahan: "besi" },
      { jenis: "talikabel", dari: [202, 46, 0] },
    ],
  },
  "Rear Delt Fly": {
    ayunBahu: true,
    genggam: "x",
    sudut: "belakang",
    kunci: [
      { ...BERDIRI, pinggul: [106, 98, 0], badan: -32, tangan: [139, 118, 8], siku: [-0.3, 0.4, 1] },
      { ...BERDIRI, pinggul: [106, 98, 0], badan: -32, tangan: [139, 75, 53], siku: [-0.4, 1, 0] },
    ],
    alat: [{ jenis: "dumbel" }],
  },

  // ---------------------------------------------------------------- Lengan
  "Barbell Curl": { tanganZ: 16, kakiZ: 8, sikuLuar: 0.05 },
  "Hammer Curl": { tanganZ: 17, kakiZ: 8, sikuLuar: 0.05, genggam: "netral" },
  "Tricep Pushdown": {
    tanganZ: 10,
    kakiZ: 8,
    sikuLuar: 0.2,
    sudut: "belakang",
    tambahan: [{ jenis: "pegangan", lebar: 32 }],
  },
  Dips: { tanganZ: 19, kakiZ: 5, sikuLuar: 0.35, genggam: "x", garisZ: 19 },
  "Preacher Curl": { tanganZ: 11, kakiZ: 12, sikuLuar: 0.1, lebar: 34, lututLuar: 0.3 },
  "Skull Crusher": { ...BENCH, siku: undefined, tanganZ: 10, sikuLuar: 0.12 },
  "Overhead Tricep Extension": {
    tanganZ: 3.2,
    kakiZ: 8,
    sikuLuar: 0.5,
    genggam: "z",
    sudut: "belakang",
    alat: [{ jenis: "dumbel", di: 0, tegak: true }],
  },

  // ---------------------------------------------------------------- Perut
  Plank: { tanganZ: 10, kakiZ: 6, sikuLuar: 0.1, genggam: "x" },
  "Side Plank": {
    genggam: "x",
    kunci: [
      {
        pinggul: [120, 147, 6.6],
        badan: -40,
        rebah: true,
        kaki: [
          [120, 157, -52],
          [122, 150, -52],
        ],
        tangan: [
          [141, 157.5, 41],
          [121, 73, 28],
        ],
        siku: [-1, -1, 0],
        lutut: [1, 0, 0],
      },
      {
        pinggul: [120, 135.7, 0],
        badan: -20,
        rebah: true,
        kaki: [
          [120, 157, -56],
          [122, 150, -58],
        ],
        tangan: [
          [141, 157.5, 41],
          [121, 69, 33],
        ],
        siku: [-1, -1, 0],
        lutut: [1, 0, 0],
      },
    ],
    alat: [{ jenis: "kotak", pusat: [124, LANTAI - 1, -2], ukuran: [52, 2.4, 150], bahan: "matras" }],
  },
  "Hanging Leg Raise": { tanganZ: 17, kakiZ: 5, sikuLuar: 0.3, alat: palang3(11) },
  "Cable Crunch": {
    tanganZ: 8,
    tanganMaju: 4,
    kakiZ: 7,
    siku: [0.5, -1, 0.9],
    genggam: "netral",
    alat: [
      { jenis: "batang", a: [182, 4, 0], b: [182, LANTAI, 0], r: 2.6 },
      { jenis: "kotak", pusat: [182, LANTAI - 1.2, 0], ukuran: [14, 2.4, 44], bahan: "besi" },
      { jenis: "kabel", dari: [179, 12, 0], ke: "tangan0" },
      { jenis: "kabel", dari: [179, 12, 0], ke: "tangan1" },
      { jenis: "kotak", pusat: [104, LANTAI - 0.6, 0], ukuran: [80, 1.6, 44], bahan: "matras" },
    ],
  },
  "Russian Twist": {
    genggam: "netral",
    kunci: [RUSIA(-1), RUSIA(1)],
    alat: [{ jenis: "kotak", pusat: [116, LANTAI - 0.6, 0], ukuran: [96, 1.6, 46], bahan: "matras" }],
  },
  Crunch: { tanganZ: 8, kakiZ: 9, sikuLuar: 2.2, lututLuar: 0.15, genggam: "datar" },
  "Bicycle Crunch": { putar: [28, -28], tanganZ: 8, kakiZ: 6, sikuLuar: 2.2, genggam: "datar" },

  // ---------------------------------------------------------------- Kardio
  "Treadmill Incline Walk": { tanganZ: 18, kakiZ: 5, sikuLuar: 0.2, genggam: "netral", lebar: 40, garisZ: 22,
    tambahan: [{ jenis: "kotak", pusat: [168, 82, 0], ukuran: [4, 15, 46], sudut: 18, bahan: "besi" }],
  },
  "HIIT Sprint": { tanganZ: 16, kakiZ: 5, sikuLuar: 0.2, genggam: "netral", lebar: 40, garisZ: 22,
    tambahan: [{ jenis: "kotak", pusat: [176, 82, 0], ukuran: [4, 15, 46], sudut: 18, bahan: "besi" }],
  },
  Cycling: {
    tanganZ: 15,
    kakiZ: 9,
    sikuLuar: 0.35,
    lebar: 15,
    rodaLebar: 4,
    tambahan: [
      { jenis: "batang", a: [164, 83.5, -19], b: [164, 83.5, 19], r: 1.4 },
      { jenis: "kotak", pusat: [100, 158.5, 0], ukuran: [5, 3, 36], bahan: "besi" },
      { jenis: "kotak", pusat: [180, 158.5, 0], ukuran: [5, 3, 36], bahan: "besi" },
    ],
  },
  "Jump Rope": {
    genggam: "x",
    kunci: ([
      [88, 6, 0],
      [95, 0, 90],
      [96, 0, 180],
      [92, 2, 270],
    ] as const).map(([y, naik, tali]) => ({
      pinggul: [120, y, 0],
      badan: -90,
      tangan: [130, y - 3, 28],
      kaki: [123, 151 - naik, 6],
      siku: [-1, -0.4, 0.5],
      lutut: [1, 0.2, 0.15],
      telapak: 30,
      tali,
    })),
    alat: [{ jenis: "talilompat" }],
  },
  "Rowing Machine": {
    tanganZ: 9,
    kakiZ: 8,
    sikuLuar: 0.3,
    lututLuar: 0.2,
    lebar: 20,
    rodaLebar: 8,
    tambahan: [{ jenis: "pegangan", lebar: 30 }],
  },
  Burpee: { tanganZ: 17, kakiZ: 8, siku: [-0.6, -0.3, 0.8], lututLuar: 0.9, genggam: "datar" },
};

export const punya3D = (nama: string) => nama in GERAKAN_3D;

/** Arah kamera dari titik fokus [depan, atas, samping]. */
export const SUDUT_3D: Record<Sudut3D, { label: string; arah: Arah }> = {
  serong: { label: "Serong", arah: [0.8, 0.32, 0.85] },
  samping: { label: "Samping", arah: [0, 0.08, 1] },
  depan: { label: "Depan", arah: [1, 0.16, 0] },
  belakang: { label: "Belakang", arah: [-0.85, 0.3, 0.5] },
  atas: { label: "Atas", arah: [0.25, 1, 0.3] },
};
