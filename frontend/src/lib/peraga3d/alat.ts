/** Alat gym 3D: diterjemahkan dari alat peraga 2D, atau dari daftar khusus di pengaturan gerakan. */
import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Object3D,
} from "three";

import { LANTAI, UKURAN, type Alat, type Peraga } from "@/lib/peraga/mesin";

import type { Alat3D, Arah, Genggam, Gerakan3D, Titik3 } from "./gerakan";
import { arahGenggam, keDua, kurang, panjang, ruang, satuan, sendiTengah, silang, tambah, TENGAH_X, type Sendi } from "./pose";

const V = (a: Arah) => new Vector3(...a);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const tengah = (s: Sendi): Arah => [0, 1, 2].map((i) => (s.tangan[0][i] + s.tangan[1][i]) / 2) as Arah;

/** Alat peraga 2D (tampak samping) → alat 3D dengan lebar ke samping. */
function terjemahkan(al: Alat, g: Gerakan3D): Alat3D[] {
  const lebar = g.lebar ?? 24;
  switch (al.jenis) {
    case "piring":
      return [{ jenis: "barbel", di: al.di, geser: al.geser, r: al.r ?? 15 }];
    case "barDepan":
      return [{ jenis: "barbel", di: "tangan", r: 15 }];
    case "dumbel":
      return [{ jenis: "dumbel", di: al.di }];
    case "kettlebell":
      return [{ jenis: "kettlebell" }];
    case "kotak":
      return [
        {
          jenis: "kotak",
          pusat: [...al.pusat, g.kotakZ ?? 0],
          ukuran: [...al.ukuran, al.gelap ? 46 : lebar],
          sudut: al.sudut,
          ikut: al.ikut,
          bahan: al.gelap ? "matras" : "busa",
        },
      ];
    case "garis": {
      const r = (al.tebal ?? 3) * 0.6;
      const pusat = g.kotakZ ?? 0;
      const z = g.garisZ ? [g.garisZ, -g.garisZ] : [pusat];
      const batang = z.map((k): Alat3D => ({ jenis: "batang", a: [...al.a, k], b: [...al.b, k], r }));
      // Tiang yang menapak lantai diberi kaki melintang supaya terlihat kokoh.
      if (al.b[1] >= LANTAI && al.a[1] < LANTAI - 5) {
        const kaki = g.garisZ ? g.garisZ * 2 + 6 : 30;
        batang.push({ jenis: "kotak", pusat: [al.b[0], LANTAI - 1.2, pusat], ukuran: [4.5, 2.4, kaki], bahan: "besi" });
      }
      return batang;
    }
    case "roda":
      return [{ jenis: "roda", pusat: al.pusat && [...al.pusat, 0], ikut: al.ikut, r: al.r, lebar: g.rodaLebar ?? 28, busa: al.r < 6 }];
    case "kabel": {
      const r = al.tebal ? al.tebal * 0.45 : undefined;
      if (al.ke === "x:p0" || al.ke === "x:p1") {
        const i = al.ke === "x:p0" ? 0 : 1;
        return [{ jenis: "kabel", dari: [...al.dari, i ? -5 : 5], ke: i ? "p1" : "p0", r }];
      }
      if (g.kabelZ) {
        return ([0, 1] as const).map((i) => ({
          jenis: "kabel",
          dari: [...al.dari, i ? -g.kabelZ! : g.kabelZ!] as Titik3,
          ke: `tangan${i}` as const,
          r,
        }));
      }
      return [{ jenis: "kabel", dari: [...al.dari, 0], ke: "tangan", r }];
    }
    default:
      return [];
  }
}

export type AlatPanggung = {
  grup: Group;
  perbarui: (s: Sendi) => void;
  /** Titik-titik tepi alat yang diam, dan alat yang ikut bergerak, untuk mengatur kamera. */
  batas: Vector3[];
  batasGerak: (s: Sendi) => Vector3[];
  /** Ada tiang tinggi tepat di depan orangnya (mesin kabel). */
  tiangDepan: boolean;
  /** Piringan jadi tembus pandang (0–1) saat dilihat dari samping. */
  pudar: (f: number) => void;
  buang: () => void;
};

