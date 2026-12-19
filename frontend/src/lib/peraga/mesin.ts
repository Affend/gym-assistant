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

import { DAFTAR_OTOT, TUBUH, type JenisRuas, type Sudut, type TitikRuas } from "./tubuh";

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
  poros?: { tangan?: Titik | Pasang<Titik>; kaki?: Titik };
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
  /** Barbel dilihat dari depan: batang melintang lewat kedua tangan, piringan di ujungnya. */
  | { jenis: "barDepan"; lebar?: number }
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
  /** Tampak depan digambar dari belakang (otot punggung & bahu belakang terlihat). */
  dariBelakang?: boolean;
  /** Lengan bawah & tangan ada di balik badan (mis. face pull dilihat dari belakang). */
  tanganDiBalik?: boolean;
  /** Keterangan sudut pandang, mis. "Tampak depan". */
  catatan?: string;
  /** Indeks langkah yang dipakai sebagai gambar diam (kartu, thumbnail). Bawaan: langkah ke-2. */
  sampul?: number;
};

/** Indeks langkah untuk gambar diam sebuah peraga. */
export const langkahSampul = (p: Peraga) => Math.min(p.sampul ?? 1, p.langkah.length - 1);

export type Warna =
  | "tubuh" | "tubuhJauh" | "otot" | "ototJauh" | "garisTubuh" | "rambut"
  | "sorot" | "sorotJauh" | "bantu" | "bantuJauh"
  | "alat" | "alatIsi" | "alatGelap" | "kabel" | "lantai";

export type Bentuk =
  | { t: "garis"; a: Titik; b: Titik; w: number; warna: Warna }
  | { t: "bulat"; c: Titik; r: number; isi: Warna | null; garis?: Warna; w?: number; tembus?: number }
  | { t: "poli"; p: Titik[]; isi: Warna; garis?: Warna; w?: number }
  /** Bentuk tertutup yang melengkung halus lewat semua titik p. */
  | { t: "lekuk"; p: Titik[]; isi: Warna; garis?: Warna; w?: number }
  | { t: "kurva"; a: Titik; k: Titik; b: Titik; w: number; warna: Warna };

// --- Ukuran tubuh (satuan viewBox; tinggi berdiri ±128) ----------------------------------------

export const UKURAN = {
  paha: 31,
  betis: 31,
  badan: 38,
  lenganAtas: 22,
  lenganBawah: 20,
  leher: 13,
  kepala: 7,
  telapak: 10,
  bahu: 12,
  pinggul: 7.5,
} as const;

export const LANTAI = 160;
/** Tinggi pergelangan kaki saat telapak menapak lantai. */
export const MATA_KAKI = LANTAI - 4;
export const KAKI = UKURAN.paha + UKURAN.betis;
export const LENGAN = UKURAN.lenganAtas + UKURAN.lenganBawah;

const TEBAL = { telapak: 4.5, leher: 6.4, tangan: 3.1, garis: 0.7 };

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
/** Poros tangan ke-i (satu poros untuk kedua tangan, atau masing-masing). */
const porosTangan = (p: Pose, i: 0 | 1): Titik | undefined => {
  const t = p.poros?.tangan;
  return t && (Array.isArray(t[0]) ? (t as Pasang<Titik>)[i] : (t as Titik));
};

function sudutTelapak(p: Pose, tampak: Peraga["tampak"]): Pasang<number> {
  const r = susun(p, tampak);
  return [sudutDari(r.mataKaki[0], r.jari[0]), sudutDari(r.mataKaki[1], r.jari[1])];
}

