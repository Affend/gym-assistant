/**
 * Mesin "peraga gerakan": manekin 2D yang memperagakan gerakan latihan berulang-ulang.
 *
 * Tiap gerakan ditulis sebagai beberapa pose kunci. Pose hanya menyebut posisi pinggul, sudut
 * badan, dan target tangan/kaki — siku dan lutut dihitung dengan IK dua ruas. Hasilnya panjang
 * tulang selalu tetap, kaki yang menapak tidak bergeser, dan sendi selalu menekuk ke arah wajar
 * (siku menekuk ke depan, lutut ke belakang) tanpa perlu ditulis satu per satu.
 *
 * Koordinat layar: x ke kanan, y ke bawah; sudut dalam derajat (0 = kanan, 90 = bawah, -90 = atas).
 * - Tampak samping: manekin menghadap kanan; indeks 0 = sisi dekat kamera, 1 = sisi jauh.
 * - Tampak depan: manekin menghadap kamera; indeks 0 = sisi kanan layar, 1 = sisi kiri layar.
 *
 * Murni TypeScript tanpa React supaya bisa diuji langsung dengan Node.
 */

export type Titik = [number, number];
export type Pasang<T> = [T, T];

export type Pose = {
  /** Pusat pinggul. */
  pinggul: Titik;
  /** Arah badan dari pinggul ke bahu (derajat). Berdiri tegak = -90. */
  badan: number;
  /** Tekuk kepala relatif badan; positif = menunduk ke depan. */
  kepala?: number;
  /** Target genggaman tangan. */
  tangan: Pasang<Titik>;
  /** Target pergelangan kaki. */
  kaki: Pasang<Titik>;
  /** Arah telapak kaki (derajat, mutlak). null = tegak lurus tulang kering. */
  telapak?: Pasang<number | null>;
  /** Titik bantu untuk alat (mis. ayunan tali skipping). */
  ekstra?: Record<string, Titik>;
  /** Kalau sama di dua pose berurutan, target ini bergerak melengkung mengitari titik poros. */
  poros?: { tangan?: Titik; kaki?: Titik };
  /** Tampak depan: panjang badan terlihat (badan condong ke/dari kamera terlihat lebih pendek). */
  badanSkala?: number;
  /** Tampak depan: panjang lengan terlihat (lengan yang menunjuk ke kamera terlihat lebih pendek). */
  lenganSkala?: number;
  /** Tampak depan: lutut terangkat ke atas (duduk V), bukan membuka ke samping. */
  lututAtas?: boolean;
  /** Bahu terangkat (shrug). */
  bahuNaik?: number;
  /**
   * Tampak samping: siku menekuk ke arah sebaliknya. Dipakai saat lengan berputar keluar bidang
   * gambar (mis. tangan memegang bar di punggung saat back squat).
   */
  sikuBalik?: boolean;
  /**
   * Tampak samping: badan melengkung ke arah dada (satuan gambar, diukur di tengah badan).
   * Dipakai untuk arch punggung bawah saat bench press. 0 = punggung lurus/netral.
   */
  lengkung?: number;
};

export type Langkah = {
  pose: Pose;
  /** Petunjuk singkat yang tampil selama bergerak menuju (dan menahan) pose ini. */
  label: string;
  /** Lama bergerak dari pose sebelumnya ke pose ini (detik). */
  detik?: number;
  /** Lama menahan pose ini (detik). */
  tahan?: number;
};

export type NamaRuas = "badan" | `${"lenganAtas" | "lenganBawah" | "paha" | "betis"}${0 | 1}`;

/** Titik di tubuh tempat alat menempel. */
export type TitikTubuh =
  | "tangan"
  | "tangan0"
  | "tangan1"
  | "kaki"
  | "kaki0"
  | "kaki1"
  | "lutut0"
  | "siku0"
  | "bahu"
  | "pinggul"
  | `x:${string}`
  | { ruas: NamaRuas; f: number; n?: number };

export type Lapis = "belakang" | "tengah" | "depan";

export type Alat = (
  | { jenis: "piring"; di: TitikTubuh; r?: number; geser?: Titik }
  | { jenis: "dumbel"; di?: 0 | 1 }
  | { jenis: "kettlebell"; di?: TitikTubuh }
  | { jenis: "kabel"; dari: Titik; ke: TitikTubuh; tebal?: number; katrol?: boolean }
  | { jenis: "kotak"; pusat: Titik; ukuran: Titik; sudut?: number; ikut?: TitikTubuh; gelap?: boolean }
  | { jenis: "garis"; a: Titik; b: Titik; tebal?: number }
  | { jenis: "roda"; pusat?: Titik; ikut?: TitikTubuh; r: number; isi?: boolean }
  | { jenis: "bantalan"; ruas: NamaRuas; dari?: number; ke?: number; n?: number; tebal?: number }
  | { jenis: "tali"; lewat?: string }
) & { lapis?: Lapis };