export function buatAlat(p: Peraga, g: Gerakan3D, warna: string): AlatPanggung {
  const daftar = [...(g.alat ?? (p.alat ?? []).flatMap((al) => terjemahkan(al, g))), ...(g.tambahan ?? [])];
  const genggam = keDua<Genggam>(g.genggam, "z");
  const grup = new Group();
  const geo: BufferGeometry[] = [];
  const bahan = {
    besi: new MeshStandardMaterial({ color: warna, roughness: 0.35, metalness: 0.6 }),
    rangka: new MeshStandardMaterial({ color: warna, roughness: 0.65, metalness: 0.25 }),
    piring: new MeshStandardMaterial({ color: "#4d4d4d", roughness: 0.75, transparent: true }),
    karet: new MeshStandardMaterial({ color: "#4d4d4d", roughness: 0.75 }),
    busa: new MeshStandardMaterial({ color: "#33373d", roughness: 0.7 }),
    matras: new MeshStandardMaterial({ color: "#3b4250", roughness: 0.9 }),
  };
  type Bahan = keyof typeof bahan;
  const batas: Vector3[] = [];
  const gerak: ((s: Sendi) => void)[] = [];
  let lebarGerak = 0;
  let tinggiGerak = 0;

  const simpan = <T extends BufferGeometry>(x: T) => {
    geo.push(x);
    return x;
  };
  const mesh = (bentuk: BufferGeometry, b: Bahan, induk: Object3D = grup) => {
    const m = new Mesh(bentuk, bahan[b]);
    m.castShadow = true;
    m.receiveShadow = b !== "piring";
    induk.add(m);
    return m;
  };
  /** Silinder sepanjang sumbu z. */
  const tabungZ = (r: number, p: number) => simpan(new CylinderGeometry(r, r, p, 32)).rotateX(Math.PI / 2);
  const gTabung = simpan(new CylinderGeometry(1, 1, 1, 16));
  /** Bentangkan tabung satuan dari a ke b. */
  const bentang = (m: Mesh, a: Arah, b: Arah, r: number) => {
    const d = kurang(b, a);
    m.position.copy(V(tambah(a, d, 0.5)));
    m.quaternion.setFromUnitVectors(Y, V(satuan(d)));
    m.scale.set(r, Math.max(0.01, panjang(d)), r);
  };
  const dumbel = () => {
    const d = new Group();
    mesh(tabungZ(1, 14), "besi", d);
    for (const s of [1, -1]) {
      mesh(tabungZ(5, 4.6), "karet", d).position.z = s * 7.2;
      mesh(tabungZ(2.2, 5.2), "besi", d).position.z = s * 7.2;
    }
    grup.add(d);
    return d;
  };

  for (const al of daftar) {
    switch (al.jenis) {
      case "kotak": {
        const m = mesh(simpan(new BoxGeometry(...al.ukuran)), al.bahan === "besi" ? "rangka" : (al.bahan ?? "busa"));
        m.rotation.z = (-(al.sudut ?? 0) * Math.PI) / 180;
        const { ikut } = al;
        if (ikut) {
          gerak.push((s) => m.position.copy(V(tambah(s.titik(ikut), [al.pusat[0], -al.pusat[1], al.pusat[2]]))));
        } else {
          m.position.copy(V(ruang(al.pusat)));
          m.updateMatrixWorld();
          for (const x of [-1, 1])
            for (const y of [-1, 1])
              for (const z of [-1, 1])
                batas.push(
                  new Vector3((x * al.ukuran[0]) / 2, (y * al.ukuran[1]) / 2, (z * al.ukuran[2]) / 2).applyMatrix4(m.matrixWorld),
                );
        }
        break;
      }
      case "batang": {
        const [a, b] = [ruang(al.a), ruang(al.b)];
        bentang(mesh(gTabung, "besi"), a, b, al.r ?? 1.8);
        batas.push(V(a), V(b));
        break;
      }
      case "roda": {
        const m = mesh(tabungZ(al.r, al.lebar), al.busa ? "karet" : "busa");
        if (!al.busa) mesh(tabungZ(al.r * 0.3, al.lebar + 1.5), "besi", m);
        const { ikut } = al;
        if (ikut) {
          gerak.push((s) => m.position.copy(V(s.titik(ikut))));
        } else if (al.pusat) {
          const c = ruang(al.pusat);
          m.position.copy(V(c));
          batas.push(V(tambah(c, [al.r, al.r, 0])), V(tambah(c, [-al.r, -al.r, 0])));
        }
        break;
      }
      case "kabel": {
        const m = mesh(gTabung, "besi");
        const dari = ruang(al.dari);
        const { ke } = al;
        if (!al.r) {
          const katrol = mesh(tabungZ(3.4, 2.2), "karet");
          katrol.position.copy(V(dari));
          mesh(tabungZ(1, 3), "besi", katrol);
        }
        gerak.push((s) => {
          const ujung =
            ke === "tangan"
              ? tengah(s)
              : ke === "tangan0" || ke === "tangan1"
                ? s.tangan[ke === "tangan0" ? 0 : 1]
                : tambah(s.titik(`x:${ke}`), [0, 0, dari[2]]);
          bentang(m, dari, ujung, al.r ?? 0.4);
        });
        batas.push(V(dari));
        break;
      }
      case "tuas": {
        const poros = ruang(al.poros);
        for (const z of [al.z, -al.z]) {
          const a: Arah = [poros[0], poros[1], z];
          const lengan = mesh(gTabung, "besi");
          mesh(tabungZ(2.6, 3), "karet").position.copy(V(a));
          bentang(mesh(gTabung, "besi"), a, [a[0] * 0.8, a[1] - 9, z * 0.6], 1.4);
          gerak.push((s) => {
            const c = s.titik({ ruas: "betis0", f: 0.88, n: al.poros[0] > TENGAH_X ? 6.5 : -6.5 });
            bentang(lengan, a, [c[0], c[1], z], 1.4);
          });
        }
        break;
      }
      case "pegangan": {
        const m = mesh(tabungZ(0.95, al.lebar), "besi");
        gerak.push((s) => m.position.copy(V(tengah(s))));
        lebarGerak = Math.max(lebarGerak, al.lebar / 2);
        break;
      }
      case "barbel": {
        const bar = new Group();
        const r = al.r ?? 15;
        mesh(tabungZ(0.95, 100), "besi", bar);
        for (const s of [1, -1]) {
          mesh(tabungZ(1.8, 20), "besi", bar).position.z = s * 55;
          mesh(tabungZ(r, 4), "piring", bar).position.z = s * 49.5;
          mesh(tabungZ(r / 3, 4.8), "besi", bar).position.z = s * 49.5;
        }
        grup.add(bar);
        const [maju, naik] = al.geser ?? [0, 0];
        gerak.push((s) => {
          const c =
            al.di === "tangan" || g.barPunggung ? tengah(s) : tambah(tambah(s.titik(al.di), s.depan, maju), s.atas, naik);
          bar.position.copy(V(c));
        });
        lebarGerak = 62;
        tinggiGerak = r - 6;
        break;
      }
      case "dumbel": {
        if (al.tegak) {
          // Satu dumbbell dipegang dua tangan di piringan atasnya, menggantung lurus ke bawah.
          const d = dumbel();
          d.rotation.x = Math.PI / 2;
          gerak.push((s) => d.position.copy(V(tambah(tengah(s), [0, -4, 0]))));
          break;
        }
        for (const i of al.di === undefined ? ([0, 1] as const) : [al.di]) {
          const d = dumbel();
          gerak.push((s) => {
            const siku = sendiTengah(s.bahu[i], s.tangan[i], UKURAN.lenganAtas, UKURAN.lenganBawah, s.siku[i]).sendi;
            d.position.copy(V(s.tangan[i]));
            d.quaternion.setFromUnitVectors(Z, V(arahGenggam(genggam[i], satuan(kurang(s.tangan[i], siku)))));
          });
        }
        lebarGerak = Math.max(lebarGerak, 34);
        break;
      }
      case "kettlebell": {
        const k = new Group();
        mesh(simpan(new SphereGeometry(7.4, 32, 24)), "karet", k).position.y = -9;
        const gagang = mesh(simpan(new TorusGeometry(4.4, 1.1, 12, 32)), "besi", k);
        gagang.rotation.y = Math.PI / 2;
        gagang.position.y = -0.6;
        grup.add(k);
        gerak.push((s) => k.position.copy(V(tengah(s))));
        break;
      }
      case "bantalLengan": {
        const bentuk = simpan(new BoxGeometry(4, 19, 10));
        for (const i of [0, 1] as const) {
          const m = mesh(bentuk, "busa");
          gerak.push((s) => {
            const tangan = s.tangan[i];
            const siku = sendiTengah(s.bahu[i], tangan, UKURAN.lenganAtas, UKURAN.lenganBawah, s.siku[i]).sendi;
            const y = satuan(kurang(tangan, siku));
            // Bantalan ada di sisi yang didorong lengan: depan saat terbuka, tengah saat rapat.
            const arahLengan = kurang(tangan, s.bahu[i]);
            const n = satuan(silang(y, [arahLengan[0], 0, arahLengan[2]]));
            const x: Arah = i ? [-n[0], -n[1], -n[2]] : n;
            m.matrixAutoUpdate = false;
            m.matrix.makeBasis(V(x), V(y), V(silang(x, y))).setPosition(V(tambah(tambah(siku, y, 10), x, 5)));
          });
        }
        break;
      }
      case "talikabel": {
        const dari = ruang(al.dari);
        const kabel = mesh(gTabung, "besi");
        const tali = [mesh(gTabung, "karet"), mesh(gTabung, "karet")];
        const katrol = mesh(tabungZ(3.4, 2.2), "karet");
        katrol.position.copy(V(dari));
        gerak.push((s) => {
          const c = tengah(s);
          const simpul = tambah(c, satuan(kurang(dari, c)), 15);
          bentang(kabel, dari, simpul, 0.4);
          tali.forEach((m, i) => bentang(m, simpul, s.tangan[i], 1));
        });
        batas.push(V(dari));
        break;
      }
      case "talilompat": {
        const ruas = Array.from({ length: 28 }, () => mesh(gTabung, "besi"));
        gerak.push((s) => {
          const c = tengah(s);
          const a = ((s.tali ?? 0) * Math.PI) / 180;
          const z = s.tangan[0][2];
          const titik = (u: number): Arah => {
            const n = Math.sin(Math.PI * u);
            const r = (c[1] - 1) * n ** 0.6;
            return [c[0] - Math.sin(a) * r, c[1] - Math.cos(a) * r, z * Math.cos(Math.PI * u) * (1 + 0.35 * n)];
          };
          ruas.forEach((m, i) => bentang(m, titik(i / ruas.length), titik((i + 1) / ruas.length), 0.5));
        });
        batas.push(new Vector3(0, 150, 0), new Vector3(50, 70, 0), new Vector3(-50, 70, 0));
        break;
      }
    }
  }

  return {
    grup,
    perbarui: (s) => gerak.forEach((f) => f(s)),
    batas,
    tiangDepan: daftar.some(
      (al) => al.jenis === "batang" && al.a[0] > 145 && al.a[2] === 0 && al.b[2] === 0 && Math.abs(al.a[1] - al.b[1]) > 60,
    ),
    batasGerak: (s) => {
      const c = tengah(s);
      return lebarGerak
        ? [1, -1].flatMap((k) => [1, -1].map((n) => V([c[0], c[1] + n * tinggiGerak, k * lebarGerak])))
        : [];
    },
    pudar: (f) => {
      bahan.piring.opacity = 1 - 0.62 * f;
      bahan.piring.depthWrite = f < 0.05;
    },
    buang: () => {
      geo.forEach((x) => x.dispose());
      Object.values(bahan).forEach((b) => b.dispose());
    },
  };
}
