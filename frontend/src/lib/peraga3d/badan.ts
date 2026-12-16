/**
 * Bentuk badan berotot untuk peraga 3D, dibuat sepenuhnya dari kode (tanpa berkas model dari luar).
 *
 * Tiap ruas (dada, paha, lengan, ...) adalah tabung dengan penampang yang berubah sepanjang sumbunya.
 * Otot ditambahkan sebagai kubah di permukaan tabung: letaknya `t` (0 = pangkal, 1 = ujung ruas) dan
 * `s` (sudut keliling: 0 = depan, 90 = luar, 180 = belakang, -90 = dalam). Alur antar otot muncul
 * sendiri karena yang dipakai selalu kubah tertinggi di titik itu.
 *
 * Koordinat lokal ruas: x = depan, y = sepanjang sumbu, z = luar. Satuannya sama dengan peraga 2D.
 */
import { BufferAttribute, BufferGeometry, Color } from "three";

import type { Sorotan } from "@/lib/peraga/mesin";

/** [t, jari-jari depan-belakang, jari-jari samping, geseran ke depan] */
type Profil = [t: number, dalam: number, lebar: number, geser?: number];

type Otot = {
  nama: string | null;
  t: number;
  s: number;
  /** Setengah panjang (dalam t) dan setengah lebar (derajat). */
  pt: number;
  ps: number;
  /** Tinggi tonjolan. */
  h: number;
  /** Kemiringan: derajat pergeseran `s` per satuan t. */
  miring?: number;
};

export type Ruas = {
  panjang: number;
  profil: Profil[];
  otot?: Otot[];
  /** Otot di sisi kiri & kanan sekaligus (badan). */
  simetris?: boolean;
  /** Bagian yang digelapkan sebagai rambut. */
  rambut?: (t: number, s: number) => boolean;
  nt?: number;
  ns?: number;
};

const TURUNAN = new Map<BufferGeometry, { nama: (string | null)[]; isi: Float32Array; gelap: Float32Array; rambut: Uint8Array }>();

const halus = (a: number, b: number, x: number) => {
  const f = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return f * f * (3 - 2 * f);
};
const beda = (a: number, b: number) => ((((a - b) % 360) + 540) % 360) - 180;

/** Nilai profil di t, dihaluskan dengan Catmull-Rom supaya siluetnya tidak patah-patah. */
function nilaiProfil(profil: Profil[], t: number, k: 1 | 2 | 3) {
  const v = (i: number) => profil[Math.min(profil.length - 1, Math.max(0, i))];
  let i = 0;
  while (i < profil.length - 2 && t > profil[i + 1][0]) i++;
  const [a, b] = [v(i), v(i + 1)];
  const f = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
  const kemiringan = (p: Profil, q: Profil) => (q === p ? 0 : ((q[k] ?? 0) - (p[k] ?? 0)) / (q[0] - p[0]));
  const d = b[0] - a[0];
  const m0 = kemiringan(v(i - 1), b) * d;
  const m1 = kemiringan(a, v(i + 2)) * d;
  const [p0, p1] = [a[k] ?? 0, b[k] ?? 0];
  const [f2, f3] = [f * f, f * f * f];
  return (2 * f3 - 3 * f2 + 1) * p0 + (f3 - 2 * f2 + f) * m0 + (-2 * f3 + 3 * f2) * p1 + (f3 - f2) * m1;
}