export type Peraga = {
  tampak: "samping" | "depan";
  langkah: Langkah[];
  alat?: Alat[];
  /** Gerakan berputar terus (sepeda, lari, dayung): kecepatan rata, tidak melambat di tiap pose. */
  rata?: boolean;
  /** Tanpa garis lantai (mis. tampak dari atas). */
  tanpaLantai?: boolean;
  /** Keterangan sudut pandang, mis. "Tampak depan". */
  catatan?: string;
  /** Indeks langkah yang dipakai sebagai gambar diam (kartu, thumbnail). Bawaan: langkah ke-2. */
  sampul?: number;
};

/** Indeks langkah untuk gambar diam sebuah peraga. */
export const langkahSampul = (p: Peraga) => Math.min(p.sampul ?? 1, p.langkah.length - 1);

export type Warna = "tubuh" | "tubuhJauh" | "sorot" | "sorotJauh" | "alat" | "alatIsi" | "alatGelap" | "kabel" | "lantai";

export type Bentuk =
  | { t: "garis"; a: Titik; b: Titik; w: number; warna: Warna }
  | { t: "bulat"; c: Titik; r: number; isi: Warna | null; garis?: Warna; w?: number }
  | { t: "poli"; p: Titik[]; isi: Warna; garis?: Warna; w?: number }
  | { t: "kurva"; a: Titik; k: Titik; b: Titik; w: number; warna: Warna };

// --- Ukuran tubuh (satuan viewBox; tinggi berdiri ±128) ----------------------------------------

export const UKURAN = {
  paha: 31,
  betis: 31,
  badan: 38,
  lenganAtas: 22,
  lenganBawah: 20,
  leher: 11,
  kepala: 7.5,
  telapak: 10,
  bahu: 12,
  pinggul: 7.5,
} as const;

export const LANTAI = 160;
/** Tinggi pergelangan kaki saat telapak menapak lantai. */
export const MATA_KAKI = LANTAI - 4;
export const KAKI = UKURAN.paha + UKURAN.betis;
export const LENGAN = UKURAN.lenganAtas + UKURAN.lenganBawah;

const TEBAL = {
  badan: 13,
  lenganAtas: 7.5,
  lenganBawah: 6.5,
  paha: 10,
  betis: 8,
  telapak: 4.5,
  leher: 5.5,
  tangan: 3.4,
};

// --- Matematika kecil ----------------------------------------------------------------------------

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
export const arah = (d: number): Titik => [Math.cos(rad(d)), Math.sin(rad(d))];
const tambah = (a: Titik, b: Titik): Titik => [a[0] + b[0], a[1] + b[1]];
const kurang = (a: Titik, b: Titik): Titik => [a[0] - b[0], a[1] - b[1]];
const kali = (a: Titik, k: number): Titik => [a[0] * k, a[1] * k];
const titik = (a: Titik, b: Titik, f: number): Titik => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
const tengah = (a: Titik, b: Titik) => titik(a, b, 0.5);
export const jarak = (a: Titik, b: Titik) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export const sudutDari = (a: Titik, b: Titik) => deg(Math.atan2(b[1] - a[1], b[0] - a[0]));
const silang = (a: Titik, b: Titik) => a[0] * b[1] - a[1] * b[0];
const titikKali = (a: Titik, b: Titik) => a[0] * b[0] + a[1] * b[1];
const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
/** Interpolasi sudut lewat jalur terpendek. */
const lerpSudut = (a: number, b: number, f: number) => a + ((((b - a) % 360) + 540) % 360 - 180) * f;
/** Normal "depan" sebuah ruas anggota badan (sisi otot depan: paha depan, bisep, tulang kering). */
const normalDepan = (a: Titik, b: Titik): Titik => {
  const d = jarak(a, b) || 1;
  return [(b[1] - a[1]) / d, -(b[0] - a[0]) / d];
};

// --- Rangka --------------------------------------------------------------------------------------

export type Rangka = {
  u: Titik;
  a: Titik;
  pinggulPusat: Titik;
  bahuPusat: Titik;
  /** Titik tengah badan (bergeser ke arah dada kalau badan melengkung). */
  tengahBadan: Titik;
  kepala: Titik;
  bahu: Pasang<Titik>;
  siku: Pasang<Titik>;
  tangan: Pasang<Titik>;
  pinggul: Pasang<Titik>;
  lutut: Pasang<Titik>;
  mataKaki: Pasang<Titik>;
  jari: Pasang<Titik>;
};

