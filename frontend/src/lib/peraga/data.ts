/**
 * Pose kunci peraga untuk tiap gerakan di katalog (kunci = nama gerakan, sama dengan backend).
 * Lihat mesin.ts untuk sistem koordinat. Semua ilustrasi dibuat sendiri dari pose manekin.
 */
import {
  arah,
  KAKI,
  LANTAI,
  MATA_KAKI,
  sudutDari,
  UKURAN,
  type Alat,
  type Langkah,
  type Peraga,
  type Pose,
  type Titik,
} from "./mesin";

// --- Pembantu --------------------------------------------------------------------------------------

type Dua = Titik | [Titik, Titik];
const dua = (t: Dua): [Titik, Titik] => (Array.isArray(t[0]) ? (t as [Titik, Titik]) : [t as Titik, t as Titik]);
const geser = (t: Titik, dx: number, dy: number): Titik => [t[0] + dx, t[1] + dy];
const maju = (t: Titik, sudut: number, d: number): Titik => {
  const [c, s] = arah(sudut);
  return [t[0] + c * d, t[1] + s * d];
};
const bahuDari = (pinggul: Titik, badan: number) => maju(pinggul, badan, UKURAN.badan);
const pinggulDari = (bahu: Titik, badan: number) => maju(bahu, badan + 180, UKURAN.badan);
/** Titik di sekitar badan: `sepanjang` dari pinggul ke arah bahu, `depan` ke arah dada. */
const diBadan = (pinggul: Titik, badan: number, sepanjang: number, depan: number) =>
  maju(maju(pinggul, badan, sepanjang), badan + 90, depan);

function pose(pinggul: Titik, badan: number, tangan: Dua, kaki: Dua, lain: Partial<Pose> = {}): Pose {
  return { pinggul, badan, tangan: dua(tangan), kaki: dua(kaki), ...lain };
}

const BERDIRI_Y = MATA_KAKI - KAKI;

/** Berdiri menghadap kanan, telapak rata di lantai pada x + 2. */
function berdiri(o: {
  x?: number;
  turun?: number;
  mundur?: number;
  badan?: number;
  tangan: (bahu: Titik, pinggul: Titik) => Dua;
  kaki?: Dua;
  lain?: Partial<Pose>;
}): Pose {
  const x = o.x ?? 120;
  const pinggul: Titik = [x - (o.mundur ?? 0), BERDIRI_Y + (o.turun ?? 0)];
  const badan = o.badan ?? -90;
  return pose(pinggul, badan, o.tangan(bahuDari(pinggul, badan), pinggul), o.kaki ?? [x + 2, MATA_KAKI], {
    telapak: [0, 0],
    ...o.lain,
  });
}

/** Berdiri menghadap kamera (tampak depan). Tangan dihitung dari [bahu kanan layar, bahu kiri layar]. */
function hadapDepan(o: {
  x?: number;
  turun?: number;
  lebarKaki?: number;
  /** Tangan bergerak melengkung mengitari bahu (lengan terangkat lurus, bukan menekuk di tengah jalan). */
  putarBahu?: boolean;
  tangan: (bahu: [Titik, Titik]) => Dua;
  lain?: Partial<Pose>;
}): Pose {
  const x = o.x ?? 120;
  const pinggul: Titik = [x, BERDIRI_Y + (o.turun ?? 0)];
  const skala = o.lain?.badanSkala ?? 1;
  const pusat = geser(pinggul, 0, -UKURAN.badan * skala - (o.lain?.bahuNaik ?? 0));
  const bahu: [Titik, Titik] = [geser(pusat, UKURAN.bahu, 0), geser(pusat, -UKURAN.bahu, 0)];
  const lk = o.lebarKaki ?? 9;
  const putar = o.putarBahu ? { poros: { tangan: bahu } } : {};
  return pose(pinggul, -90, o.tangan(bahu), [
    [x + lk, MATA_KAKI],
    [x - lk, MATA_KAKI],
  ], { ...putar, ...o.lain });
}

/** Duduk menghadap kamera (tampak depan); lutut membuka ke samping. */
function dudukDepan(tangan: (bahu: [Titik, Titik]) => Dua, lain: Partial<Pose> = {}): Pose {
  const pinggul: Titik = [120, 116];
  const pusat = geser(pinggul, 0, -UKURAN.badan);
  const bahu: [Titik, Titik] = [geser(pusat, UKURAN.bahu, 0), geser(pusat, -UKURAN.bahu, 0)];
  return pose(pinggul, -90, tangan(bahu), [
    [138, MATA_KAKI],
    [102, MATA_KAKI],
  ], lain);
}

/** Badan lurus dari pergelangan kaki sampai bahu (posisi papan) dengan bahu setinggi bahuY. */
function papan(mataKaki: Titik, bahuY: number) {
  const L = KAKI + UKURAN.badan;
  const dy = bahuY - mataKaki[1];
  const bahu: Titik = [mataKaki[0] + Math.sqrt(Math.max(0, L * L - dy * dy)), bahuY];
  const badan = sudutDari(mataKaki, bahu);
  return { pinggul: maju(mataKaki, badan, KAKI), badan, bahu };
}

// Bangku datar: permukaan atas di PAD_Y, pinggul berbaring di x = 132.
const PAD_Y = 129;
const PINGGUL_TELENTANG: Titik = [132, PAD_Y - 6.5];
const BAHU_TELENTANG = bahuDari(PINGGUL_TELENTANG, 180);

function telentang(tangan: (bahu: Titik) => Dua, lain: Partial<Pose> = {}): Pose {
  return pose(PINGGUL_TELENTANG, 180, tangan(BAHU_TELENTANG), [162, MATA_KAKI], { telapak: [0, 0], ...lain });
}

const bangkuDatar: Alat[] = [
  { jenis: "kotak", pusat: [107, PAD_Y + 3], ukuran: [80, 6] },
  { jenis: "garis", a: [78, PAD_Y + 6], b: [78, LANTAI], tebal: 3 },
  { jenis: "garis", a: [138, PAD_Y + 6], b: [138, LANTAI], tebal: 3 },
];

const palang = (y: number): Alat[] => [
  { jenis: "garis", a: [52, y], b: [204, y], tebal: 3.5 },
  { jenis: "garis", a: [58, y], b: [58, LANTAI], tebal: 3 },
  { jenis: "garis", a: [198, y], b: [198, LANTAI], tebal: 3 },
];

const matras = (x: number, lebar: number): Alat => ({
  jenis: "kotak",
  pusat: [x, LANTAI - 1],
  ukuran: [lebar, 2.6],
  gelap: true,
});

/** Dua langkah bolak-balik (gerakan repetisi biasa). */
function rep(a: Pose, labelA: string, b: Pose, labelB: string, waktu: { a?: number; b?: number; tahanA?: number; tahanB?: number } = {}): Langkah[] {
  return [
    { pose: a, label: labelA, detik: waktu.a ?? 1.4, tahan: waktu.tahanA ?? 0.35 },
    { pose: b, label: labelB, detik: waktu.b ?? 1, tahan: waktu.tahanB ?? 0.35 },
  ];
}

/**
 * Siklus jalan/lari di treadmill (tampak samping): n pose berurutan dengan kecepatan rata.
 * Telapak dekat dan jauh berselisih setengah siklus; lengan berayun berlawanan dengan kaki.
 */
