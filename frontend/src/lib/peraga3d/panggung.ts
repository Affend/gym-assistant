/** Panggung 3D: merangkai badan dan alat, mengikuti pose peraga 2D, lalu menggambarnya ke canvas. */
import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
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

import { arah, LANTAI, UKURAN, type Pose, type Sorotan, type Titik } from "@/lib/peraga/mesin";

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
import { SUDUT_3D, type Arah, type Gerakan3D, type Sudut3D } from "./gerakan";

const BAHU_Z = 14;
const PINGGUL_Z = 6.6;
const PIRING_R = 15;
const TENGAH_X = 120;

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
/** Titik gambar 2D (y ke bawah) → ruang 3D (y ke atas, lantai = 0). */
const ruang = (t: Titik, z = 0) => V(t[0] - TENGAH_X, LANTAI - t[1], z);
const arah3 = (derajat: number) => {
  const [x, y] = arah(derajat);
  return V(x, -y, 0);
};

/** Letak sendi tengah (siku/lutut). Kalau target sedikit di luar jangkauan, ruasnya ikut memanjang. */
function sendiTengah(a: Vector3, b: Vector3, la: number, lb: number, kutub: Vector3) {
  const garis = b.clone().sub(a);
  const d = garis.length();
  garis.divideScalar(d || 1);
  const tekuk = kutub.clone().addScaledVector(garis, -kutub.dot(garis)).normalize();
  if (d >= la + lb - 0.01) return { sendi: a.clone().addScaledVector(garis, (d * la) / (la + lb)), tekuk };
  const x = (d * d + la * la - lb * lb) / (2 * d);
  const y = Math.sqrt(Math.max(0, la * la - x * x));
  return { sendi: a.clone().addScaledVector(garis, x).addScaledVector(tekuk, y), tekuk };
}

/** Pasang mesh: y lokal dari `a` ke `b`, x lokal = depan, z lokal = luar. */
function pasang(m: Mesh, a: Vector3, b: Vector3, panjang: number, depan: Vector3, sisi: 1 | -1) {
  const y = b.clone().sub(a);
  const skala = y.length() / panjang;
  y.normalize();
  const x = depan.clone().addScaledVector(y, -depan.dot(y)).normalize();
  const z = y.clone().cross(x).multiplyScalar(sisi);
  m.matrix.makeBasis(x, y.multiplyScalar(skala), z).setPosition(a);
}

export type Panggung = {
  perbarui: (pose: Pose) => void;
  sorot: (s: Sorotan) => void;
  lihat: (s: Sudut3D) => void;
  ukuran: (lebar: number, tinggi: number) => void;
  buang: () => void;
};

type Warna = { latar: string; tubuh: string; rambut: string; sorot: string; bantu: string; alat: string };