/**
 * IK dua ruas: dari akar ke target dengan panjang l1 + l2. Dari dua kemungkinan letak sendi,
 * dipilih yang skornya lebih tinggi. Target di luar jangkauan → ruas lurus menunjuk target.
 */
function duaRuas(akar: Titik, target: Titik, l1: number, l2: number, skor: (sendi: Titik, ujung: Titik) => number) {
  const d0 = jarak(akar, target);
  const d = Math.min(l1 + l2 - 1e-3, Math.max(Math.abs(l1 - l2) + 1e-3, d0));
  const s = d0 < 1e-6 ? 90 : sudutDari(akar, target);
  const ujung = tambah(akar, kali(arah(s), d));
  const cos = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const alfa = deg(Math.acos(Math.max(-1, Math.min(1, cos))));
  const s1 = tambah(akar, kali(arah(s + alfa), l1));
  const s2 = tambah(akar, kali(arah(s - alfa), l1));
  return { sendi: skor(s1, ujung) >= skor(s2, ujung) ? s1 : s2, ujung };
}

export function susun(p: Pose, tampak: Peraga["tampak"]): Rangka {
  const u = arah(p.badan);
  // Arah "depan" badan (tampak samping) / arah sisi kanan layar (tampak depan).
  const a: Titik = [-u[1], u[0]];
  const skala = tampak === "depan" ? (p.badanSkala ?? 1) : 1;
  const pinggulPusat = p.pinggul;
  const bahuPusat = tambah(pinggulPusat, kali(u, UKURAN.badan * skala));
  const bahuAsli = tambah(bahuPusat, kali(u, p.bahuNaik ?? 0));
  const kepala = tambah(bahuPusat, kali(arah(p.badan + (p.kepala ?? (tampak === "samping" ? 8 : 0))), UKURAN.leher * skala));

  let bahu: Pasang<Titik>;
  let pinggul: Pasang<Titik>;
  if (tampak === "samping") {
    // Sisi jauh sedikit bergeser ke belakang supaya tetap terlihat di balik sisi dekat.
    bahu = [bahuAsli, tambah(bahuAsli, kali(a, -2))];
    pinggul = [pinggulPusat, tambah(pinggulPusat, kali(a, -1.5))];
  } else {
    bahu = [tambah(bahuAsli, kali(a, UKURAN.bahu)), tambah(bahuAsli, kali(a, -UKURAN.bahu))];
    pinggul = [tambah(pinggulPusat, kali(a, UKURAN.pinggul)), tambah(pinggulPusat, kali(a, -UKURAN.pinggul))];
  }

  const tanda = [1, -1] as const;
  const sl = tampak === "depan" ? (p.lenganSkala ?? 1) : 1;
  const lengan = ([0, 1] as const).map((i) =>
    duaRuas(bahu[i], p.tangan[i], UKURAN.lenganAtas * sl, UKURAN.lenganBawah * sl, (sendi, ujung) =>
      tampak === "samping"
        ? // Siku menekuk ke depan: lengan bawah berputar searah jarum jam dari lengan atas.
          (p.sikuBalik ? 1 : -1) * silang(kurang(sendi, bahu[i]), kurang(ujung, sendi))
        : titikKali(kurang(sendi, bahuPusat), a) * tanda[i],
    ),
  );
  const tungkai = ([0, 1] as const).map((i) =>
    duaRuas(pinggul[i], p.kaki[i], UKURAN.paha, UKURAN.betis, (sendi, ujung) =>
      tampak === "samping"
        ? // Lutut menekuk ke belakang: tulang kering berputar berlawanan arah jarum jam dari paha.
          silang(kurang(sendi, pinggul[i]), kurang(ujung, sendi))
        : p.lututAtas
          ? -sendi[1]
          : titikKali(kurang(sendi, pinggulPusat), a) * tanda[i],
    ),
  );

  const jari = ([0, 1] as const).map((i): Titik => {
    const mk = tungkai[i].ujung;
    const mutlak = p.telapak?.[i];
    if (mutlak != null) return tambah(mk, kali(arah(mutlak), UKURAN.telapak));
    if (tampak === "depan") return tambah(mk, tambah(kali(a, tanda[i] * 4), kali(u, -3)));
    return tambah(mk, kali(arah(sudutDari(tungkai[i].sendi, mk) - 90), UKURAN.telapak));
  });

  return {
    u,
    a,
    pinggulPusat,
    bahuPusat: bahuAsli,
    tengahBadan: tambah(tengah(pinggulPusat, bahuAsli), kali(a, tampak === "samping" ? (p.lengkung ?? 0) : 0)),
    kepala,
    bahu,
    siku: [lengan[0].sendi, lengan[1].sendi],
    tangan: [lengan[0].ujung, lengan[1].ujung],
    pinggul,
    lutut: [tungkai[0].sendi, tungkai[1].sendi],
    mataKaki: [tungkai[0].ujung, tungkai[1].ujung],
    jari: [jari[0], jari[1]],
  };
}