function siklusKaki(o: {
  x: number;
  pinggulY: number;
  badan: number;
  langkah: number;
  angkat: number;
  tapak: number;
  periode: number;
  tanah: (x: number) => number;
  kemiringan: number;
  ayun: number;
  lari?: boolean;
  label: string;
}): Langkah[] {
  const n = 8;
  const kaki = (fase: number): { t: Titik; telapak: number } => {
    const f = ((fase % 1) + 1) % 1;
    if (f < o.tapak) {
      const x = o.x + o.langkah - (2 * o.langkah * f) / o.tapak;
      return { t: [x, o.tanah(x)], telapak: o.kemiringan };
    }
    const s = (f - o.tapak) / (1 - o.tapak);
    const x = o.x - o.langkah + 2 * o.langkah * (0.5 - 0.5 * Math.cos(Math.PI * s));
    return { t: [x, o.tanah(x) - o.angkat * Math.sin(Math.PI * s)], telapak: o.kemiringan + (o.lari ? 25 : 10) * Math.sin(Math.PI * s) };
  };
  return Array.from({ length: n }, (_, k): Langkah => {
    const fase = k / n;
    const dekat = kaki(fase);
    const jauh = kaki(fase + 0.5);
    const pinggul: Titik = [o.x, o.pinggulY - (o.lari ? 3 : 1.2) * Math.cos(4 * Math.PI * fase)];
    const bahu = bahuDari(pinggul, o.badan);
    const tangan = (kakiX: number): Titik =>
      o.lari ? geser(bahu, 6 - (kakiX - o.x) * o.ayun, 24) : geser(bahu, 2 - (kakiX - o.x) * o.ayun, 40);
    return {
      pose: pose(pinggul, o.badan, [tangan(dekat.t[0]), tangan(jauh.t[0])], [dekat.t, jauh.t], {
        telapak: [dekat.telapak, jauh.telapak],
      }),
      label: o.label,
      detik: o.periode / n,
      tahan: 0,
    };
  });
}

// --- Data gerakan ----------------------------------------------------------------------------------

const BAR = { jenis: "piring", di: "tangan" } as const satisfies Alat;
const BAR_KECIL = { jenis: "piring", di: "tangan", r: 11 } as const satisfies Alat;
const DUMBEL = { jenis: "dumbel" } as const satisfies Alat;

function benchPress(alat: Alat): Peraga {
  return {
    tampak: "samping",
    alat: [...bangkuDatar, alat],
    // Punggung bawah melengkung (arch) dan dada terangkat; bokong & punggung atas tetap di bench.
    langkah: rep(
      telentang((b) => geser(b, 2, -41), { lengkung: 8 }),
      "Bahu ditarik ke bawah, punggung bawah melengkung, dada naik · dorong sampai lengan lurus · buang napas",
      telentang((b) => geser(b, 8, -13), { lengkung: 8 }),
      "Turunkan pelan ke dada bawah, siku ±45° dari badan · tarik napas",
      { a: 1, b: 1.6 },
    ),
  };
}

function pullUp(labelAtas: string): Peraga {
  return {
    tampak: "samping",
    alat: palang(16),
    langkah: rep(
      pose([120, 97], -90, [121, 17], [106, 140]),
      "Turun pelan sampai lengan lurus · tarik napas",
      pose([117, 62], -95, [121, 17], [103, 105]),
      labelAtas,
      { a: 1.6, b: 1.1, tahanA: 0.4, tahanB: 0.3 },
    ),
  };
}

function curl(alat: Alat): Peraga {
  const siku: Titik = [121, 78];
  return {
    tampak: "samping",
    alat: [alat],
    langkah: rep(
      berdiri({ tangan: () => maju(siku, 80, 20), lain: { poros: { tangan: siku } } }),
      "Turunkan pelan sampai lengan hampir lurus · tarik napas",
      berdiri({ tangan: () => maju(siku, -55, 20), lain: { poros: { tangan: siku } } }),
      "Angkat dengan menekuk siku — siku tetap di samping badan · buang napas",
      { a: 1.5, b: 1 },
    ),
  };
}

// Incline: sandaran 35°.
const PINGGUL_INCLINE: Titik = [132, 121];
const BAHU_INCLINE = bahuDari(PINGGUL_INCLINE, -145);

// Leg press 45°.
const PINGGUL_LEG_PRESS: Titik = [100, 118];

// Squat dengan bar di punggung.
const squatPose = (pinggul: Titik, badan: number) =>
  pose(pinggul, badan, geser(bahuDari(pinggul, badan), -4, -2), [123, MATA_KAKI], { telapak: [0, 0], sikuBalik: true });

// Plank: siku di lantai tepat di bawah bahu.
const PLANK = papan([55, 151], 134);
const TANGAN_PLANK: Titik = [PLANK.bahu[0] + 20, MATA_KAKI + 0.5];

// Side plank (tampak depan): badan miring, sisi 0 (kanan layar) menempel lantai.
const SIDE_PLANK_ATAS = pose(
  [110.2, 135.7],
  -20,
  [
    [154, 157],
    [141.8, 69.4],
  ],
  [
    [52, 154.5],
    [49.3, 149.9],
  ],
);

// Pedal sepeda.
const ENGKOL: Titik = [142, 138];

