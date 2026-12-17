/**
 * Letak semua titik badan di ruang 3D pada detik ke-t: dari pose 2D (gerakan tampak samping) atau dari
 * pose kunci 3D. Ruang: x = depan, y = atas (lantai 0), z = samping. Tanpa three.js supaya mudah diuji.
 */
import {
  arah,
  keadaanDi,
  LANTAI,
  posisiWaktu,
  susun,
  titikTubuh,
  UKURAN,
  type Peraga,
  type Titik,
  type TitikTubuh,
} from "@/lib/peraga/mesin";

import type { Arah, Genggam, Gerakan3D, Kunci3D, Sisi, Titik3 } from "./gerakan";

export const BAHU_Z = 14;
export const PINGGUL_Z = 6.6;
/** Sendi bahu sedikit di bawah garis bahu. */
const BAHU_TURUN = 1.5;
export const TENGAH_X = 120;

export type Sendi = {
  pinggul: Arah;
  atas: Arah;
  depan: Arah;
  /** Arah samping bahu (ikut berputar dengan badan) dan arah samping pinggul. */
  luar: Arah;
  luarPinggul: Arah;
  bahu: [Arah, Arah];
  pangkalPaha: [Arah, Arah];
  bahuNaik: number;
  /** Tekuk kepala relatif badan (derajat, positif = menunduk). */
  kepala: number;
  tangan: [Arah, Arah];
  kaki: [Arah, Arah];
  /** Arah siku/lutut menonjol. */
  siku: [Arah, Arah];
  lutut: [Arah, Arah];
  /** Arah ujung jari kaki. */
  jari: [Arah, Arah];
  tali?: number;
  /** Titik di badan (z = 0) untuk alat yang menempel. */
  titik: (k: TitikTubuh) => Arah;
};

export const tambah = (a: Arah, b: Arah, k = 1): Arah => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const kurang = (a: Arah, b: Arah): Arah => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const titikKali = (a: Arah, b: Arah) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const silang = (a: Arah, b: Arah): Arah => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const panjang = (a: Arah) => Math.hypot(...a);
export const satuan = (a: Arah): Arah => {
  const d = panjang(a) || 1;
  return [a[0] / d, a[1] / d, a[2] / d];
};
/** Bagian `v` yang tegak lurus sumbu satuan `y`. */
export const tegakLurus = (v: Arah, y: Arah) => satuan(tambah(v, y, -titikKali(v, y)));
/** Arah sumbu benda yang digenggam. */
export function arahGenggam(g: Genggam, lengan: Arah): Arah {
  if (g === "z") return [0, 0, 1];
  return tegakLurus(g === "netral" ? silang(lengan, [0, 0, 1]) : [1, 0, 0], lengan);
}
const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
const lerp3 = (a: Arah, b: Arah, f: number): Arah => [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];

/** Titik gambar 2D (y ke bawah) → ruang 3D. */
export const ruang = (t: Titik | Titik3, z = t[2] ?? 0): Arah => [t[0] - TENGAH_X, LANTAI - t[1], z];
const arahDatar = (derajat: number): Arah => {
  const [x, y] = arah(derajat);
  return [x, -y, 0];
};

export const keDua = <T>(v: Sisi<T> | undefined, bawaan: T): [T, T] =>
  Array.isArray(v) ? (v as [T, T]) : [(v as T) ?? bawaan, (v as T) ?? bawaan];
/** Jarak samping: satu angka → simetris (+z, -z); sepasang → z mutlak. */
const duaZ = (v: Sisi<number> | undefined, bawaan: number): [number, number] =>
  Array.isArray(v) ? v : [v ?? bawaan, -(v ?? bawaan)];
const duaTitik = (v: Titik3 | [Titik3, Titik3]): [Arah, Arah] =>
  Array.isArray(v[0])
    ? [ruang((v as [Titik3, Titik3])[0]), ruang((v as [Titik3, Titik3])[1])]
    : [ruang(v as Titik3), ruang(v as Titik3, -(v as Titik3)[2])];
const cermin = (a: Arah): [Arah, Arah] => [a, [a[0], a[1], -a[2]]];

/** Putar `v` mengelilingi sumbu satuan `s`. */
export function putar(v: Arah, s: Arah, derajat: number): Arah {
  const r = (derajat * Math.PI) / 180;
  const [c, n] = [Math.cos(r), Math.sin(r)];
  return tambah(tambah([v[0] * c, v[1] * c, v[2] * c], silang(s, v), n), s, titikKali(s, v) * (1 - c));
}