// --- Waktu & interpolasi -------------------------------------------------------------------------

const mulus = (f: number) => 0.5 - 0.5 * Math.cos(Math.PI * f);

function lerpTitik(a: Titik, b: Titik, f: number, poros?: Titik): Titik {
  if (!poros) return titik(a, b, f);
  // Bergerak melengkung mengitari poros (mis. tangan mengitari siku saat curl).
  const r = lerp(jarak(poros, a), jarak(poros, b), f);
  const s = lerpSudut(sudutDari(poros, a), sudutDari(poros, b), f);
  return tambah(poros, kali(arah(s), r));
}

const porosSama = (a?: Titik, b?: Titik) => (a && b && jarak(a, b) < 1e-6 ? a : undefined);

function sudutTelapak(p: Pose, tampak: Peraga["tampak"]): Pasang<number> {
  const r = susun(p, tampak);
  return [sudutDari(r.mataKaki[0], r.jari[0]), sudutDari(r.mataKaki[1], r.jari[1])];
}

export function campur(a: Pose, b: Pose, f: number, tampak: Peraga["tampak"]): Pose {
  const pt = porosSama(a.poros?.tangan, b.poros?.tangan);
  const pk = porosSama(a.poros?.kaki, b.poros?.kaki);
  let telapak: Pose["telapak"];
  if (a.telapak || b.telapak) {
    const ta = sudutTelapak(a, tampak);
    const tb = sudutTelapak(b, tampak);
    telapak = [lerpSudut(ta[0], tb[0], f), lerpSudut(ta[1], tb[1], f)];
  }
  const ekstra: Record<string, Titik> = {};
  for (const k of new Set([...Object.keys(a.ekstra ?? {}), ...Object.keys(b.ekstra ?? {})])) {
    const ea = a.ekstra?.[k] ?? b.ekstra?.[k];
    const eb = b.ekstra?.[k] ?? ea;
    if (ea && eb) ekstra[k] = titik(ea, eb, f);
  }
  return {
    pinggul: titik(a.pinggul, b.pinggul, f),
    badan: lerpSudut(a.badan, b.badan, f),
    kepala: lerp(a.kepala ?? (tampak === "samping" ? 8 : 0), b.kepala ?? (tampak === "samping" ? 8 : 0), f),
    tangan: [lerpTitik(a.tangan[0], b.tangan[0], f, pt), lerpTitik(a.tangan[1], b.tangan[1], f, pt)],
    kaki: [lerpTitik(a.kaki[0], b.kaki[0], f, pk), lerpTitik(a.kaki[1], b.kaki[1], f, pk)],
    telapak,
    ekstra,
    poros: f < 0.5 ? a.poros : b.poros,
    badanSkala: lerp(a.badanSkala ?? 1, b.badanSkala ?? 1, f),
    lenganSkala: lerp(a.lenganSkala ?? 1, b.lenganSkala ?? 1, f),
    lututAtas: a.lututAtas || b.lututAtas,
    bahuNaik: lerp(a.bahuNaik ?? 0, b.bahuNaik ?? 0, f),
    sikuBalik: f < 0.5 ? a.sikuBalik : b.sikuBalik,
    lengkung: lerp(a.lengkung ?? 0, b.lengkung ?? 0, f),
  };
}

const DETIK = 1;
const TAHAN = 0.3;

/** Lama satu putaran gerakan (detik). */
export function durasi(p: Peraga): number {
  return p.langkah.reduce((s, l) => s + (l.detik ?? DETIK) + (l.tahan ?? TAHAN), 0);
}

