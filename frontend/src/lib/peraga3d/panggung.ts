/** Panggung 3D: merangkai badan dan alat, mengikuti pose peraga 2D, lalu menggambarnya ke canvas. */
import {
  Box3,
  BufferGeometry,
  CircleGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

import { durasi, UKURAN, waktuLangkah, type Peraga, type Sorotan } from "@/lib/peraga/mesin";

import { buatAlat } from "./alat";
import {
  BADAN,
  BETIS,
  BOKONG,
  buangRuas,
  buatRuas,
  KEPALA,
  LEHER,
  LENGAN_ATAS,
  LENGAN_BAWAH,
  PAHA,
  SEPATU,
  warnaiRuas,
  type WarnaBadan,
} from "./badan";
import { SUDUT_3D, type Arah, type Genggam, type Gerakan3D, type Sudut3D } from "./gerakan";
import {
  arahGenggam,
  buatPose,
  keDua,
  kurang,
  putar,
  satuan,
  sendiTengah,
  silang,
  tambah,
  tegakLurus,
  type Sendi,
} from "./pose";

const V = (a: Arah) => new Vector3(...a);
const kali = (a: Arah, k: number): Arah => [a[0] * k, a[1] * k, a[2] * k];

/** Pasang mesh: y lokal dari `a` ke `b`, x lokal = depan, z lokal = luar. */
function pasang(m: Mesh, a: Arah, b: Arah, panjangRuas: number, depan: Arah, sisi: 1 | -1) {
  const y = satuan(kurang(b, a));
  const skala = Math.hypot(...kurang(b, a)) / panjangRuas;
  const x = tegakLurus(depan, y);
  basis(m, x, kali(y, skala), kali(silang(y, x), sisi), a);
}
function basis(m: Mesh, x: Arah, y: Arah, z: Arah, p: Arah) {
  m.matrix.makeBasis(V(x), V(y), V(z)).setPosition(V(p));
}

/** Tebal badan di luar titik sendi, supaya tidak terpotong tepi layar. */
const TEBAL = 7;
const SEPATU_DEPAN = SEPATU.panjang - 4.8;
/** Arah telapak, dinaikkan secukupnya kalau ujung jarinya menembus lantai. */
function arahJari(jari: Arah, kaki: Arah): Arah {
  if (jari[1] >= 0) return jari;
  const datar = Math.hypot(jari[0], jari[2]);
  let sudut = Math.atan2(-jari[1], datar);
  while (sudut > 0 && kaki[1] - 2 * Math.cos(sudut) - SEPATU_DEPAN * Math.sin(sudut) < 0.6) sudut -= 0.01;
  const [c, s] = [Math.cos(sudut), Math.sin(sudut)];
  return datar < 0.02 ? [c, -s, 0] : [(jari[0] / datar) * c, -s, (jari[2] / datar) * c];
}

export type Panggung = {
  /** Gambar keadaan pada detik ke-t. */
  perbarui: (t: number) => void;
  sorot: (s: Sorotan) => void;
  lihat: (s: Sudut3D) => void;
  ukuran: (lebar: number, tinggi: number) => void;
  buang: () => void;
};

type Warna = { latar: string; tubuh: string; rambut: string; sorot: string; bantu: string; alat: string };

/** Melempar error kalau browser tidak mendukung WebGL. */
export function buatPanggung(canvas: HTMLCanvasElement, p: Peraga, g: Gerakan3D, warna: Warna): Panggung {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;

  const scene = new Scene();
  scene.background = new Color(warna.latar);
  const kamera = new PerspectiveCamera(30, 4 / 3, 10, 900);
  const poseDi = buatPose(p, g);

  scene.add(new HemisphereLight(0xffffff, 0x3a3f4a, 1.15));
  const utama = new DirectionalLight(0xffffff, 2.3);
  utama.position.set(70, 170, 110);
  utama.castShadow = true;
  utama.shadow.mapSize.set(1024, 1024);
  Object.assign(utama.shadow.camera, { left: -95, right: 95, top: 110, bottom: -95, near: 20, far: 420 });
  utama.shadow.radius = 5;
  scene.add(utama);
  const tepi = new DirectionalLight(0xbcd0ff, 1.3);
  tepi.position.set(-120, 90, -90);
  scene.add(tepi);

  // --- Badan ---
  const geo: BufferGeometry[] = [];
  const simpan = <T extends BufferGeometry>(x: T) => {
    geo.push(x);
    return x;
  };
  const ruas = (r: Parameters<typeof buatRuas>[0], l = 0) => simpan(buatRuas(r, l));
  const kulit = new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.02 });
  const polos = new MeshStandardMaterial({ color: warna.tubuh, roughness: 0.62 });
  const sepatuBahan = new MeshStandardMaterial({ color: "#5a5a5a", roughness: 0.8 });
  const badan = new Group();
  scene.add(badan);
  const mesh = (bentuk: BufferGeometry, bahan = kulit) => {
    const m = new Mesh(bentuk, bahan);
    m.matrixAutoUpdate = false;
    m.castShadow = true;
    // Batas geometri berubah tiap pose; badan selalu di tengah layar, jadi tidak perlu dicek.
    m.frustumCulled = false;
    badan.add(m);
    return m;
  };

  const torso = mesh(ruas(BADAN, p.langkah[0].pose.lengkung));
  const leher = mesh(ruas(LEHER));
  const kepala = mesh(ruas(KEPALA));
  const [gLenganAtas, gLenganBawah, gPaha, gBetis, gSepatu, gBokong] = [
    ruas(LENGAN_ATAS),
    ruas(LENGAN_BAWAH),
    ruas(PAHA),
    ruas(BETIS),
    ruas(SEPATU),
    ruas(BOKONG),
  ];
  const gTelapak = simpan(new SphereGeometry(1, 20, 14));
  const gJari = simpan(new TorusGeometry(1.75, 0.82, 10, 20));
  const genggam = keDua<Genggam>(g.genggam, "z");
  const sisi = ([1, -1] as const).map((s) => ({
    s,
    lenganAtas: mesh(gLenganAtas),
    lenganBawah: mesh(gLenganBawah),
    paha: mesh(gPaha),
    betis: mesh(gBetis),
    sepatu: mesh(gSepatu, sepatuBahan),
    bokong: mesh(gBokong),
    telapak: mesh(gTelapak, polos),
    genggam: genggam[s === 1 ? 0 : 1],
    jari: [0, 1, 2, 3].map(() => mesh(genggam[s === 1 ? 0 : 1] === "datar" ? gTelapak : gJari, polos)),
  }));

  // --- Alat ---
  const alat = buatAlat(p, g, warna.alat);
  scene.add(alat.grup);

  // --- Ukuran adegan: semua titik badan & alat selama satu putaran, supaya kamera pas. ---
  const titik: Vector3[] = [...alat.batas];
  const sikuDari = (s: Sendi) =>
    s.bahu.map((b, i) => sendiTengah(b, s.tangan[i], UKURAN.lenganAtas, UKURAN.lenganBawah, s.siku[i]).sendi);
  const waktu = [...p.langkah.map((_, i) => waktuLangkah(p, i)), ...[...Array(8).keys()].map((i) => (durasi(p) * i) / 8)];
  for (const t of waktu) {
    const s = poseDi(t);
    const ubun = tambah(tambah(s.pinggul, s.atas, UKURAN.badan), putar(s.atas, s.luar, -s.kepala), 24);
    const semua = [s.pinggul, ubun, ...s.bahu, ...s.tangan, ...sikuDari(s), ...s.kaki, ...s.kaki.map((k, j) => tambah(k, s.jari[j], 12))];
    titik.push(...semua.map(V), ...alat.batasGerak(s));
  }
  const kotakBatas = new Box3().setFromPoints(titik);
  const fokus = kotakBatas.getCenter(new Vector3());
  const tapak = Math.max(70, ...titik.map((q) => Math.hypot(q.x - fokus.x, q.z - fokus.z))) + 8;
  /** Jarak kamera terdekat yang masih memuat semua titik dari arah `d`. */
  const jarakPas = (d: Vector3) => {
    const kanan = V([0, 1, 0]).cross(d).normalize();
    const atas = d.clone().cross(kanan);
    const tan = Math.tan((kamera.fov * Math.PI) / 360) * 0.94;
    return Math.max(
      ...titik.map((q) => {
        const v = q.clone().sub(fokus);
        return v.dot(d) + Math.max(Math.abs(v.dot(atas)) + TEBAL, (Math.abs(v.dot(kanan)) + TEBAL) / (4 / 3)) / tan;
      }),
    );
  };

  const bahanLantai = new MeshStandardMaterial({ color: "#2b2b2b", roughness: 0.95 });
  const lantai = new Mesh(simpan(new CircleGeometry(tapak, 72)), bahanLantai);
  lantai.rotation.x = -Math.PI / 2;
  lantai.position.set(fokus.x, 0, fokus.z);
  lantai.receiveShadow = true;
  scene.add(lantai);
  utama.position.x += fokus.x;
  utama.target.position.set(fokus.x, 0, 0);
  scene.add(utama.target);
  Object.assign(utama.shadow.camera, { left: -tapak, right: tapak, top: tapak + 30, bottom: -tapak });

  // --- Kamera ---
  const kontrol = new OrbitControls(kamera, canvas);
  kontrol.enableZoom = false;
  kontrol.enablePan = false;
  kontrol.minPolarAngle = 0.12;
  kontrol.maxPolarAngle = Math.PI / 2 - 0.02;
  // Geser ke samping = putar; geser ke atas/bawah di HP tetap menggulir halaman.
  canvas.style.touchAction = "pan-y";
  kontrol.target.copy(fokus);

  let dibuang = false;
  const gambar = () => {
    if (dibuang) return;
    // Dari samping, piringan menutupi badan → dibuat tembus pandang.
    const arahKamera = kamera.position.clone().sub(fokus).normalize();
    const samping = Math.min(1, Math.max(0, (Math.abs(arahKamera.z) - 0.72) / 0.2));
    alat.pudar(samping);
    renderer.render(scene, kamera);
  };
  kontrol.addEventListener("change", gambar);

  const lihat = (s: Sudut3D) => {
    const d = V(SUDUT_3D[s].arah);
    // Tiang mesin di depan orangnya akan menutupi badan → lihat agak dari samping.
    if (s === "depan" && alat.tiangDepan) d.z += 0.42;
    d.normalize();
    kamera.position.copy(fokus).addScaledVector(d, jarakPas(d));
    kontrol.update();
    gambar();
  };

  const tempatkan = (p: Sendi) => {
    const { atas, depan, luar } = p;
    basis(torso, depan, atas, luar, p.pinggul);
    const bahu = tambah(p.pinggul, atas, UKURAN.badan);
    const arahKepala = putar(atas, luar, -p.kepala);
    const depanKepala = putar(depan, luar, -p.kepala);
    basis(kepala, depanKepala, arahKepala, luar, tambah(tambah(bahu, arahKepala, 6), depanKepala, 0.6));
    basis(leher, depanKepala, arahKepala, luar, tambah(tambah(bahu, atas, 1), depan, -0.6));

    sisi.forEach((b, i) => {
      const { s } = b;
      const bahuS = p.bahu[i];
      const tangan = p.tangan[i];
      const lengan = sendiTengah(bahuS, tangan, UKURAN.lenganAtas, UKURAN.lenganBawah, p.siku[i]);
      // Bisep ada di sisi dalam tekukan siku.
      const bisep = kali(lengan.tekuk, -1);
      pasang(b.lenganAtas, bahuS, lengan.sendi, LENGAN_ATAS.panjang, bisep, s);
      pasang(b.lenganBawah, lengan.sendi, tangan, LENGAN_BAWAH.panjang, bisep, s);
      const arahTangan = satuan(kurang(tangan, lengan.sendi));
      if (b.genggam === "datar") {
        // Telapak terbuka: rebah ke depan kalau lengan menumpu ke bawah, selain itu searah lengan.
        const tumpu = arahTangan[1] < -0.5;
        const jari: Arah = tumpu ? satuan([1, 0, s * 0.12]) : arahTangan;
        const punggung = tumpu ? ([0, 1, 0] as Arah) : tegakLurus([0, 0, 1], jari);
        const lebar = silang(jari, punggung);
        basis(b.telapak, kali(jari, 3.6), kali(punggung, 1.3), kali(lebar, 2.9), tambah(tangan, jari, 1.2));
        b.jari.forEach((j, n) =>
          basis(
            j,
            kali(jari, 2.9),
            kali(punggung, 0.75),
            kali(lebar, 0.75),
            tambah(tambah(tangan, jari, 5.4 - Math.abs(n - 1.5) * 0.5), lebar, (n - 1.5) * 1.5),
          ),
        );
      } else {
        const sumbu = arahGenggam(b.genggam, arahTangan);
        const tebal = satuan(silang(sumbu, arahTangan));
        basis(b.telapak, kali(arahTangan, 2.5), kali(tebal, 2), kali(sumbu, 3.1), tambah(tangan, arahTangan, -1.6));
        const x = tegakLurus(arahTangan, sumbu);
        b.jari.forEach((j, n) => basis(j, x, silang(sumbu, x), sumbu, tambah(tangan, sumbu, (n - 1.5) * 1.5)));
      }

      const pangkal = p.pangkalPaha[i];
      const kaki = p.kaki[i];
      const tungkai = sendiTengah(pangkal, kaki, UKURAN.paha, UKURAN.betis, p.lutut[i]);
      const depanPaha = tegakLurus(tungkai.tekuk, satuan(kurang(tungkai.sendi, pangkal)));
      pasang(b.paha, pangkal, tungkai.sendi, PAHA.panjang, depanPaha, s);
      pasang(b.betis, tungkai.sendi, kaki, BETIS.panjang, tungkai.tekuk, s);

      const jari0 = arahJari(p.jari[i], kaki);
      const tulangKering = satuan(kurang(tungkai.sendi, kaki));
      const punggungKaki = tegakLurus(tambah(tulangKering, tegakLurus(tungkai.tekuk, tulangKering)), jari0);
      const jari = putar(jari0, punggungKaki, -s * (g.jariKeluar ?? 5));
      const tumit = tambah(tambah(kaki, jari, -4.8), punggungKaki, -2);
      pasang(b.sepatu, tumit, tambah(tumit, jari, SEPATU.panjang), SEPATU.panjang, punggungKaki, s);

      // Bokong mengisi lipatan pinggul: arahnya di antara belakang badan dan belakang paha.
      const depanPinggul = silang(atas, p.luarPinggul);
      const muka = tegakLurus(tambah(depanPinggul, depanPaha), p.luarPinggul);
      basis(b.bokong, muka, silang(p.luarPinggul, muka), kali(p.luarPinggul, s), tambah(pangkal, muka, -3));
    });
    alat.perbarui(p);
    gambar();
  };
  const perbarui = (t: number) => tempatkan(poseDi(t));

  const warnaBadan: WarnaBadan = {
    tubuh: new Color(warna.tubuh),
    rambut: new Color(warna.rambut),
    sorot: new Color(warna.sorot),
    bantu: new Color(warna.bantu),
  };
  lihat(g.sudut ?? "serong");

  return {
    perbarui,
    lihat,
    sorot: (s) => {
      for (const x of geo) warnaiRuas(x, s, warnaBadan);
    },
    ukuran: (lebar, tinggi) => {
      if (!lebar || !tinggi) return;
      renderer.setSize(lebar, tinggi, false);
      kamera.aspect = lebar / tinggi;
      kamera.updateProjectionMatrix();
      gambar();
    },
    buang: () => {
      dibuang = true;
      kontrol.dispose();
      geo.forEach(buangRuas);
      for (const b of [kulit, polos, sepatuBahan, bahanLantai]) b.dispose();
      alat.buang();
      utama.shadow.dispose();
      renderer.dispose();
    },
  };
}