/** Bangun geometri satu ruas. `lengkung` menggeser tengah badan ke depan (arch saat bench press). */
export function buatRuas(r: Ruas, lengkung = 0): BufferGeometry {
  const nt = r.nt ?? 56;
  const ns = r.ns ?? 56;
  const otot = (r.otot ?? []).flatMap((o) =>
    r.simetris ? [o, { ...o, s: -o.s, miring: -(o.miring ?? 0) }] : [o],
  );
  const t0 = r.profil[0][0];
  const t1 = r.profil[r.profil.length - 1][0];
  const jumlah = (nt + 1) * ns + 2;
  const posisi = new Float32Array(jumlah * 3);
  const nama: (string | null)[] = new Array(jumlah).fill(null);
  const isi = new Float32Array(jumlah);
  const gelap = new Float32Array(jumlah).fill(1);
  const rambut = new Uint8Array(jumlah);
  const busur = (t: number) => lengkung * Math.sin(Math.PI * Math.min(1, Math.max(0, t)) ** 1.15);

  for (let i = 0; i <= nt; i++) {
    // Lebih rapat di kedua ujung supaya tutupnya membulat.
    const u = 0.5 - 0.5 * Math.cos((Math.PI * i) / nt);
    const t = t0 + (t1 - t0) * (0.5 * u + (0.5 * i) / nt);
    const dalam = Math.max(0.05, nilaiProfil(r.profil, t, 1));
    const lebar = Math.max(0.05, nilaiProfil(r.profil, t, 2));
    const geser = nilaiProfil(r.profil, t, 3) + busur(t);
    for (let j = 0; j < ns; j++) {
      const v = i * ns + j;
      const s = (360 * j) / ns;
      let tinggi = 0;
      for (const o of otot) {
        const ds = beda(s, o.s + (o.miring ?? 0) * (t - o.t)) / o.ps;
        const dt = (t - o.t) / o.pt;
        const d2 = dt * dt + ds * ds;
        if (d2 >= 1) continue;
        const kubah = Math.pow(1 - d2, 0.62);
        if (kubah * o.h > tinggi) {
          tinggi = kubah * o.h;
          nama[v] = o.nama;
          isi[v] = 1 - halus(0.8, 1, d2); // warna memudar di tepi supaya batasnya tidak bergerigi
          gelap[v] = 0.62 + 0.38 * halus(0.05, 0.5, kubah);
        }
      }
      const a = (s * Math.PI) / 180;
      const [c, n] = [Math.cos(a), Math.sin(a)];
      posisi[v * 3] = geser + c * (dalam + tinggi);
      posisi[v * 3 + 1] = t * r.panjang;
      posisi[v * 3 + 2] = n * (lebar + tinggi);
      if (r.rambut?.(t, s > 180 ? s - 360 : s)) rambut[v] = 1;
    }
  }
  const [bawah, atas] = [(nt + 1) * ns, (nt + 1) * ns + 1];
  for (const [v, t, baris] of [
    [bawah, t0, 0],
    [atas, t1, nt],
  ] as const) {
    posisi.set([nilaiProfil(r.profil, t, 3) + busur(t), t * r.panjang, 0], v * 3);
    rambut[v] = rambut[baris * ns];
  }

  const sisi: number[] = [];
  for (let j = 0; j < ns; j++) {
    const k = (j + 1) % ns;
    for (let i = 0; i < nt; i++) {
      const [a, b, c, d] = [i * ns + j, (i + 1) * ns + j, i * ns + k, (i + 1) * ns + k];
      sisi.push(a, b, c, c, b, d);
    }
    sisi.push(bawah, j, k, atas, nt * ns + k, nt * ns + j);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(posisi, 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(jumlah * 3), 3));
  g.setIndex(sisi);
  g.computeVertexNormals();
  TURUNAN.set(g, { nama, isi, gelap, rambut });
  return g;
}

export type WarnaBadan = { tubuh: Color; rambut: Color; sorot: Color; bantu: Color };

/** Warnai otot: utama biru terang, bantu biru muda, sisanya warna badan. */
export function warnaiRuas(g: BufferGeometry, sorot: Sorotan, w: WarnaBadan) {
  const data = TURUNAN.get(g);
  if (!data) return;
  const warna = g.getAttribute("color") as BufferAttribute;
  for (let v = 0; v < data.gelap.length; v++) {
    const n = data.nama[v];
    const c = data.rambut[v]
      ? w.rambut
      : n && sorot.utama.includes(n)
        ? w.sorot
        : n && sorot.bantu?.includes(n)
          ? w.bantu
          : w.tubuh;
    const k = data.gelap[v];
    const f = data.rambut[v] ? 1 : data.isi[v];
    const campur = (a: number, b: number) => (a + (b - a) * f) * k;
    warna.setXYZ(v, campur(w.tubuh.r, c.r), campur(w.tubuh.g, c.g), campur(w.tubuh.b, c.b));
  }
  warna.needsUpdate = true;
}

export function buangRuas(g: BufferGeometry) {
  TURUNAN.delete(g);
  g.dispose();
}

// --- Ruas-ruas badan -----------------------------------------------------------------------------