function rangkaBadan(pinggul: Arah, atas: Arah, depan0: Arah, putaran: number, bahuNaik: number) {
  const luarPinggul = silang(depan0, atas);
  const depan = putaran ? putar(depan0, atas, -putaran) : depan0;
  const luar = silang(depan, atas);
  const pusat = tambah(pinggul, atas, UKURAN.badan - BAHU_TURUN + bahuNaik);
  const pangkal = tambah(pinggul, atas, -1);
  return {
    pinggul,
    atas,
    depan,
    luar,
    luarPinggul,
    bahuNaik,
    bahu: [tambah(pusat, luar, BAHU_Z), tambah(pusat, luar, -BAHU_Z)] as [Arah, Arah],
    pangkalPaha: [tambah(pangkal, luarPinggul, PINGGUL_Z), tambah(pangkal, luarPinggul, -PINGGUL_Z)] as [Arah, Arah],
  };
}

/** Pose dari peraga 2D tampak samping + kedalaman dari pengaturan gerakan. */
function dariSamping(p: Peraga, g: Gerakan3D, t: number): Sendi {
  const { pose } = keadaanDi(p, t);
  const { dari, ke, f } = posisiWaktu(p, t);
  const putaran = g.putar ? lerp(g.putar[dari], g.putar[ke], f) : 0;
  const r = susun(pose, "samping");
  const pinggul = ruang(pose.pinggul);
  const atas = arahDatar(pose.badan);
  const badan = rangkaBadan(pinggul, atas, arahDatar(pose.badan + 90), putaran, pose.bahuNaik ?? 0);
  /** Bagian tubuh atas ikut berputar mengelilingi tulang punggung. */
  const ikutPutar = (q: Arah) => (putaran ? tambah(pinggul, putar(kurang(q, pinggul), atas, -putaran)) : q);
  const [tz, kz] = [duaZ(g.tanganZ, 16), duaZ(g.kakiZ, 8)];
  const dua = [0, 1] as const;
  /** Arah tekukan sendi di gambar 2D, ditambah bukaan ke samping. */
  const tekuk = (a: Titik, s: Titik, b: Titik, luar: number, i: 0 | 1): Arah => {
    const garis: Titik = [b[0] - a[0], b[1] - a[1]];
    const d = Math.hypot(...garis) || 1;
    const n = silangDatar(garis, [s[0] - a[0], s[1] - a[1]]) >= 0 ? 1 : -1;
    return [(-garis[1] / d) * n, (-garis[0] / d) * n, i ? -luar : luar];
  };
  const titik = (k: TitikTubuh) => ruang(titikTubuh(r, pose, k));
  // Bar menempel di punggung atas, sedikit di bawah garis bahu.
  const bar = g.barPunggung && tambah(tambah(titik("bahu"), badan.depan, -8.2), badan.atas, 2.5);
  return {
    ...badan,
    kepala: pose.kepala ?? 8,
    tangan: dua.map((i) =>
      bar
        ? [bar[0], bar[1], tz[i]]
        : tambah(ikutPutar(ruang(r.tangan[i], tz[i])), badan.depan, g.tanganMaju ?? 0),
    ) as [Arah, Arah],
    kaki: dua.map((i) => ruang(r.mataKaki[i], kz[i])) as [Arah, Arah],
    siku: g.siku ? cermin(g.siku) : dua.map((i) => tekuk(r.bahu[i], r.siku[i], r.tangan[i], g.sikuLuar ?? 0.2, i)) as [Arah, Arah],
    lutut: g.lutut ? cermin(g.lutut) : dua.map((i) => tekuk(r.pinggul[i], r.lutut[i], r.mataKaki[i], g.lututLuar ?? 0.12, i)) as [Arah, Arah],
    jari: dua.map((i) => satuan([r.jari[i][0] - r.mataKaki[i][0], r.mataKaki[i][1] - r.jari[i][1], 0])) as [Arah, Arah],
    titik,
  };
}
const silangDatar = (a: Titik, b: Titik) => a[0] * b[1] - a[1] * b[0];

type KunciSiap = ReturnType<typeof siapkan>;
function siapkan(k: Kunci3D) {
  const [c, s] = arah(k.badan);
  const atas: Arah = k.rebah ? [0, -s, c] : [c, -s, 0];
  const depan: Arah = k.rebah ? [1, 0, 0] : arahDatar(k.badan + 90);
  const badan = rangkaBadan(ruang(k.pinggul), atas, depan, k.putar ?? 0, k.bahuNaik ?? 0);
  return { k, badan, tangan: duaTitik(k.tangan), kaki: duaTitik(k.kaki) };
}