/** Pose pada detik ke-t (berulang) dan indeks langkah yang sedang dikerjakan. */
export function keadaanDi(p: Peraga, t: number): { pose: Pose; langkah: number } {
  const n = p.langkah.length;
  if (n === 1) return { pose: p.langkah[0].pose, langkah: 0 };
  const total = durasi(p);
  let sisa = ((t % total) + total) % total;
  for (let i = 0; i < n; i++) {
    const kini = p.langkah[i];
    const tahan = kini.tahan ?? TAHAN;
    if (sisa < tahan) return { pose: kini.pose, langkah: i };
    sisa -= tahan;
    const j = (i + 1) % n;
    const gerak = p.langkah[j].detik ?? DETIK;
    if (sisa < gerak) {
      const f = sisa / gerak;
      return { pose: campur(kini.pose, p.langkah[j].pose, p.rata ? f : mulus(f), p.tampak), langkah: j };
    }
    sisa -= gerak;
  }
  return { pose: p.langkah[0].pose, langkah: 0 };
}

/** Detik saat pose langkah ke-i baru tercapai (awal masa tahan). */
export function waktuLangkah(p: Peraga, i: number): number {
  let t = 0;
  for (let k = 0; k < i; k++) {
    t += p.langkah[k].tahan ?? TAHAN;
    t += p.langkah[k + 1].detik ?? DETIK;
  }
  return t;
}

// --- Sorot otot ----------------------------------------------------------------------------------

type JenisRuas = "badan" | "lenganAtas" | "lenganBawah" | "paha" | "betis";

/** Bagian ruas yang diwarnai untuk tiap otot: sisi 1 = depan, -1 = belakang, 0 = tengah. */
const SOROT: Record<string, { ruas: JenisRuas; sisi: number; dari: number; ke: number }> = {
  dada: { ruas: "badan", sisi: 1, dari: 0.55, ke: 0.92 },
  perut: { ruas: "badan", sisi: 1, dari: 0.1, ke: 0.55 },
  perut_samping: { ruas: "badan", sisi: 0, dari: 0.12, ke: 0.5 },
  punggung_bawah: { ruas: "badan", sisi: -1, dari: 0.08, ke: 0.45 },
  punggung_tengah: { ruas: "badan", sisi: -1, dari: 0.45, ke: 0.85 },
  lats: { ruas: "badan", sisi: -1, dari: 0.35, ke: 0.8 },
  trapezius: { ruas: "badan", sisi: -1, dari: 0.78, ke: 1.02 },
  bahu_depan: { ruas: "lenganAtas", sisi: 1, dari: -0.02, ke: 0.35 },
  bahu_samping: { ruas: "lenganAtas", sisi: 0, dari: -0.02, ke: 0.35 },
  bahu_belakang: { ruas: "lenganAtas", sisi: -1, dari: -0.02, ke: 0.35 },
  bisep: { ruas: "lenganAtas", sisi: 1, dari: 0.35, ke: 0.9 },
  trisep: { ruas: "lenganAtas", sisi: -1, dari: 0.3, ke: 0.92 },
  lengan_bawah: { ruas: "lenganBawah", sisi: 0, dari: 0.08, ke: 0.7 },
  bokong: { ruas: "paha", sisi: -1, dari: -0.05, ke: 0.32 },
  paha_depan: { ruas: "paha", sisi: 1, dari: 0.15, ke: 0.9 },
  paha_belakang: { ruas: "paha", sisi: -1, dari: 0.3, ke: 0.9 },
  betis: { ruas: "betis", sisi: -1, dari: 0.08, ke: 0.55 },
};

/** Otot yang bisa disorot di manekin. */
export const bisaDisorot = (otot: string) => otot in SOROT;

// --- Adegan --------------------------------------------------------------------------------------

function ujungRuas(r: Rangka, nama: NamaRuas): [Titik, Titik] {
  if (nama === "badan") return [r.pinggulPusat, r.bahuPusat];
  const i = Number(nama.slice(-1)) as 0 | 1;
  const jenis = nama.slice(0, -1) as JenisRuas;
  if (jenis === "lenganAtas") return [r.bahu[i], r.siku[i]];
  if (jenis === "lenganBawah") return [r.siku[i], r.tangan[i]];
  if (jenis === "paha") return [r.pinggul[i], r.lutut[i]];
  return [r.lutut[i], r.mataKaki[i]];
}

function normalRuas(r: Rangka, nama: NamaRuas): Titik {
  const [a, b] = ujungRuas(r, nama);
  return nama === "badan" ? r.a : normalDepan(a, b);
}