/** Dari pinggul (0) ke garis bahu (1). */
export const BADAN: Ruas = {
  panjang: 38,
  simetris: true,
  nt: 120,
  ns: 128,
  profil: [
    [-0.24, 0.1, 0.1, 0],
    [-0.21, 3, 4],
    [-0.14, 5.4, 8.4],
    [0, 7, 10.8],
    [0.14, 6.8, 10.2],
    [0.32, 6.2, 9.2, 0.2],
    [0.5, 6.6, 9.9, 0.3],
    [0.7, 7.5, 11.4, 0.3],
    [0.86, 7.3, 12, 0],
    [0.97, 6, 11.4, -0.5],
    [1.05, 4.8, 8.4, -0.8],
    [1.13, 3.8, 4.8, -0.6],
    [1.2, 3, 3.2, -0.2],
    [1.24, 0.1, 0.1, 0],
  ],
  otot: [
    { nama: "dada", t: 0.8, s: 36, pt: 0.16, ps: 36, h: 2.9, miring: 30 },
    { nama: "perut", t: 0.57, s: 13, pt: 0.065, ps: 14, h: 1.1 },
    { nama: "perut", t: 0.45, s: 13, pt: 0.065, ps: 14, h: 1.2 },
    { nama: "perut", t: 0.33, s: 13, pt: 0.065, ps: 14, h: 1.2 },
    { nama: "perut", t: 0.14, s: 11, pt: 0.14, ps: 13, h: 1.1, miring: 20 },
    { nama: "perut_samping", t: 0.27, s: 52, pt: 0.2, ps: 25, h: 1.3, miring: 25 },
    { nama: "perut_samping", t: 0.54, s: 52, pt: 0.09, ps: 22, h: 0.8, miring: -40 },
    { nama: "lats", t: 0.62, s: 116, pt: 0.33, ps: 36, h: 2.4, miring: -45 },
    { nama: "punggung_tengah", t: 0.82, s: 146, pt: 0.16, ps: 22, h: 1.9, miring: 20 },
    { nama: "trapezius", t: 0.84, s: 170, pt: 0.28, ps: 13, h: 1.7, miring: -10 },
    { nama: "trapezius", t: 1.04, s: 128, pt: 0.14, ps: 55, h: 2 },
    { nama: "punggung_bawah", t: 0.3, s: 166, pt: 0.32, ps: 14, h: 1.7 },
  ],
};

export const LEHER: Ruas = {
  panjang: 10,
  simetris: true,
  nt: 24,
  ns: 40,
  profil: [
    [-0.3, 3.6, 3.8],
    [0.2, 3.5, 3.5],
    [0.7, 3.4, 3.3],
    [1.1, 3.2, 3.1],
  ],
  otot: [{ nama: null, t: 0.4, s: 48, pt: 0.75, ps: 17, h: 0.7, miring: 25 }],
};

/** Kepala: 0 = dagu, 1 = ubun-ubun. */
export const KEPALA: Ruas = {
  panjang: 16.5,
  simetris: true,
  nt: 64,
  ns: 72,
  profil: [
    [0, 0.1, 0.1, 2.6],
    [0.03, 1.9, 1.8, 2.8],
    [0.1, 4, 3.5, 1.4],
    [0.24, 5.4, 4.6, 0.5],
    [0.42, 6, 5.1, 0.1],
    [0.6, 6.4, 5.4, -0.2],
    [0.78, 6, 5, -0.3],
    [0.92, 4, 3.4, -0.4],
    [0.98, 1.9, 1.6, -0.5],
    [1, 0.1, 0.1, -0.5],
  ],
  otot: [
    { nama: null, t: 0.42, s: 0, pt: 0.11, ps: 13, h: 1.5 },
    { nama: null, t: 0.545, s: 22, pt: 0.045, ps: 24, h: 0.35 },
    { nama: null, t: 0.22, s: 0, pt: 0.035, ps: 22, h: 0.5 },
    { nama: null, t: 0.45, s: 96, pt: 0.09, ps: 9, h: 1.3 },
  ],
  rambut: (t, s) => {
    const a = Math.abs(s);
    return a < 62 ? t > 0.76 : a < 100 ? t > 0.56 : t > 0.3;
  },
};

/** Dari bahu ke siku; depan = bisep. */
export const LENGAN_ATAS: Ruas = {
  panjang: 22,
  nt: 64,
  ns: 64,
  profil: [
    [-0.2, 0.1, 0.1],
    [-0.17, 2.2, 2],
    [-0.06, 4, 3.6],
    [0.15, 3.9, 3.5],
    [0.5, 3.3, 3.1],
    [0.8, 2.9, 3],
    [1, 2.7, 3],
    [1.1, 1.7, 1.9],
    [1.13, 0.1, 0.1],
  ],
  otot: [
    { nama: "bahu_depan", t: 0.13, s: 25, pt: 0.33, ps: 44, h: 1.9, miring: 60 },
    { nama: "bahu_samping", t: 0.12, s: 92, pt: 0.36, ps: 46, h: 2.3 },
    { nama: "bahu_belakang", t: 0.13, s: 160, pt: 0.32, ps: 42, h: 1.8, miring: -60 },
    { nama: "bisep", t: 0.62, s: 0, pt: 0.34, ps: 58, h: 2 },
    { nama: "trisep", t: 0.52, s: 140, pt: 0.34, ps: 44, h: 1.7 },
    { nama: "trisep", t: 0.56, s: 205, pt: 0.38, ps: 46, h: 1.8 },
  ],
};