/** Melempar error kalau browser tidak mendukung WebGL. */
export function buatPanggung(canvas: HTMLCanvasElement, g: Gerakan3D, warna: Warna, lengkung = 0): Panggung {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;

  const scene = new Scene();
  scene.background = new Color(warna.latar);
  const kamera = new PerspectiveCamera(30, 4 / 3, 10, 900);
  const fokus = V(g.fokus[0], g.fokus[1], 0);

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

  const torso = mesh(ruas(BADAN, lengkung));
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
  const sisi = ([1, -1] as const).map((s) => ({
    s,
    lenganAtas: mesh(gLenganAtas),
    lenganBawah: mesh(gLenganBawah),
    paha: mesh(gPaha),
    betis: mesh(gBetis),
    sepatu: mesh(gSepatu, sepatuBahan),
    bokong: mesh(gBokong),
    telapak: mesh(gTelapak, polos),
    jari: [0, 1, 2, 3].map(() => mesh(gJari, polos)),
  }));

  // --- Alat ---
  const besi = new MeshStandardMaterial({ color: warna.alat, roughness: 0.35, metalness: 0.6 });
  const karet = new MeshStandardMaterial({ color: "#4d4d4d", roughness: 0.75, transparent: true });
  const tabung = (r: number, p: number) => simpan(new CylinderGeometry(r, r, p, 40)).rotateX(Math.PI / 2);
  const bar = new Group();
  const tambahBar = (bentuk: BufferGeometry, z: number, bahan: MeshStandardMaterial) => {
    const m = new Mesh(bentuk, bahan);
    m.position.z = z;
    m.castShadow = true;
    bar.add(m);
  };
  tambahBar(tabung(0.95, 100), 0, besi);
  const [gLengan, gPiring, gPusat] = [tabung(1.8, 20), tabung(PIRING_R, 4), tabung(5, 4.8)];
  for (const s of [1, -1]) {
    tambahBar(gLengan, s * 55, besi);
    tambahBar(gPiring, s * 49.5, karet);
    tambahBar(gPusat, s * 49.5, besi);
  }
  scene.add(bar);

  const bahanLantai = new MeshStandardMaterial({ color: "#2b2b2b", roughness: 0.95 });
  const lantai = new Mesh(simpan(new CircleGeometry(92, 72)), bahanLantai);
  lantai.rotation.x = -Math.PI / 2;
  lantai.receiveShadow = true;
  scene.add(lantai);

  const bahanBench = new MeshStandardMaterial({ color: "#33373d", roughness: 0.7 });
  if (g.bench) {
    const kotak = (p: Arah, ukuran: Arah, bahan: MeshStandardMaterial) => {
      const m = new Mesh(simpan(new BoxGeometry(...ukuran)), bahan);
      m.position.set(...p);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
    };
    kotak([-12, 28.2, 0], [80, 5.4, 20], bahanBench);
    kotak([-42, 13, 0], [4, 26, 4], besi);
    kotak([18, 13, 0], [4, 26, 4], besi);
    kotak([18, 1.2, 0], [4, 2.4, 28], besi);
    for (const z of [33, -33]) {
      kotak([-44, 36, z], [4, 72, 4], besi);
      kotak([-41, 69, z], [7, 2.4, 4], besi);
      kotak([-39, 72, z], [2, 6, 4], besi);
    }
    kotak([-44, 1.2, 0], [4, 2.4, 70], besi);
  }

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
    karet.opacity = 1 - 0.62 * samping;
    karet.depthWrite = samping < 0.05;
    renderer.render(scene, kamera);
  };
  kontrol.addEventListener("change", gambar);

  const lihat = (s: Sudut3D) => {
    const d = V(...SUDUT_3D[s].arah).normalize();
    kamera.position.copy(fokus).addScaledVector(d, g.jarak * (s === "atas" ? 1.15 : 1));
    kontrol.update();
    gambar();
  };

  const perbarui = (p: Pose) => {
    const atas = arah3(p.badan);
    const depan = arah3(p.badan + 90);
    const luar = V(0, 0, 1);
    const pinggul = ruang(p.pinggul);
    const bahu = pinggul.clone().addScaledVector(atas, UKURAN.badan);
    torso.matrix.makeBasis(depan, atas, luar).setPosition(pinggul);

    const arahKepala = arah3(p.badan + (p.kepala ?? 8));
    const depanKepala = arah3(p.badan + (p.kepala ?? 8) + 90);
    const dagu = bahu.clone().addScaledVector(arahKepala, 6).addScaledVector(depanKepala, 0.6);
    kepala.matrix.makeBasis(depanKepala, arahKepala, luar).setPosition(dagu);
    const pangkalLeher = bahu.clone().addScaledVector(atas, 1).addScaledVector(depan, -0.6);
    leher.matrix.makeBasis(depanKepala, arahKepala, luar).setPosition(pangkalLeher);

    const pusatBar =
      g.bar === "punggung"
        ? bahu.clone().addScaledVector(depan, -8.2).addScaledVector(atas, 2.5)
        : ruang([(p.tangan[0][0] + p.tangan[1][0]) / 2, (p.tangan[0][1] + p.tangan[1][1]) / 2]);
    bar.position.copy(pusatBar);

    for (const b of sisi) {
      const { s } = b;
      const kutub = (a: Arah) => V(a[0], a[1], a[2] * s).normalize();

      const bahuS = bahu.clone().addScaledVector(atas, -1.5).setZ(s * BAHU_Z);
      const tangan = pusatBar.clone().setZ(s * g.tanganZ);
      const pergelangan = tangan.clone();
      const lengan = sendiTengah(bahuS, pergelangan, UKURAN.lenganAtas, UKURAN.lenganBawah, kutub(g.siku));
      // Bidang tekuk lengan; bisep ada di sisi dalam tekukan.
      const normalLengan = tangan.clone().sub(bahuS).cross(lengan.tekuk).normalize();
      const bisep = (dari: Vector3, ke: Vector3) => normalLengan.clone().cross(ke.clone().sub(dari).normalize()).negate();
      pasang(b.lenganAtas, bahuS, lengan.sendi, LENGAN_ATAS.panjang, bisep(bahuS, lengan.sendi), s);
      pasang(b.lenganBawah, lengan.sendi, pergelangan, LENGAN_BAWAH.panjang, bisep(lengan.sendi, pergelangan), s);
      const arahTangan = pergelangan.clone().sub(lengan.sendi).normalize();
      const pusatTelapak = tangan.clone().addScaledVector(arahTangan, -1.6);
      b.telapak.matrix
        .makeBasis(
          arahTangan.clone().multiplyScalar(2.5),
          arahTangan.clone().cross(luar).normalize().multiplyScalar(2),
          V(0, 0, 3.1),
        )
        .setPosition(pusatTelapak);
      b.jari.forEach((j, i) => j.matrix.makeTranslation(tangan.x, tangan.y, tangan.z + (i - 1.5) * 1.5));

      const pangkal = pinggul.clone().addScaledVector(atas, -1).setZ(s * PINGGUL_Z);
      const kaki = ruang(p.kaki[0], s * g.kakiZ);
      const tungkai = sendiTengah(pangkal, kaki, UKURAN.paha, UKURAN.betis, kutub(g.lutut));
      const normalKaki = kaki.clone().sub(pangkal).cross(tungkai.tekuk).normalize();
      const depanKaki = (dari: Vector3, ke: Vector3) => normalKaki.clone().cross(ke.clone().sub(dari).normalize());
      const depanPaha = depanKaki(pangkal, tungkai.sendi);
      pasang(b.paha, pangkal, tungkai.sendi, PAHA.panjang, depanPaha, s);
      pasang(b.betis, tungkai.sendi, kaki, BETIS.panjang, depanKaki(tungkai.sendi, kaki), s);

      const keluar = (s * g.jariKeluar * Math.PI) / 180;
      const jari = V(Math.cos(keluar), 0, Math.sin(keluar));
      const tumit = kaki.clone().setY(2).addScaledVector(jari, -4.8);
      pasang(b.sepatu, tumit, tumit.clone().addScaledVector(jari, SEPATU.panjang), SEPATU.panjang, V(0, 1, 0), s);

      // Bokong mengisi lipatan pinggul: arahnya di antara belakang badan dan belakang paha.
      const belakang = depan.clone().add(depanPaha).negate().normalize();
      const sumbu = luar.clone().cross(belakang).normalize();
      b.bokong.matrix
        .makeBasis(belakang.clone().negate(), sumbu, V(0, 0, s))
        .setPosition(pangkal.clone().addScaledVector(belakang, 3));
    }
    gambar();
  };

  const warnaBadan: WarnaBadan = {
    tubuh: new Color(warna.tubuh),
    rambut: new Color(warna.rambut),
    sorot: new Color(warna.sorot),
    bantu: new Color(warna.bantu),
  };
  lihat("serong");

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
      for (const b of [kulit, polos, sepatuBahan, besi, karet, bahanLantai, bahanBench]) b.dispose();
      utama.shadow.dispose();
      renderer.dispose();
    },
  };
}