function titikTubuh(r: Rangka, p: Pose, k: TitikTubuh): Titik {
  if (typeof k === "object") {
    const [a, b] = ujungRuas(r, k.ruas);
    return tambah(titik(a, b, k.f), kali(normalRuas(r, k.ruas), k.n ?? 0));
  }
  switch (k) {
    case "tangan":
      return tengah(r.tangan[0], r.tangan[1]);
    case "tangan0":
      return r.tangan[0];
    case "tangan1":
      return r.tangan[1];
    case "kaki":
      return tengah(r.mataKaki[0], r.mataKaki[1]);
    case "kaki0":
      return r.mataKaki[0];
    case "kaki1":
      return r.mataKaki[1];
    case "lutut0":
      return r.lutut[0];
    case "siku0":
      return r.siku[0];
    case "bahu":
      return r.bahuPusat;
    case "pinggul":
      return r.pinggulPusat;
    default:
      return p.ekstra?.[k.slice(2)] ?? r.pinggulPusat;
  }
}

function persegi(pusat: Titik, ukuran: Titik, sudut: number): Titik[] {
  const x = kali(arah(sudut), ukuran[0] / 2);
  const y = kali(arah(sudut + 90), ukuran[1] / 2);
  return [
    tambah(tambah(pusat, x), y),
    tambah(kurang(pusat, x), y),
    kurang(kurang(pusat, x), y),
    kurang(tambah(pusat, x), y),
  ];
}

function lapisAlat(al: Alat, tampak: Peraga["tampak"]): Lapis {
  if (al.lapis) return al.lapis;
  switch (al.jenis) {
    case "piring":
    case "kettlebell":
    case "tali":
      return "depan";
    case "dumbel":
      return tampak === "samping" && al.di === 1 ? "tengah" : "depan";
    case "bantalan":
      return "tengah";
    default:
      return "belakang";
  }
}

function gambarAlat(al: Alat, r: Rangka, p: Pose, out: Bentuk[]) {
  switch (al.jenis) {
    case "piring": {
      const g = al.geser ?? [0, 0];
      const c = tambah(titikTubuh(r, p, al.di), tambah(kali(r.a, g[0]), kali(r.u, g[1])));
      const rr = al.r ?? 14;
      out.push({ t: "bulat", c, r: rr, isi: "alatIsi", garis: "alat", w: 1.6 });
      out.push({ t: "bulat", c, r: rr * 0.68, isi: null, garis: "alatGelap", w: 1 });
      out.push({ t: "bulat", c, r: Math.max(2, rr * 0.2), isi: "alat" });
      return;
    }
    case "dumbel": {
      for (const i of al.di === undefined ? ([0, 1] as const) : [al.di]) {
        out.push({ t: "bulat", c: r.tangan[i], r: 6, isi: "alatIsi", garis: "alat", w: 1.4 });
        out.push({ t: "bulat", c: r.tangan[i], r: 2, isi: "alat" });
      }
      return;
    }
    case "kettlebell": {
      const c = titikTubuh(r, p, al.di ?? "tangan");
      out.push({ t: "kurva", a: tambah(c, [-4.5, 1]), k: tambah(c, [0, -7]), b: tambah(c, [4.5, 1]), w: 2.2, warna: "alat" });
      out.push({ t: "bulat", c: tambah(c, [0, 8]), r: 7, isi: "alatIsi", garis: "alat", w: 1.4 });
      return;
    }
    case "kabel": {
      const b = titikTubuh(r, p, al.ke);
      if (al.tebal) {
        out.push({ t: "garis", a: al.dari, b, w: al.tebal, warna: "alat" });
      } else {
        out.push({ t: "garis", a: al.dari, b, w: 1.2, warna: "kabel" });
      }
      if (al.katrol !== false) out.push({ t: "bulat", c: al.dari, r: 3.6, isi: "alatIsi", garis: "alat", w: 1.3 });
      out.push({ t: "bulat", c: b, r: 2.4, isi: "alat" });
      return;
    }
    case "kotak": {
      const pusat = al.ikut ? tambah(titikTubuh(r, p, al.ikut), al.pusat) : al.pusat;
      out.push({ t: "poli", p: persegi(pusat, al.ukuran, al.sudut ?? 0), isi: al.gelap ? "alatGelap" : "alatIsi", garis: "alat", w: 1.2 });
      return;
    }
    case "garis":
      out.push({ t: "garis", a: al.a, b: al.b, w: al.tebal ?? 3, warna: "alat" });
      return;
    case "roda": {
      const c = al.ikut ? titikTubuh(r, p, al.ikut) : (al.pusat ?? [0, 0]);
      out.push({ t: "bulat", c, r: al.r, isi: al.isi ? "alatIsi" : null, garis: "alat", w: 2 });
      out.push({ t: "bulat", c, r: Math.min(2.5, al.r * 0.3), isi: "alat" });
      return;
    }
    case "bantalan": {
      const [a, b] = ujungRuas(r, al.ruas);
      const n = kali(normalRuas(r, al.ruas), al.n ?? 0);
      const pa = tambah(titik(a, b, al.dari ?? 0.15), n);
      const pb = tambah(titik(a, b, al.ke ?? 0.85), n);
      out.push({ t: "garis", a: pa, b: pb, w: (al.tebal ?? 7) + 2.4, warna: "alat" });
      out.push({ t: "garis", a: pa, b: pb, w: al.tebal ?? 7, warna: "alatIsi" });
      return;
    }
    case "tali": {
      const a = r.tangan[0];
      const b = r.tangan[1];
      const m = al.lewat ? (p.ekstra?.[al.lewat] ?? tengah(a, b)) : tengah(a, b);
      // Titik kendali dipilih supaya kurva benar-benar melewati m.
      out.push({ t: "kurva", a, k: kurang(kali(m, 2), tengah(a, b)), b, w: 1.4, warna: "kabel" });
      return;
    }
  }
}