/** Dari siku ke pergelangan tangan. */
export const LENGAN_BAWAH: Ruas = {
  panjang: 20,
  nt: 48,
  ns: 48,
  profil: [
    [-0.12, 0.1, 0.1],
    [-0.09, 1.7, 1.8],
    [0, 2.6, 2.8],
    [0.25, 2.9, 3],
    [0.6, 2.2, 2.3],
    [0.9, 1.6, 1.9],
    [1.05, 1.5, 1.8],
  ],
  otot: [
    { nama: "lengan_bawah", t: 0.27, s: 60, pt: 0.36, ps: 50, h: 1.1, miring: -40 },
    { nama: "lengan_bawah", t: 0.3, s: -45, pt: 0.4, ps: 52, h: 1.1, miring: 30 },
    { nama: "lengan_bawah", t: 0.33, s: 160, pt: 0.42, ps: 48, h: 0.8 },
  ],
};

/** Dari sendi pinggul ke lutut; depan = paha depan. */
export const PAHA: Ruas = {
  panjang: 31,
  nt: 76,
  ns: 72,
  profil: [
    [-0.19, 0.1, 0.1, 0],
    [-0.16, 3, 2.8],
    [-0.05, 5.7, 5],
    [0.12, 6.4, 5.7],
    [0.4, 5.6, 5.1],
    [0.7, 4.4, 4.2],
    [0.9, 3.9, 3.8],
    [1.02, 3.7, 3.6],
    [1.1, 2.6, 2.5],
    [1.13, 0.1, 0.1],
  ],
  otot: [
    { nama: "paha_depan", t: 0.44, s: 5, pt: 0.42, ps: 30, h: 1.9 },
    { nama: "paha_depan", t: 0.54, s: 62, pt: 0.4, ps: 38, h: 1.9, miring: -25 },
    { nama: "paha_depan", t: 0.76, s: -42, pt: 0.2, ps: 34, h: 1.8, miring: 45 },
    { nama: null, t: 0.22, s: -78, pt: 0.34, ps: 40, h: 1.2, miring: 40 },
    { nama: "paha_belakang", t: 0.56, s: 152, pt: 0.42, ps: 33, h: 1.8 },
    { nama: "paha_belakang", t: 0.56, s: 212, pt: 0.42, ps: 33, h: 1.7 },
    { nama: null, t: 0.99, s: 0, pt: 0.08, ps: 34, h: 1 },
  ],
};

/** Dari lutut ke pergelangan kaki. */
export const BETIS: Ruas = {
  panjang: 31,
  nt: 64,
  ns: 60,
  profil: [
    [-0.12, 0.1, 0.1],
    [-0.09, 2.3, 2.3],
    [0, 3.5, 3.5],
    [0.25, 3.6, 3.6, -0.5],
    [0.55, 2.9, 2.9, -0.4],
    [0.85, 2, 2.1],
    [1, 2.1, 2.1],
    [1.06, 1.8, 1.8],
    [1.09, 0.1, 0.1],
  ],
  otot: [
    { nama: "betis", t: 0.27, s: 148, pt: 0.25, ps: 38, h: 1.9 },
    { nama: "betis", t: 0.3, s: 216, pt: 0.28, ps: 38, h: 2 },
    { nama: "betis", t: 0.55, s: 100, pt: 0.28, ps: 26, h: 0.7 },
    { nama: null, t: 0.35, s: 35, pt: 0.36, ps: 28, h: 0.9 },
  ],
};

/** Sepatu: 0 = tumit, 1 = ujung jari. "Depan" ruas ini = ke atas. */
export const SEPATU: Ruas = {
  panjang: 18,
  nt: 36,
  ns: 40,
  profil: [
    [0, 0.1, 0.1, 0.2],
    [0.03, 1.6, 1.7, 0.3],
    [0.14, 2.7, 2.6, 0.7],
    [0.35, 2.6, 2.7, 0.6],
    [0.6, 1.9, 3.3, -0.1],
    [0.82, 1.5, 3.3, -0.5],
    [0.95, 1.1, 2.1, -0.8],
    [1, 0.1, 0.1, -0.9],
  ],
};

export const BOKONG: Ruas = {
  panjang: 1,
  nt: 30,
  ns: 40,
  profil: [
    [-7, 0.1, 0.1],
    [-6.4, 2.4, 2.6],
    [-4.5, 4.7, 4.8],
    [0, 5.8, 6],
    [4.5, 4.4, 4.7],
    [6.4, 2.2, 2.4],
    [7, 0.1, 0.1],
  ],
  otot: [{ nama: "bokong", t: -0.2, s: 180, pt: 9, ps: 230, h: 0.6 }],
};