export const PERAGA: Record<string, Peraga> = {
  // ---------------------------------------------------------------- Dada
  "Bench Press": benchPress(BAR),
  "Dumbbell Bench Press": benchPress(DUMBEL),
  "Incline Dumbbell Press": {
    tampak: "samping",
    alat: [
      { jenis: "kotak", pusat: maju(maju(PINGGUL_INCLINE, -145, 25), -235, 9.5), ukuran: [62, 6], sudut: -145 },
      { jenis: "kotak", pusat: [138, 130.5], ukuran: [26, 6] },
      { jenis: "garis", a: [138, 133], b: [146, LANTAI], tebal: 3 },
      { jenis: "garis", a: [112, 128], b: [104, LANTAI], tebal: 3 },
      DUMBEL,
    ],
    langkah: rep(
      pose(PINGGUL_INCLINE, -145, geser(BAHU_INCLINE, 3, -41), [166, MATA_KAKI], { telapak: [0, 0] }),
      "Dorong lurus ke atas sampai lengan lurus · buang napas",
      pose(PINGGUL_INCLINE, -145, geser(BAHU_INCLINE, 7, -7), [166, MATA_KAKI], { telapak: [0, 0] }),
      "Turunkan pelan ke samping dada atas · tarik napas",
      { a: 1, b: 1.6 },
    ),
  },
  "Chest Fly": {
    tampak: "depan",
    tanpaLantai: true,
    catatan: "Tampak atas",
    alat: [{ jenis: "kotak", pusat: [120, 78], ukuran: [28, 96] }, DUMBEL],
    langkah: rep(
      pose([120, 104], -90, [
        [126, 70],
        [114, 70],
      ], [
        [134, 160],
        [106, 160],
      ], { lenganSkala: 0.32 }),
      "Satukan dumbbell di atas dada seperti memeluk · buang napas",
      pose([120, 104], -90, [
        [170, 72],
        [70, 72],
      ], [
        [134, 160],
        [106, 160],
      ]),
      "Buka lengan lebar, siku sedikit tekuk, sampai dada meregang · tarik napas",
      { a: 1.2, b: 1.6 },
    ),
  },
  "Push Up": (() => {
    const mk: Titik = [55, 151];
    const atas = papan(mk, 116);
    const bawah = papan(mk, 145);
    const tangan: Titik = [151, 158];
    return {
      tampak: "samping",
      langkah: rep(
        pose(atas.pinggul, atas.badan, tangan, mk, { telapak: [80, 80] }),
        "Dorong lantai sampai lengan lurus · buang napas",
        pose(bawah.pinggul, bawah.badan, tangan, mk, { telapak: [80, 80] }),
        "Turunkan dada sampai hampir menyentuh lantai, badan tetap lurus · tarik napas",
        { a: 1, b: 1.4 },
      ),
    } satisfies Peraga;
  })(),
  "Chest Press Machine": (() => {
    const pinggul: Titik = [100, 114];
    const bahu = bahuDari(pinggul, -95);
    return {
      tampak: "samping",
      alat: [
        { jenis: "kotak", pusat: [104, 123.5], ukuran: [30, 6] },
        { jenis: "kotak", pusat: [89, 86], ukuran: [6, 50], sudut: -5 },
        { jenis: "garis", a: [104, 126], b: [104, LANTAI], tebal: 3 },
        { jenis: "garis", a: [90, 110], b: [90, LANTAI], tebal: 3 },
        { jenis: "kabel", dari: [112, 28], ke: "tangan", tebal: 3 },
      ],
      langkah: rep(
        pose(pinggul, -95, geser(bahu, 13, 4), [128, MATA_KAKI], { telapak: [0, 0] }),
        "Kembalikan pelan sampai tangan di samping dada · tarik napas",
        pose(pinggul, -95, geser(bahu, 41, 4), [128, MATA_KAKI], { telapak: [0, 0] }),
        "Dorong pegangan lurus ke depan, punggung tetap menempel · buang napas",
        { a: 1.5, b: 1 },
      ),
    } satisfies Peraga;
  })(),
  "Pec Deck": {
    tampak: "depan",
    catatan: "Tampak depan",
    alat: [
      { jenis: "kotak", pusat: [120, 84], ukuran: [30, 58] },
      { jenis: "kotak", pusat: [120, 125.5], ukuran: [46, 6] },
      { jenis: "garis", a: [120, 128], b: [120, LANTAI], tebal: 3 },
      { jenis: "bantalan", ruas: "lenganBawah0", dari: 0, ke: 0.9, n: 0, tebal: 11 },
      { jenis: "bantalan", ruas: "lenganBawah1", dari: 0, ke: 0.9, n: 0, tebal: 11 },
    ],
    langkah: rep(
      dudukDepan((b) => [geser(b[0], 23, -19), geser(b[1], -23, -19)]),
      "Buka pelan sampai dada meregang, siku setinggi dada · tarik napas",
      // Lengan atas menunjuk ke kamera, jadi terlihat lebih pendek.
      dudukDepan((b) => [geser(b[0], -5, -12), geser(b[1], 5, -12)], { lenganSkala: 0.62 }),
      "Rapatkan lengan di depan dada, tahan 1 detik · buang napas",
      { a: 1.5, b: 1, tahanB: 0.6 },
    ),
  },
  "Cable Crossover": {
    tampak: "depan",
    catatan: "Tampak depan",
    alat: [
      { jenis: "garis", a: [190, 8], b: [190, LANTAI], tebal: 4 },
      { jenis: "garis", a: [50, 8], b: [50, LANTAI], tebal: 4 },
      { jenis: "kabel", dari: [186, 22], ke: "tangan0" },
      { jenis: "kabel", dari: [54, 22], ke: "tangan1" },
    ],
    langkah: rep(
      hadapDepan({ putarBahu: true, tangan: (b) => [geser(b[0], 34, -12), geser(b[1], -34, -12)] }),
      "Buka lengan lebar ke atas-samping, dada meregang · tarik napas",
      hadapDepan({ putarBahu: true, tangan: (b) => [geser(b[0], -7, 46), geser(b[1], 7, 46)] }),
      "Tarik pegangan turun menyilang di depan perut, siku sedikit tekuk · buang napas",
      { a: 1.5, b: 1.1 },
    ),
  },

  // ---------------------------------------------------------------- Punggung
  Deadlift: {
    tampak: "samping",
    sampul: 0,
    alat: [BAR],
    langkah: [
      {
        // Posisi awal: lutut menekuk dalam, pinggul turun dekat bar, dada naik, bahu di atas bar.
        pose: pose([98, 125], -37, [129, 145], [124, MATA_KAKI], { telapak: [0, 0], kepala: -2 }),
        label: "Lewat lutut, tekuk lutut sampai bar di lantai · pinggul turun, dada naik, punggung lurus",
        detik: 0.9,
        tahan: 0.8,
      },
      {
        // Bar setinggi lutut: tulang kering tegak, sudut punggung hampir tidak berubah.
        pose: pose([102, 104.5], -42, [131, 120], [124, MATA_KAKI], { telapak: [0, 0], kepala: 0 }),
        label: "Dorong lantai dengan kaki · dada dan pinggul naik bersamaan",
        detik: 0.9,
        tahan: 0.1,
      },
      {
        pose: berdiri({ x: 122, tangan: (b) => geser(b, 8, 41) }),
        label: "Dorong pinggul maju sampai berdiri tegak, kencangkan bokong · buang napas",
        detik: 0.8,
        tahan: 0.6,
      },
      {
        pose: pose([102, 104.5], -42, [131, 120], [124, MATA_KAKI], { telapak: [0, 0], kepala: 0 }),
        label: "Dorong pinggul ke belakang dulu, bar menyusuri paha · tarik napas",
        detik: 1,
        tahan: 0.1,
      },
    ],
  },
  // Tampak depan supaya kaki yang lebar dan lutut yang membuka ke luar terlihat. Badan condong ke kamera,
  // jadi panjang badan yang terlihat dipendekkan (badanSkala ≈ sin sudut badan).
  "Sumo Deadlift": (() => {
    const tangan = (y: number) => (): [Titik, Titik] => [
      [129, y],
      [111, y],
    ];
    const bawah = hadapDepan({ turun: 37, lebarKaki: 27, tangan: tangan(145), lain: { badanSkala: 0.73 } });
    const tengahan = hadapDepan({ turun: 22, lebarKaki: 27, tangan: tangan(124), lain: { badanSkala: 0.87 } });
    return {
      tampak: "depan",
      catatan: "Tampak depan",
      sampul: 0,
      alat: [{ jenis: "barDepan", lebar: 50 }],
      langkah: [
        {
          pose: bawah,
          label: "Kaki lebar, jari & lutut mengarah keluar · genggam bar di dalam lutut, dada tegak, punggung lurus",
          detik: 0.9,
          tahan: 0.8,
        },
        { pose: tengahan, label: "Dorong lantai ke samping, lutut tetap keluar · bar naik lurus", detik: 0.9, tahan: 0.1 },
        {
          pose: hadapDepan({ turun: 3.5, lebarKaki: 27, tangan: tangan(102) }),
          label: "Berdiri tegak, kencangkan bokong · buang napas",
          detik: 0.8,
          tahan: 0.6,
        },
        { pose: tengahan, label: "Turun terkendali: pinggul ke belakang, lutut tetap keluar · tarik napas", detik: 1, tahan: 0.1 },
      ],
    } satisfies Peraga;
  })(),
  "Lat Pulldown": (() => {
    const pinggul: Titik = [110, 118];
    const bahu = bahuDari(pinggul, -100);
    return {
      tampak: "samping",
      alat: [
        { jenis: "garis", a: [84, 4], b: [84, LANTAI], tebal: 4 },
        { jenis: "garis", a: [84, 6], b: [116, 6], tebal: 3 },
        { jenis: "kotak", pusat: [108, 127], ukuran: [26, 6] },
        { jenis: "garis", a: [108, 130], b: [108, LANTAI], tebal: 3 },
        { jenis: "kotak", ikut: "lutut0", pusat: [0, -9], ukuran: [16, 5] },
        { jenis: "kabel", dari: [112, 9], ke: "tangan" },
      ],
      langkah: rep(
        pose(pinggul, -100, maju(bahu, -82, 41), [140, MATA_KAKI], { telapak: [0, 0] }),
        "Kembalikan pelan sampai lengan lurus · tarik napas",
        pose(pinggul, -100, geser(bahu, 10, 2), [140, MATA_KAKI], { telapak: [0, 0] }),
        "Tarik bar ke dada atas, siku turun ke samping badan · buang napas",
        { a: 1.6, b: 1.1 },
      ),
    } satisfies Peraga;
  })(),
  "Barbell Row": (() => {
    const pinggul: Titik = [104, 100];
    const bahu = bahuDari(pinggul, -20);
    return {
      tampak: "samping",
      alat: [BAR],
      langkah: rep(
        pose(pinggul, -20, geser(bahu, -1, 41), [124, MATA_KAKI], { telapak: [0, 0] }),
        "Turunkan bar sampai lengan lurus, punggung tetap datar · tarik napas",
        pose(pinggul, -20, [127, 101], [124, MATA_KAKI], { telapak: [0, 0] }),
        "Tarik bar ke perut bawah dada, rapatkan tulang belikat · buang napas",
        { a: 1.4, b: 1 },
      ),
    } satisfies Peraga;
  })(),
  "Pull Up": pullUp("Tarik badan sampai dagu melewati palang, siku ke bawah · buang napas"),
  "Chin Up": pullUp("Genggaman menghadap badan: tarik sampai dagu melewati palang · buang napas"),
  "Seated Cable Row": (() => {
    const pinggul: Titik = [96, 138];
    const kaki: Titik = [150, 142];
    return {
      tampak: "samping",
      alat: [
        { jenis: "kotak", pusat: [98, 147.5], ukuran: [32, 6] },
        { jenis: "garis", a: [190, 96], b: [190, LANTAI], tebal: 4 },
        { jenis: "kotak", pusat: [157, 141], ukuran: [4, 22], sudut: -20 },
        { jenis: "kabel", dari: [186, 131], ke: "tangan" },
      ],
      langkah: rep(
        pose(pinggul, -75, maju(bahuDari(pinggul, -75), 12, 41), kaki, { telapak: [-70, -70] }),
        "Luruskan lengan ke depan, badan sedikit condong · tarik napas",
        pose(pinggul, -95, geser(bahuDari(pinggul, -95), 14, 18), kaki, { telapak: [-70, -70] }),
        "Tarik pegangan ke perut, dada tegak, rapatkan belikat · buang napas",
        { a: 1.5, b: 1 },
      ),
    } satisfies Peraga;
  })(),
  "One Arm Dumbbell Row": (() => {
    const pinggul: Titik = [95, 97];
    const kaki: [Titik, Titik] = [
      [110, MATA_KAKI],
      [64, 128],
    ];
    const tanganBangku: Titik = [137, 128];
    return {
      tampak: "samping",
      alat: [
        { jenis: "kotak", pusat: [94, 135], ukuran: [90, 6] },
        { jenis: "garis", a: [56, 138], b: [56, LANTAI], tebal: 3 },
        { jenis: "garis", a: [130, 138], b: [130, LANTAI], tebal: 3 },
        { jenis: "dumbel", di: 0 },
      ],
      langkah: rep(
        pose(pinggul, -5, [[134, 134], tanganBangku], kaki, { telapak: [0, null] }),
        "Turunkan pelan sampai lengan lurus · tarik napas",
        pose(pinggul, -5, [[117, 106], tanganBangku], kaki, { telapak: [0, null] }),
        "Tarik dumbbell ke pinggul, siku dekat badan · buang napas",
        { a: 1.4, b: 1 },
      ),
    } satisfies Peraga;
  })(),
  "Back Extension": (() => {
    const pinggul: Titik = [120, 100];
    const kaki: Titik = [76, 144];
    const p = (badan: number) =>
      pose(pinggul, badan, diBadan(pinggul, badan, 30, 9), kaki, { poros: { tangan: pinggul } });
    return {
      tampak: "samping",
      alat: [
        { jenis: "kotak", pusat: [122.5, 111], ukuran: [28, 6], sudut: -45 },
        { jenis: "roda", pusat: [71, 139], r: 4.5, isi: true },
        { jenis: "kotak", pusat: [84, 152], ukuran: [16, 4], sudut: 45 },
        { jenis: "garis", a: [124, 116], b: [114, LANTAI], tebal: 3 },
        { jenis: "garis", a: [86, 154], b: [90, LANTAI], tebal: 3 },
      ],
      langkah: rep(
        p(75),
        "Turunkan badan pelan dengan menekuk pinggul · tarik napas",
        p(-45),
        "Angkat badan sampai lurus dengan kaki, jangan melengkung berlebihan · buang napas",
        { a: 1.5, b: 1.1 },
      ),
    } satisfies Peraga;
  })(),

  // ---------------------------------------------------------------- Kaki
  Squat: {
    tampak: "samping",
    alat: [{ jenis: "piring", di: "bahu", geser: [-5, 0] }],
    langkah: rep(
      squatPose([121, BERDIRI_Y], -86),
      "Dorong lantai sampai berdiri tegak · buang napas",
      squatPose([105, 128], -52),
      "Turun: pinggul ke belakang-bawah sampai paha sejajar lantai, lutut searah jari · tarik napas",
      { a: 1.1, b: 1.6 },
    ),
  },
  "Goblet Squat": {
    tampak: "samping",
    alat: [{ jenis: "kettlebell" }],
    langkah: rep(
      berdiri({ x: 121, tangan: (b) => geser(b, 9, 10) }),
      "Dorong lantai sampai berdiri tegak · buang napas",
      pose([105, 126], -62, geser(bahuDari([105, 126], -62), 9, 10), [123, MATA_KAKI], { telapak: [0, 0] }),
      "Turun sedalam mungkin, dada tegak, siku di antara lutut · tarik napas",
      { a: 1.1, b: 1.6 },
    ),
  },
  "Leg Press": {
    tampak: "samping",
    alat: [
      { jenis: "kotak", pusat: maju(maju(PINGGUL_LEG_PRESS, -150, 22), 120, 9.5), ukuran: [50, 6], sudut: -150 },
      { jenis: "kotak", pusat: [105, 127], ukuran: [22, 6], sudut: -12 },
      { jenis: "garis", a: [116, 128], b: [168, 76], tebal: 4 },
      { jenis: "garis", a: [100, 130], b: [100, LANTAI], tebal: 3 },
      { jenis: "garis", a: [168, 76], b: [176, LANTAI], tebal: 3 },
      { jenis: "kotak", ikut: "kaki", pusat: [1, -6.5], ukuran: [6, 30], sudut: -45, lapis: "depan" },
    ],
    langkah: rep(
      pose(PINGGUL_LEG_PRESS, -150, [106, 114], maju(PINGGUL_LEG_PRESS, -45, 60), { telapak: [-135, -135] }),
      "Dorong lewat tumit sampai kaki hampir lurus — jangan kunci lutut · buang napas",
      pose(PINGGUL_LEG_PRESS, -150, [106, 114], maju(PINGGUL_LEG_PRESS, -45, 30), { telapak: [-135, -135] }),
      "Turunkan pelan sampai lutut ±90° · tarik napas",
      { a: 1.1, b: 1.6 },
    ),
  },
  Lunges: (() => {
    const kaki: [Titik, Titik] = [
      [150, MATA_KAKI],
      [96, 150],
    ];
    const p = (y: number) =>
      pose([123, y], -90, geser([123, y], 3, -4), kaki, { telapak: [0, 53] });
    return {
      tampak: "samping",
      langkah: rep(
        p(101),
        "Dorong lewat tumit depan, kembali naik · buang napas",
        p(124),
        "Turunkan pinggul sampai kedua lutut ±90°, badan tegak · tarik napas",
        { a: 1.1, b: 1.4 },
      ),
    } satisfies Peraga;
  })(),
  "Leg Curl": (() => {
    const pinggul: Titik = [96, 112];
    const lutut: Titik = [65, 114];
    const p = (sudut: number) =>
      pose(pinggul, 0, [152, 124], maju(lutut, sudut, UKURAN.betis), { poros: { kaki: lutut } });
    return {
      tampak: "samping",
      alat: [
        { jenis: "kotak", pusat: [112, 121.5], ukuran: [92, 6] },
        { jenis: "garis", a: [74, 124], b: [74, LANTAI], tebal: 3 },
        { jenis: "garis", a: [150, 124], b: [150, LANTAI], tebal: 3 },
        { jenis: "roda", ikut: { ruas: "betis0", f: 0.9, n: -6.5 }, r: 4.5, isi: true, lapis: "depan" },
      ],
      langkah: rep(
        p(176),
        "Turunkan pelan sampai kaki lurus · tarik napas",
        p(-70),
        "Tekuk lutut, tarik tumit ke arah bokong, pinggul tetap menempel · buang napas",
        { a: 1.5, b: 1 },
      ),
    } satisfies Peraga;
  })(),
  "Leg Extension": (() => {
    const pinggul: Titik = [100, 112];
    const lutut: Titik = [131, 114];
    const p = (sudut: number) =>
      pose(pinggul, -95, [112, 118], maju(lutut, sudut, UKURAN.betis), { poros: { kaki: lutut } });
    return {
      tampak: "samping",
      alat: [
        { jenis: "kotak", pusat: [110, 121.5], ukuran: [40, 6] },
        { jenis: "kotak", pusat: [89, 92], ukuran: [6, 46], sudut: -5 },
        { jenis: "garis", a: [110, 124], b: [110, LANTAI], tebal: 3 },
        { jenis: "garis", a: [89, 114], b: [89, LANTAI], tebal: 3 },
        { jenis: "roda", ikut: { ruas: "betis0", f: 0.88, n: 6.5 }, r: 4.5, isi: true, lapis: "depan" },
      ],
      langkah: rep(
        p(100),
        "Turunkan pelan · tarik napas",
        p(5),
        "Luruskan lutut sampai kaki lurus, tahan sebentar · buang napas",
        { a: 1.5, b: 1, tahanB: 0.6 },
      ),
    } satisfies Peraga;
  })(),
  "Romanian Deadlift": {
    tampak: "samping",
    alat: [BAR],
    langkah: rep(
      berdiri({ x: 122, tangan: (b) => geser(b, 8, 41) }),
      "Dorong pinggul ke depan sampai berdiri tegak · remas bokong",
      pose([106, 99], -12, geser(bahuDari([106, 99], -12), -1, 42), [124, MATA_KAKI], { telapak: [0, 0] }),
      "Dorong pinggul ke belakang, bar turun menyusuri paha sampai di bawah lutut · punggung lurus",
      { a: 1.2, b: 1.6 },
    ),
  },
  "Hip Thrust": (() => {
    const bahu: Titik = [92, 118];
    const p = (badan: number) => {
      const pinggul = pinggulDari(bahu, badan);
      return pose(pinggul, badan, maju(pinggul, badan + 90, 9), [150, MATA_KAKI], { telapak: [0, 0], kepala: 15 });
    };
    return {
      tampak: "samping",
      alat: [
        { jenis: "kotak", pusat: [72, 127.5], ukuran: [36, 6] },
        { jenis: "garis", a: [60, 130], b: [60, LANTAI], tebal: 3 },
        { jenis: "garis", a: [84, 130], b: [84, LANTAI], tebal: 3 },
        { jenis: "piring", di: "pinggul", geser: [10, 0] },
      ],
      langkah: rep(
        p(-140),
        "Turunkan pinggul pelan · tarik napas",
        p(180),
        "Dorong lewat tumit, angkat pinggul sampai lurus lutut–bahu, remas bokong · buang napas",
        { a: 1.4, b: 1, tahanB: 0.6 },
      ),
    } satisfies Peraga;
  })(),
  "Calf Raise": {
    tampak: "samping",
    langkah: rep(
      berdiri({ tangan: (b) => geser(b, 2, 41) }),
      "Turunkan tumit pelan · tarik napas",
      pose([123.6, 86.4], -90, geser(bahuDari([123.6, 86.4], -90), 2, 41), [125.6, 148.3], { telapak: [50, 50] }),
      "Jinjit setinggi mungkin, tahan 1 detik · buang napas",
      { a: 1.2, b: 0.8, tahanB: 0.8 },
    ),
  },

  // ---------------------------------------------------------------- Bahu
  "Overhead Press": {
    tampak: "samping",
    alat: [BAR],
    langkah: rep(
      berdiri({ tangan: (b) => geser(b, 6, -3), lain: { kepala: -10 } }),
      "Turunkan bar ke dada atas, kepala sedikit mundur · tarik napas",
      berdiri({ tangan: (b) => geser(b, 1, -42) }),
      "Dorong bar lurus ke atas kepala sampai siku lurus · buang napas",
      { a: 1.5, b: 1 },
    ),
  },
  "Dumbbell Shoulder Press": {
    tampak: "depan",
    catatan: "Tampak depan",
    alat: [
      { jenis: "kotak", pusat: [120, 84], ukuran: [30, 58] },
      { jenis: "kotak", pusat: [120, 125.5], ukuran: [46, 6] },
      { jenis: "garis", a: [120, 128], b: [120, LANTAI], tebal: 3 },
      DUMBEL,
    ],
    langkah: rep(
      dudukDepan((b) => [geser(b[0], 18, -16), geser(b[1], -18, -16)]),
      "Turunkan pelan sampai siku setinggi bahu · tarik napas",
      dudukDepan((b) => [geser(b[0], 4, -41), geser(b[1], -4, -41)]),
      "Dorong dumbbell ke atas kepala sampai lengan lurus · buang napas",
      { a: 1.5, b: 1 },
    ),
  },
  "Lateral Raise": {
    tampak: "depan",
    catatan: "Tampak depan",
    alat: [DUMBEL],
    langkah: rep(
      hadapDepan({ putarBahu: true, tangan: (b) => [geser(b[0], 4, 40), geser(b[1], -4, 40)] }),
      "Turunkan pelan ke samping paha · tarik napas",
      hadapDepan({ putarBahu: true, tangan: (b) => [geser(b[0], 40, 6), geser(b[1], -40, 6)] }),
      "Angkat ke samping sampai setinggi bahu, siku sedikit tekuk · buang napas",
      { a: 1.6, b: 1 },
    ),
  },
  "Front Raise": (() => {
    const bahu: Titik = [120, BERDIRI_Y - UKURAN.badan];
    return {
      tampak: "samping",
      alat: [DUMBEL],
      langkah: rep(
        berdiri({ tangan: () => maju(bahu, 84, 41.8), lain: { poros: { tangan: bahu } } }),
        "Turunkan pelan ke depan paha · tarik napas",
        berdiri({ tangan: () => maju(bahu, -3, 41.8), lain: { poros: { tangan: bahu } } }),
        "Angkat lurus ke depan sampai setinggi bahu · buang napas",
        { a: 1.6, b: 1 },
      ),
    } satisfies Peraga;
  })(),
  Shrug: {
    tampak: "depan",
    dariBelakang: true,
    catatan: "Tampak belakang",
    alat: [DUMBEL],
    langkah: rep(
      hadapDepan({ tangan: (b) => [geser(b[0], 3, 41), geser(b[1], -3, 41)] }),
      "Turunkan bahu pelan · tarik napas",
      hadapDepan({ tangan: (b) => [geser(b[0], 3, 41), geser(b[1], -3, 41)], lain: { bahuNaik: 5 } }),
      "Angkat bahu lurus ke arah telinga, tahan 1 detik · buang napas",
      { a: 1.2, b: 0.8, tahanB: 0.8 },
    ),
  },
  "Face Pull": {
    tampak: "depan",
    dariBelakang: true,
    tanganDiBalik: true,
    catatan: "Tampak belakang · tali kabel dari depan setinggi wajah",
    alat: [{ jenis: "tali", lapis: "belakang" }],
    langkah: rep(
      hadapDepan({ tangan: (b) => [geser(b[0], -7, 8), geser(b[1], 7, 8)], lain: { lenganSkala: 0.3 } }),
      "Luruskan lengan ke depan pelan · tarik napas",
      hadapDepan({ tangan: (b) => [geser(b[0], 8, -20), geser(b[1], -8, -20)] }),
      "Tarik tali ke wajah, siku tinggi & membuka ke samping · buang napas",
      { a: 1.4, b: 1, tahanB: 0.5 },
    ),
  },
  "Rear Delt Fly": {
    tampak: "depan",
    dariBelakang: true,
    catatan: "Tampak belakang · badan condong ±45°",
    alat: [DUMBEL],
    langkah: rep(
      hadapDepan({ putarBahu: true, turun: 1.5, tangan: (b) => [geser(b[0], 2, 41), geser(b[1], -2, 41)], lain: { badanSkala: 0.5 } }),
      "Turunkan pelan di bawah dada · tarik napas",
      hadapDepan({ putarBahu: true, turun: 1.5, tangan: (b) => [geser(b[0], 40, 4), geser(b[1], -40, 4)], lain: { badanSkala: 0.5 } }),
      "Angkat ke samping sampai sejajar badan, rapatkan belikat · buang napas",
      { a: 1.5, b: 1 },
    ),
  },

  // ---------------------------------------------------------------- Lengan
  "Barbell Curl": curl(BAR_KECIL),
  "Hammer Curl": curl(DUMBEL),
  "Tricep Pushdown": (() => {
    const siku = maju(bahuDari([118, BERDIRI_Y], -84), 88, UKURAN.lenganAtas);
    return {
      tampak: "samping",
      alat: [
        { jenis: "garis", a: [156, 4], b: [156, LANTAI], tebal: 4 },
        { jenis: "garis", a: [156, 5], b: [146, 5], tebal: 3 },
        { jenis: "kabel", dari: [148, 9], ke: "tangan" },
      ],
      langkah: rep(
        berdiri({ x: 118, badan: -84, tangan: () => maju(siku, -40, 20), lain: { poros: { tangan: siku } } }),
        "Biarkan tangan naik pelan sampai siku ±90° · tarik napas",
        berdiri({ x: 118, badan: -84, tangan: () => maju(siku, 80, 20), lain: { poros: { tangan: siku } } }),
        "Dorong ke bawah sampai lengan lurus, siku menempel badan · buang napas",
        { a: 1.4, b: 1 },
      ),
    } satisfies Peraga;
  })(),
  Dips: {
    tampak: "samping",
    alat: [
      { jenis: "garis", a: [70, 88], b: [176, 88], tebal: 4 },
      { jenis: "garis", a: [80, 88], b: [80, LANTAI], tebal: 3 },
      { jenis: "garis", a: [166, 88], b: [166, LANTAI], tebal: 3 },
    ],
    langkah: rep(
      pose([120, 83], -90, [121, 86], [104, 123]),
      "Dorong naik sampai lengan lurus · buang napas",
      pose([120, 103], -60, [121, 86], [102, 142]),
      "Turun pelan sampai lengan atas sejajar lantai, badan sedikit condong · tarik napas",
      { a: 1, b: 1.5 },
    ),
  },
  "Preacher Curl": (() => {
    const pinggul: Titik = [100, 116];
    const bahu = bahuDari(pinggul, -80);
    const siku = maju(bahu, 50, UKURAN.lenganAtas);
    const p = (sudut: number) =>
      pose(pinggul, -80, maju(siku, sudut, 20), [132, MATA_KAKI], { telapak: [0, 0], poros: { tangan: siku } });
    return {
      tampak: "samping",
      alat: [
        { jenis: "kotak", pusat: maju(maju(bahu, 50, 13), 140, 6.5), ukuran: [30, 6], sudut: 50, lapis: "tengah" },
        { jenis: "garis", a: [112, 100], b: [112, LANTAI], tebal: 3 },
        { jenis: "kotak", pusat: [98, 125.5], ukuran: [24, 6] },
        { jenis: "garis", a: [98, 128], b: [98, LANTAI], tebal: 3 },
        BAR_KECIL,
      ],
      langkah: rep(
        p(45),
        "Turunkan pelan sampai lengan hampir lurus · tarik napas",
        p(-75),
        "Tekuk siku, angkat bar ke arah bahu — lengan atas tetap menempel bantalan · buang napas",
        { a: 1.6, b: 1 },
      ),
    } satisfies Peraga;
  })(),
  "Skull Crusher": (() => {
    const siku = maju(BAHU_TELENTANG, -100, UKURAN.lenganAtas);
    const p = (sudut: number) => telentang(() => maju(siku, sudut, 20), { poros: { tangan: siku } });
    return {
      tampak: "samping",
      alat: [...bangkuDatar, BAR_KECIL],
      langkah: rep(
        p(-105),
        "Luruskan siku sampai bar di atas dahi · buang napas",
        p(165),
        "Tekuk siku pelan, turunkan bar ke arah dahi — lengan atas diam · tarik napas",
        { a: 1, b: 1.6 },
      ),
    } satisfies Peraga;
  })(),
  "Overhead Tricep Extension": (() => {
    const siku = maju([120, BERDIRI_Y - UKURAN.badan], -95, UKURAN.lenganAtas);
    return {
      tampak: "samping",
      alat: [{ jenis: "dumbel", di: 0 }],
      langkah: rep(
        berdiri({ tangan: () => maju(siku, -100, 20), lain: { poros: { tangan: siku } } }),
        "Luruskan siku, dorong dumbbell ke atas kepala · buang napas",
        berdiri({ tangan: () => maju(siku, 100, 20), lain: { poros: { tangan: siku } } }),
        "Turunkan pelan ke belakang kepala, siku tetap menunjuk ke atas · tarik napas",
        { a: 1, b: 1.6 },
      ),
    } satisfies Peraga;
  })(),

  // ---------------------------------------------------------------- Perut
  Plank: {
    tampak: "samping",
    alat: [matras(110, 150)],
    langkah: [
      {
        pose: pose(pinggulDari(PLANK.bahu, 5), 5, TANGAN_PLANK, [63, 153.5], { telapak: [178, 178] }),
        label: "Tumpu siku tepat di bawah bahu, lutut di lantai",
        detik: 1,
        tahan: 0.8,
      },
      {
        pose: pose(PLANK.pinggul, PLANK.badan, TANGAN_PLANK, [55, 151], { telapak: [80, 80] }),
        label: "Angkat lutut: badan lurus kepala–tumit, perut dikencangkan · tahan",
        detik: 1,
        tahan: 3,
      },
    ],
  },
  "Side Plank": {
    tampak: "depan",
    catatan: "Tampak depan",
    alat: [matras(105, 150)],
    langkah: [
      {
        pose: pose([113, 149.5], -28, [[154, 157], [140, 76]], SIDE_PLANK_ATAS.kaki),
        label: "Berbaring miring, siku tepat di bawah bahu",
        detik: 1,
        tahan: 0.8,
      },
      {
        pose: SIDE_PLANK_ATAS,
        label: "Angkat pinggul sampai badan lurus · tahan, jangan sampai pinggul turun",
        detik: 1,
        tahan: 3,
      },
    ],
  },
  "Hanging Leg Raise": (() => {
    const pinggul: Titik = [119, 89];
    return {
      tampak: "samping",
      alat: palang(10),
      langkah: rep(
        pose(pinggul, -90, [121, 11], [120, 151], { poros: { kaki: pinggul } }),
        "Turunkan kaki pelan, jangan berayun · tarik napas",
        pose(pinggul, -100, [121, 11], maju(pinggul, -4, 61.5), { poros: { kaki: pinggul } }),
        "Angkat kaki lurus sampai sejajar lantai, perut dikencangkan · buang napas",
        { a: 1.6, b: 1.1 },
      ),
    } satisfies Peraga;
  })(),
  "Cable Crunch": (() => {
    const pinggul: Titik = [110, 125];
    const kaki: Titik = [79, 155];
    const p = (badan: number) =>
      pose(pinggul, badan, diBadan(pinggul, badan, 44, 6), kaki, { telapak: [178, 178], kepala: 12 });
    return {
      tampak: "samping",
      alat: [
        { jenis: "garis", a: [182, 4], b: [182, LANTAI], tebal: 4 },
        { jenis: "kabel", dari: [176, 12], ke: "tangan" },
        matras(100, 70),
      ],
      langkah: rep(
        p(-84),
        "Kembali naik pelan, tahan beban kabel · tarik napas",
        p(0),
        "Gulung badan ke bawah, bawa siku ke arah paha — pinggul diam · buang napas",
        { a: 1.5, b: 1, tahanB: 0.5 },
      ),
    } satisfies Peraga;
  })(),
  "Russian Twist": (() => {
    // Duduk, lutut ditekuk ke atas-samping, kedua tangan dibawa ke sisi pinggul bergantian.
    const pinggul: Titik = [120, 146];
    const p = (sisi: 1 | -1) =>
      pose(
        pinggul,
        -90 + sisi * 15,
        [
          [120 + sisi * 27, 138],
          [120 + sisi * 22, 138],
        ],
        [
          [136, MATA_KAKI],
          [104, MATA_KAKI],
        ],
        { badanSkala: 0.85 },
      );
    return {
      tampak: "depan",
      catatan: "Tampak depan",
      alat: [matras(120, 90)],
      langkah: rep(
        p(-1),
        "Putar badan, bawa kedua tangan ke samping pinggul · buang napas",
        p(1),
        "Putar ke sisi lain — kaki tetap diam, punggung lurus · buang napas",
        { a: 0.9, b: 0.9, tahanA: 0.2, tahanB: 0.2 },
      ),
    } satisfies Peraga;
  })(),
  Crunch: (() => {
    const pinggul: Titik = [124, LANTAI - 6.5];
    const p = (badan: number) =>
      pose(pinggul, badan, diBadan(pinggul, badan, 46, 4), [150, MATA_KAKI], { telapak: [0, 0], kepala: 14 });
    return {
      tampak: "samping",
      alat: [matras(110, 110)],
      langkah: rep(
        p(180),
        "Turunkan bahu pelan ke matras · tarik napas",
        p(-156),
        "Angkat bahu dari matras dengan mengencangkan perut, punggung bawah tetap menempel · buang napas",
        { a: 1.3, b: 1, tahanB: 0.5 },
      ),
    } satisfies Peraga;
  })(),
  "Bicycle Crunch": (() => {
    const pinggul: Titik = [124, LANTAI - 6.5];
    const tekuk = geser(pinggul, 16, -28);
    const lurus = geser(pinggul, 58, -16);
    const p = (badan: number, kaki: [Titik, Titik]) =>
      pose(pinggul, badan, diBadan(pinggul, badan, 46, 4), kaki, { kepala: 14 });
    return {
      tampak: "samping",
      alat: [matras(110, 110)],
      langkah: rep(
        p(-150, [tekuk, lurus]),
        "Tarik satu lutut ke dada sambil memutar siku seberang ke arahnya · buang napas",
        p(-158, [lurus, tekuk]),
        "Ganti sisi — kayuh terus seperti bersepeda, bahu tetap terangkat · buang napas",
        { a: 0.8, b: 0.8, tahanA: 0.15, tahanB: 0.15 },
      ),
    } satisfies Peraga;
  })(),

  // ---------------------------------------------------------------- Kardio
  "Treadmill Incline Walk": {
    tampak: "samping",
    rata: true,
    alat: [
      { jenis: "kotak", pusat: [120, 151], ukuran: [124, 6], sudut: -8 },
      { jenis: "garis", a: [180, 144], b: [184, LANTAI], tebal: 3 },
      { jenis: "garis", a: [178, 144], b: [168, 84], tebal: 3 },
      { jenis: "garis", a: [168, 84], b: [152, 88], tebal: 3 },
    ],
    langkah: siklusKaki({
      x: 120,
      pinggulY: 85,
      badan: -84,
      langkah: 14,
      angkat: 7,
      tapak: 0.6,
      periode: 1.2,
      tanah: (x) => 144 - (x - 120) * Math.tan((8 * Math.PI) / 180),
      kemiringan: -8,
      ayun: 0.7,
      label: "Jalan cepat menanjak, badan tegak, tangan berayun — jangan berpegangan",
    }),
  },
  "HIIT Sprint": {
    tampak: "samping",
    rata: true,
    alat: [
      { jenis: "kotak", pusat: [120, 153], ukuran: [130, 6] },
      { jenis: "garis", a: [182, 150], b: [184, LANTAI], tebal: 3 },
      { jenis: "garis", a: [182, 150], b: [176, 84], tebal: 3 },
      { jenis: "garis", a: [176, 84], b: [160, 88], tebal: 3 },
    ],
    langkah: siklusKaki({
      x: 118,
      pinggulY: 88,
      badan: -78,
      langkah: 22,
      angkat: 20,
      tapak: 0.38,
      periode: 0.66,
      tanah: () => 146,
      kemiringan: 0,
      ayun: 0.9,
      lari: true,
      label: "Sprint 20–30 detik: lutut tinggi, lengan mengayun kuat, lalu jalan pelan untuk pulih",
    }),
  },
  Cycling: {
    tampak: "samping",
    rata: true,
    alat: [
      { jenis: "garis", a: [96, LANTAI - 2], b: [184, LANTAI - 2], tebal: 3 },
      { jenis: "garis", a: [114, 106], b: [130, 140], tebal: 3.5 },
      { jenis: "garis", a: [130, 140], b: [ENGKOL[0], ENGKOL[1]], tebal: 3.5 },
      { jenis: "garis", a: [130, 140], b: [118, LANTAI - 2], tebal: 3.5 },
      { jenis: "garis", a: [150, 140], b: [158, 86], tebal: 3.5 },
      { jenis: "garis", a: [156, 86], b: [166, 84], tebal: 3.5 },
      { jenis: "garis", a: [168, 140], b: [176, LANTAI - 2], tebal: 3.5 },
      { jenis: "roda", pusat: [168, 140], r: 13, isi: true },
      { jenis: "kotak", pusat: [110, 104.5], ukuran: [18, 4] },
      { jenis: "kabel", dari: ENGKOL, ke: "x:p1", tebal: 2.5, katrol: false, lapis: "tengah" },
      { jenis: "kabel", dari: ENGKOL, ke: "x:p0", tebal: 2.5, katrol: false, lapis: "depan" },
    ],
    langkah: Array.from({ length: 8 }, (_, k): Langkah => {
      const p0 = maju(ENGKOL, k * 45, 10);
      const p1 = maju(ENGKOL, k * 45 + 180, 10);
      return {
        pose: pose([112, 98], -55, [161, 82], [geser(p0, -2, -3), geser(p1, -2, -3)], {
          telapak: [0, 0],
          ekstra: { p0, p1 },
        }),
        label: "Kayuh stabil, lutut segaris dengan kaki, badan rileks",
        detik: 0.13,
        tahan: 0,
      };
    }),
  },
  "Jump Rope": (() => {
    const p = (y: number, kakiNaik: number, tali: number) =>
      pose(
        [120, y],
        -90,
        [
          [146, y + 6],
          [94, y + 6],
        ],
        [
          [129, MATA_KAKI - kakiNaik],
          [111, MATA_KAKI - kakiNaik],
        ],
        { ekstra: { tali: [120, tali] } },
      );
    return {
      tampak: "depan",
      catatan: "Tampak depan",
      rata: true,
      alat: [{ jenis: "tali", lewat: "tali" }],
      langkah: [
        { pose: p(88, 6, LANTAI + 3), label: "Lompat kecil di ujung kaki saat tali lewat bawah", detik: 0.2, tahan: 0 },
        { pose: p(95, 0, 100), label: "Putar tali dari pergelangan, siku dekat badan", detik: 0.2, tahan: 0 },
        { pose: p(96, 0, 6), label: "Putar tali dari pergelangan, siku dekat badan", detik: 0.2, tahan: 0 },
        { pose: p(92, 2, 100), label: "Lompat kecil di ujung kaki saat tali lewat bawah", detik: 0.2, tahan: 0 },
      ],
    } satisfies Peraga;
  })(),
  "Rowing Machine": (() => {
    const kaki: Titik = [162, 140];
    const p = (x: number, badan: number, tangan: (bahu: Titik) => Titik) =>
      pose([x, 138], badan, tangan(bahuDari([x, 138], badan)), kaki, { telapak: [-70, -70] });
    return {
      tampak: "samping",
      alat: [
        { jenis: "garis", a: [66, 150], b: [180, 150], tebal: 3 },
        { jenis: "garis", a: [72, 150], b: [72, LANTAI], tebal: 3 },
        { jenis: "garis", a: [180, 150], b: [192, LANTAI], tebal: 3 },
        { jenis: "roda", pusat: [188, 128], r: 12, isi: true },
        { jenis: "kotak", pusat: [167, 141], ukuran: [4, 18], sudut: -20 },
        { jenis: "kotak", ikut: "pinggul", pusat: [0, 8.5], ukuran: [18, 5] },
        { jenis: "kabel", dari: [182, 124], ke: "tangan", katrol: false },
      ],
      langkah: [
        { pose: p(124, -60, (b) => maju(b, 6, 41)), label: "Awal: condong ke depan, lutut ditekuk, lengan lurus", detik: 1, tahan: 0.15 },
        { pose: p(104, -72, (b) => maju(b, 4, 41)), label: "Dorong kaki dulu, lengan masih lurus · buang napas", detik: 0.55, tahan: 0 },
        { pose: p(100, -108, (b) => geser(b, 12, 16)), label: "Condong sedikit ke belakang, tarik pegangan ke perut", detik: 0.45, tahan: 0.25 },
        { pose: p(102, -84, (b) => maju(b, 6, 41)), label: "Kembali: luruskan lengan, condong ke depan, baru tekuk lutut · tarik napas", detik: 0.6, tahan: 0 },
      ],
    } satisfies Peraga;
  })(),
  Burpee: (() => {
    const berdiriAwal = berdiri({ x: 122, tangan: (b) => geser(b, 2, 41) });
    const jongkok = pose([110, 134], -25, [146, 158], [124, MATA_KAKI], { telapak: [0, 0] });
    const plank = papan([52, 151], 116);
    return {
      tampak: "samping",
      sampul: 2,
      langkah: [
        { pose: berdiriAwal, label: "Mendarat lembut, berdiri tegak — langsung ulangi", detik: 0.45, tahan: 0.2 },
        { pose: jongkok, label: "Jongkok, telapak tangan ke lantai", detik: 0.5, tahan: 0.1 },
        {
          pose: pose(plank.pinggul, plank.badan, [146, 158], [52, 151], { telapak: [80, 80] }),
          label: "Lompat kaki ke belakang — posisi plank, badan lurus",
          detik: 0.4,
          tahan: 0.25,
        },
        { pose: jongkok, label: "Lompat kaki kembali ke dekat tangan", detik: 0.4, tahan: 0.1 },
        {
          pose: pose([122, 82], -90, [124, 2], [124, 144], { telapak: [40, 40] }),
          label: "Lompat ke atas, tangan ke atas kepala · buang napas",
          detik: 0.45,
          tahan: 0.05,
        },
      ],
    } satisfies Peraga;
  })(),
};

/** Peraga untuk nama gerakan (null kalau belum ada). */
export const peragaUntuk = (nama: string): Peraga | null => PERAGA[nama] ?? null;