function ruas(out: Bentuk[], a: Titik, b: Titik, w: number, warna: Warna) {
  out.push({ t: "garis", a, b, w, warna });
}

function sorotRuas(
  out: Bentuk[],
  a: Titik,
  b: Titik,
  w: number,
  n: Titik,
  s: { sisi: number; dari: number; ke: number },
  warna: Warna,
  tampak: Peraga["tampak"],
) {
  const sisi = tampak === "depan" ? 0 : s.sisi;
  const lebar = sisi === 0 ? w * 0.6 : w * 0.46;
  const geser = kali(n, sisi * (w / 2 - lebar / 2));
  out.push({ t: "garis", a: tambah(titik(a, b, s.dari), geser), b: tambah(titik(a, b, s.ke), geser), w: lebar, warna });
}

/** Daftar bentuk yang digambar untuk satu pose (urut dari belakang ke depan). */
export function adegan(p: Peraga, pose: Pose, sorot: readonly string[] = []): Bentuk[] {
  const r = susun(pose, p.tampak);
  const out: Bentuk[] = [];
  const alat = p.alat ?? [];
  const lapis = (l: Lapis) => alat.filter((al) => lapisAlat(al, p.tampak) === l).forEach((al) => gambarAlat(al, r, pose, out));
  const sorotan = sorot.map((o) => SOROT[o]).filter(Boolean);

  const sorotLimb = (jenis: JenisRuas, a: Titik, b: Titik, w: number, warna: Warna) => {
    for (const s of sorotan) if (s.ruas === jenis) sorotRuas(out, a, b, w, normalDepan(a, b), s, warna, p.tampak);
  };
  const tungkai = (i: 0 | 1, warna: Warna, warnaSorot: Warna) => {
    ruas(out, r.pinggul[i], r.lutut[i], TEBAL.paha, warna);
    sorotLimb("paha", r.pinggul[i], r.lutut[i], TEBAL.paha, warnaSorot);
    ruas(out, r.lutut[i], r.mataKaki[i], TEBAL.betis, warna);
    sorotLimb("betis", r.lutut[i], r.mataKaki[i], TEBAL.betis, warnaSorot);
    ruas(out, r.mataKaki[i], r.jari[i], TEBAL.telapak, warna);
  };
  const lengan = (i: 0 | 1, warna: Warna, warnaSorot: Warna) => {
    ruas(out, r.bahu[i], r.siku[i], TEBAL.lenganAtas, warna);
    sorotLimb("lenganAtas", r.bahu[i], r.siku[i], TEBAL.lenganAtas, warnaSorot);
    ruas(out, r.siku[i], r.tangan[i], TEBAL.lenganBawah, warna);
    sorotLimb("lenganBawah", r.siku[i], r.tangan[i], TEBAL.lenganBawah, warnaSorot);
    out.push({ t: "bulat", c: r.tangan[i], r: TEBAL.tangan, isi: warna });
  };
  const kepala = () => {
    ruas(out, r.bahuPusat, r.kepala, TEBAL.leher, "tubuh");
    out.push({ t: "bulat", c: r.kepala, r: UKURAN.kepala, isi: "tubuh" });
  };

  if (!p.tanpaLantai) out.push({ t: "garis", a: [-2000, LANTAI + 0.8], b: [2000, LANTAI + 0.8], w: 1.6, warna: "lantai" });
  lapis("belakang");

  if (p.tampak === "samping") {
    lengan(1, "tubuhJauh", "sorotJauh");
    tungkai(1, "tubuhJauh", "sorotJauh");
    lapis("tengah");
    // Badan = dua ruas lewat titik tengah, supaya bisa melengkung (arch); lurus kalau lengkung 0.
    ruas(out, r.pinggulPusat, r.tengahBadan, TEBAL.badan, "tubuh");
    ruas(out, r.tengahBadan, r.bahuPusat, TEBAL.badan, "tubuh");
    for (const s of sorotan) {
      if (s.ruas !== "badan") continue;
      // Rentang sorot (0 = pinggul, 1 = bahu) dibagi ke dua ruas badan.
      if (s.dari < 0.5)
        sorotRuas(out, r.pinggulPusat, r.tengahBadan, TEBAL.badan, r.a,
          { ...s, dari: s.dari * 2, ke: Math.min(1, s.ke * 2) }, "sorot", p.tampak);
      if (s.ke > 0.5)
        sorotRuas(out, r.tengahBadan, r.bahuPusat, TEBAL.badan, r.a,
          { ...s, dari: Math.max(0, s.dari * 2 - 1), ke: s.ke * 2 - 1 }, "sorot", p.tampak);
    }
    tungkai(0, "tubuh", "sorot");
    kepala();
    lengan(0, "tubuh", "sorot");
  } else {
    // Duduk V (lutut terangkat): tungkai lebih dekat ke kamera daripada badan.
    const tungkaiDepan = !!pose.lututAtas;
    if (!tungkaiDepan) {
      tungkai(0, "tubuh", "sorot");
      tungkai(1, "tubuh", "sorot");
    }
    const atas = kali(r.u, 1.5);
    out.push({
      t: "poli",
      p: [tambah(r.bahu[0], atas), tambah(r.bahu[1], atas), r.pinggul[1], r.pinggul[0]],
      isi: "tubuh",
      garis: "tubuh",
      w: 7,
    });
    for (const s of sorotan)
      if (s.ruas === "badan") {
        out.push({ t: "garis", a: titik(r.pinggulPusat, r.bahuPusat, s.dari), b: titik(r.pinggulPusat, r.bahuPusat, Math.min(0.95, s.ke)), w: 13, warna: "sorot" });
      }
    kepala();
    if (tungkaiDepan) {
      tungkai(0, "tubuh", "sorot");
      tungkai(1, "tubuh", "sorot");
    }
    // Bantalan mesin (mis. pec deck) ada di antara badan dan lengan.
    lapis("tengah");
    lengan(0, "tubuh", "sorot");
    lengan(1, "tubuh", "sorot");
  }
  lapis("depan");
  return out;
}