export function campur(a: Pose, b: Pose, f: number, tampak: Peraga["tampak"]): Pose {
  const pt = ([0, 1] as const).map((i) => porosSama(porosTangan(a, i), porosTangan(b, i)));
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
    tangan: [lerpTitik(a.tangan[0], b.tangan[0], f, pt[0]), lerpTitik(a.tangan[1], b.tangan[1], f, pt[1])],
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

/** Detik ke-t (berulang) berada di antara langkah `dari` dan `ke`, sejauh `f` (0–1, sudah dihaluskan). */
export function posisiWaktu(p: Peraga, t: number): { dari: number; ke: number; f: number } {
  const n = p.langkah.length;
  const total = durasi(p);
  let sisa = ((t % total) + total) % total;
  for (let i = 0; i < n && n > 1; i++) {
    const tahan = p.langkah[i].tahan ?? TAHAN;
    if (sisa < tahan) return { dari: i, ke: i, f: 0 };
    sisa -= tahan;
    const j = (i + 1) % n;
    const gerak = p.langkah[j].detik ?? DETIK;
    if (sisa < gerak) {
      const f = sisa / gerak;
      return { dari: i, ke: j, f: p.rata ? f : mulus(f) };
    }
    sisa -= gerak;
  }
  return { dari: 0, ke: 0, f: 0 };
}

/** Pose pada detik ke-t (berulang) dan indeks langkah yang sedang dikerjakan. */
export function keadaanDi(p: Peraga, t: number): { pose: Pose; langkah: number } {
  const { dari, ke, f } = posisiWaktu(p, t);
  const a = p.langkah[dari].pose;
  return { pose: dari === ke ? a : campur(a, p.langkah[ke].pose, f, p.tampak), langkah: ke };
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

// --- Tubuh & otot --------------------------------------------------------------------------------

/** Otot yang bisa disorot di manekin. */
export const bisaDisorot = (otot: string) => DAFTAR_OTOT.has(otot);

/** Otot yang diwarnai: penggerak utama (terang) dan otot bantu (redup). */
export type Sorotan = { utama: readonly string[]; bantu?: readonly string[] };

const bulat1 = (n: number) => Math.round(n * 10) / 10;

/** Path SVG tertutup yang melengkung halus (Catmull-Rom) lewat semua titik. */
export function jalurLekuk(p: Titik[]): string {
  const n = p.length;
  let d = `M${bulat1(p[0][0])} ${bulat1(p[0][1])}`;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [p[(i - 1 + n) % n], p[i], p[(i + 1) % n], p[(i + 2) % n]];
    const k1 = tambah(p1, kali(kurang(p2, p0), 1 / 6));
    const k2 = kurang(p2, kali(kurang(p3, p1), 1 / 6));
    d += `C${[...k1, ...k2, ...p2].map(bulat1).join(" ")}`;
  }
  return `${d}Z`;
}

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

export function titikTubuh(r: Rangka, p: Pose, k: TitikTubuh): Titik {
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
    case "barDepan":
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
      out.push({ t: "bulat", c, r: rr, isi: "alatIsi", garis: "alat", w: 1.6, tembus: 0.45 });
      out.push({ t: "bulat", c, r: rr * 0.68, isi: null, garis: "alatGelap", w: 1 });
      out.push({ t: "bulat", c, r: Math.max(2, rr * 0.2), isi: "alat" });
      return;
    }
    case "barDepan": {
      const c = tengah(r.tangan[0], r.tangan[1]);
      const l = al.lebar ?? 56;
      out.push({ t: "garis", a: tambah(c, [-l - 6, 0]), b: tambah(c, [l + 6, 0]), w: 1.9, warna: "alat" });
      for (const s of [1, -1]) {
        // Piringan berdiri tegak: dari depan terlihat sebagai persegi panjang tipis setinggi diameternya.
        out.push({ t: "poli", p: persegi(tambah(c, [s * l, 0]), [6, 30], 0), isi: "alatIsi", garis: "alat", w: 1.4 });
        out.push({ t: "garis", a: tambah(c, [s * (l + 4), 0]), b: tambah(c, [s * (l + 7), 0]), w: 3.4, warna: "alat" });
      }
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

type Palet = { tubuh: Warna; otot: Warna; sorot: Warna; bantu: Warna };
const DEKAT: Palet = { tubuh: "tubuh", otot: "otot", sorot: "sorot", bantu: "bantu" };
const JAUH: Palet = { tubuh: "tubuhJauh", otot: "ototJauh", sorot: "sorotJauh", bantu: "bantuJauh" };

/** Daftar bentuk yang digambar untuk satu pose (urut dari belakang ke depan). */
export function adegan(p: Peraga, pose: Pose, sorot: Sorotan = { utama: [] }): Bentuk[] {
  const r = susun(pose, p.tampak);
  const out: Bentuk[] = [];
  const alat = p.alat ?? [];
  const lapis = (l: Lapis) => alat.filter((al) => lapisAlat(al, p.tampak) === l).forEach((al) => gambarAlat(al, r, pose, out));
  const sudut: Sudut = p.tampak === "samping" ? "samping" : p.dariBelakang ? "belakang" : "depan";
  const bentuk = TUBUH[sudut];

  /** Kontur satu ruas lalu otot-ototnya; `peta` mengubah titik ruas menjadi titik layar. */
  const daging = (jenis: JenisRuas, peta: (t: TitikRuas) => Titik, warna: Palet, kontur = bentuk[jenis].kontur) => {
    out.push({ t: "lekuk", p: kontur.map(peta), isi: warna.tubuh, garis: "garisTubuh", w: TEBAL.garis });
    otot(jenis, peta, warna);
  };
  const otot = (jenis: JenisRuas, peta: (t: TitikRuas) => Titik, warna: Palet) => {
    for (const m of bentuk[jenis].otot) {
      const isi = sorot.utama.includes(m.otot) ? warna.sorot : sorot.bantu?.includes(m.otot) ? warna.bantu : warna.otot;
      out.push({ t: "lekuk", p: m.p.map(peta), isi });
    }
  };
  const petaRuas = (a: Titik, b: Titik, i: 0 | 1) => {
    // Tampak depan: o positif = sisi luar, jadi sisi kiri layar dicerminkan.
    const n = kali(normalDepan(a, b), p.tampak === "depan" && i === 1 ? -1 : 1);
    return ([f, o]: TitikRuas) => tambah(titik(a, b, f), kali(n, o));
  };

  const tungkai = (i: 0 | 1, warna: Palet) => {
    // Telapak dengan tumit sedikit di belakang pergelangan.
    const mundur = p.tampak === "samping" ? titik(r.mataKaki[i], r.jari[i], -0.22) : r.mataKaki[i];
    ruas(out, mundur, r.jari[i], TEBAL.telapak + TEBAL.garis * 2, "garisTubuh");
    ruas(out, mundur, r.jari[i], TEBAL.telapak, warna.tubuh);
    daging("betis", petaRuas(r.lutut[i], r.mataKaki[i], i), warna);
    daging("paha", petaRuas(r.pinggul[i], r.lutut[i], i), warna);
  };
  const lenganBawah = (i: 0 | 1, warna: Palet) => {
    daging("lenganBawah", petaRuas(r.siku[i], r.tangan[i], i), warna);
    out.push({ t: "bulat", c: r.tangan[i], r: TEBAL.tangan, isi: warna.tubuh, garis: "garisTubuh", w: TEBAL.garis });
  };
  const lengan = (i: 0 | 1, warna: Palet) => {
    if (!p.tanganDiBalik) lenganBawah(i, warna);
    daging("lenganAtas", petaRuas(r.bahu[i], r.siku[i], i), warna);
  };
  const leher = () => {
    ruas(out, r.bahuPusat, r.kepala, TEBAL.leher + TEBAL.garis * 2, "garisTubuh");
    ruas(out, r.bahuPusat, r.kepala, TEBAL.leher, "tubuh");
  };
  const kepala = () => {
    const k = arah(sudutDari(r.bahuPusat, r.kepala));
    const dpn: Titik = [-k[1], k[0]];
    const peta = ([x, y]: Titik): Titik => tambah(r.kepala, tambah(kali(dpn, x), kali(k, y)));
    const R = UKURAN.kepala;
    const garis: Titik[] =
      p.tampak === "samping"
        ? // Profil wajah: dahi, hidung, dagu, rahang, belakang kepala.
          [[0, R], [4.6, 5.4], [6, 1.8], [7.3, -0.8], [5.8, -2], [5.6, -5], [3, -6.4], [-1.6, -4], [-5.6, -2.4], [-6.6, 2], [-4.4, 5.8]]
        : [[0, R], [4.6, 5], [5.7, 0.6], [4.8, -4], [2, -R], [-2, -R], [-4.8, -4], [-5.7, 0.6], [-4.6, 5]];
    out.push({ t: "lekuk", p: garis.map(peta), isi: "tubuh", garis: "garisTubuh", w: TEBAL.garis });
    const rambut: Titik[] =
      p.tampak === "samping"
        ? [[0.2, R + 0.5], [4.4, 6], [5.2, 4], [1.6, 3.4], [-0.6, 0.6], [-2.4, -1.6], [-5.6, -2.2], [-7, 2], [-4.8, 6]]
        : sudut === "belakang"
          ? [[0, R + 0.5], [4.8, 5.2], [6, 0.6], [4.4, -3.2], [0, -3.8], [-4.4, -3.2], [-6, 0.6], [-4.8, 5.2]]
          : [[0, R + 0.5], [4.8, 5.2], [5.9, 1.4], [4.4, 3], [0, 3.8], [-4.4, 3], [-5.9, 1.4], [-4.8, 5.2]];
    out.push({ t: "lekuk", p: rambut.map(peta), isi: "rambut" });
  };

  if (!p.tanpaLantai) out.push({ t: "garis", a: [-2000, LANTAI + 0.8], b: [2000, LANTAI + 0.8], w: 1.6, warna: "lantai" });
  lapis("belakang");

  if (p.tampak === "samping") {
    lengan(1, JAUH);
    tungkai(1, JAUH);
    lapis("tengah");
    leher();
    kepala();
    // Sumbu badan berbentuk parabola lewat titik tengah, supaya bisa melengkung (arch).
    // Puncaknya sedikit di bawah dada (60% dari pinggul), bukan di perut.
    const lengkung = kurang(r.tengahBadan, tengah(r.pinggulPusat, r.bahuPusat));
    daging("badan", ([f, o]) => {
      const g = Math.max(0, Math.min(1, f));
      return tambah(tambah(titik(r.pinggulPusat, r.bahuPusat, f), kali(lengkung, (g ** 1.5 * (1 - g)) / 0.186)), kali(r.a, o));
    }, DEKAT);
    tungkai(0, DEKAT);
    lengan(0, DEKAT);
  } else {
    const badan = () => {
      const peta = (s: 1 | -1) => ([f, o]: TitikRuas) => tambah(titik(r.pinggulPusat, r.bahuPusat, f), kali(r.a, o * s));
      const kanan = bentuk.badan.kontur;
      const utuh = [...kanan, ...kanan.map(([f, o]): TitikRuas => [f, -o]).reverse()];
      daging("badan", peta(1), DEKAT, utuh);
      otot("badan", peta(-1), DEKAT);
    };
    const kaki = () => {
      tungkai(0, DEKAT);
      tungkai(1, DEKAT);
    };
    if (p.tanganDiBalik) {
      lenganBawah(0, DEKAT);
      lenganBawah(1, DEKAT);
    }
    if (sudut === "belakang") {
      // Dari belakang: kepala di balik bahu, bokong di depan badan.
      leher();
      kepala();
      badan();
      kaki();
    } else if (pose.lututAtas) {
      // Duduk V (lutut terangkat): tungkai lebih dekat ke kamera daripada badan.
      leher();
      badan();
      kepala();
      kaki();
    } else {
      kaki();
      leher();
      badan();
      kepala();
    }
    // Bantalan mesin (mis. pec deck) ada di antara badan dan lengan.
    lapis("tengah");
    lengan(0, DEKAT);
    lengan(1, DEKAT);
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
      else if (b.t === "poli" || b.t === "lekuk") b.p.forEach((q) => muat(q, (b.w ?? 0) / 2));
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