/** Tangan bergerak melengkung mengitari bahu: arah dan jaraknya dari bahu diinterpolasi terpisah. */
function ayun(a: Arah, b: Arah, f: number): Arah {
  const [da, db] = [panjang(a), panjang(b)];
  const [ua, ub] = [satuan(a), satuan(b)];
  const sudut = Math.acos(Math.min(1, Math.max(-1, titikKali(ua, ub))));
  if (sudut < 1e-3) return lerp3(a, b, f);
  const s = Math.sin(sudut);
  const u = tambah(tambah([0, 0, 0], ua, Math.sin((1 - f) * sudut) / s), ub, Math.sin(f * sudut) / s);
  return tambah([0, 0, 0], u, lerp(da, db, f));
}

function dariKunci(p: Peraga, g: Gerakan3D, siap: KunciSiap[], t: number): Sendi {
  const { dari, ke, f } = posisiWaktu(p, t);
  const [a, b] = [siap[dari], siap[ke]];
  const n = (x?: number, y?: number) => lerp(x ?? 0, y ?? 0, f);
  const rebah = a.k.rebah;
  const [c, s] = arah(n(a.k.badan, b.k.badan));
  const atas: Arah = rebah ? [0, -s, c] : [c, -s, 0];
  const depan: Arah = rebah ? [1, 0, 0] : [-s, -c, 0];
  const badan = rangkaBadan(
    lerp3(a.badan.pinggul, b.badan.pinggul, f),
    atas,
    depan,
    n(a.k.putar, b.k.putar),
    n(a.k.bahuNaik, b.k.bahuNaik),
  );
  const dua = [0, 1] as const;
  const telapak = arahDatar(n(a.k.telapak, b.k.telapak));
  const pusat = (v: [Arah, Arah]) => lerp3(v[0], v[1], 0.5);
  const tangan = dua.map((i) =>
    g.ayunBahu
      ? tambah(badan.bahu[i], ayun(kurang(a.tangan[i], a.badan.bahu[i]), kurang(b.tangan[i], b.badan.bahu[i]), f))
      : lerp3(a.tangan[i], b.tangan[i], f),
  ) as [Arah, Arah];
  const kaki = dua.map((i) => lerp3(a.kaki[i], b.kaki[i], f)) as [Arah, Arah];
  // Putaran tali selalu maju (270° → 360°, bukan mundur ke 0°).
  const [ta, tb] = [a.k.tali ?? 0, b.k.tali ?? 0];
  return {
    ...badan,
    kepala: n(a.k.kepala, b.k.kepala),
    tangan,
    kaki,
    siku: cermin(lerp3(a.k.siku ?? [-1, 0, 0.2], b.k.siku ?? [-1, 0, 0.2], f)),
    lutut: cermin(lerp3(a.k.lutut ?? [1, 0, 0.1], b.k.lutut ?? [1, 0, 0.1], f)),
    jari: [telapak, telapak],
    tali: lerp(ta, tb < ta ? tb + 360 : tb, f),
    titik: (k) => (k === "tangan0" ? tangan[0] : k === "tangan1" ? tangan[1] : k === "kaki" ? pusat(kaki) : pusat(tangan)),
  };
}

/** Fungsi pose untuk satu gerakan: detik → letak semua sendi. */
export function buatPose(p: Peraga, g: Gerakan3D): (t: number) => Sendi {
  const siap = g.kunci?.map(siapkan);
  return (t) => {
    const s = siap ? dariKunci(p, g, siap, t) : dariSamping(p, g, t);
    // Tangan sedikit di luar jangkauan (mis. menggantung di palang): bahu ikut terangkat ke arah tangan.
    for (const i of [0, 1] as const) {
      const lengan = kurang(s.tangan[i], s.bahu[i]);
      const kurangnya = panjang(lengan) - (UKURAN.lenganAtas + UKURAN.lenganBawah - 0.1);
      if (kurangnya > 0) s.bahu[i] = tambah(s.bahu[i], satuan(lengan), Math.min(3.2, kurangnya));
    }
    return s;
  };
}

/**
 * Letak sendi tengah (siku/lutut) dan arah tekuknya. Kalau target sedikit di luar jangkauan,
 * kedua ruas ikut memanjang supaya tangan tetap menempel di alat.
 */
export function sendiTengah(a: Arah, b: Arah, la: number, lb: number, kutub: Arah) {
  const d = panjang(kurang(b, a));
  const garis = satuan(kurang(b, a));
  const tekuk = satuan(tambah(kutub, garis, -titikKali(kutub, garis)));
  if (d >= la + lb - 0.01) return { sendi: tambah(a, garis, (d * la) / (la + lb)), tekuk };
  const x = (d * d + la * la - lb * lb) / (2 * d || 1);
  const y = Math.sqrt(Math.max(0, la * la - x * x));
  return { sendi: tambah(tambah(a, garis, x), tekuk, y), tekuk };
}