// --- Bingkai -------------------------------------------------------------------------------------

/**
 * viewBox yang memuat seluruh gerakan (dicek di beberapa titik waktu) dengan rasio lebar:tinggi
 * tertentu. Lantai selalu masuk bingkai supaya semua gerakan "berdiri" di tempat yang sama.
 */
export function bingkai(p: Peraga, rasio = 4 / 3, jeda = 10): [number, number, number, number] {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const muat = (t: Titik, pad: number) => {
    x0 = Math.min(x0, t[0] - pad);
    y0 = Math.min(y0, t[1] - pad);
    x1 = Math.max(x1, t[0] + pad);
    y1 = Math.max(y1, t[1] + pad);
  };
  const total = durasi(p);
  const N = 36;
  for (let k = 0; k < N; k++) {
    for (const b of adegan(p, keadaanDi(p, (total * k) / N).pose)) {
      if (b.t === "garis") {
        if (b.warna === "lantai") continue;
        muat(b.a, b.w / 2);
        muat(b.b, b.w / 2);
      } else if (b.t === "bulat") muat(b.c, b.r);
      else if (b.t === "poli") b.p.forEach((q) => muat(q, (b.w ?? 0) / 2));
      else {
        muat(b.a, b.w);
        muat(b.b, b.w);
        muat(titik(tengah(b.a, b.b), b.k, 0.5), b.w);
      }
    }
  }
  if (!p.tanpaLantai) y1 = Math.max(y1, LANTAI + 2);
  x0 -= jeda;
  x1 += jeda;
  y0 -= jeda;
  y1 += p.tanpaLantai ? jeda : 6;
  let w = Math.max(x1 - x0, 120);
  let h = Math.max(y1 - y0, 90);
  if (w / h > rasio) {
    const tambahH = w / rasio - h;
    h = w / rasio;
    // Ruang tambahan diletakkan di atas supaya lantai tetap dekat tepi bawah.
    y0 -= p.tanpaLantai ? tambahH / 2 : tambahH;
  } else {
    const tambahW = h * rasio - w;
    w = h * rasio;
    x0 -= tambahW / 2;
  }
  return [x0, y0, w, h];
}
