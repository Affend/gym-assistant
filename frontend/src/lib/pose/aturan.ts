/**
 * Koreksi form dari titik pose kamera (MediaPipe Pose Landmarker: 33 titik, koordinat 0–1).
 *
 * Isi file ini murni hitungan — tanpa import, tanpa DOM — supaya bisa dites langsung dengan Node.
 * Cara kerja singkat:
 *   1. Tiap frame, ambil sudut sendi yang relevan (mis. sudut lutut untuk squat).
 *   2. Mesin keadaan dengan histeresis (ambang "awal" dan "puncak") menghitung rep:
 *      awal → bergerak → puncak → kembali ke awal = 1 rep. Gerakan setengah tidak dihitung.
 *   3. Aturan form dicek selama rep; rep dengan kesalahan tetap dihitung tapi tidak "bersih".
 * Semua ambang adalah perkiraan untuk kamera HP/laptop biasa, bukan alat ukur medis.
 */

export type Titik = { x: number; y: number; z?: number; visibility?: number };

type Sisi = {
  bahu: number;
  siku: number;
  tangan: number;
  pinggul: number;
  lutut: number;
  kaki: number;
  tumit: number;
  jari: number;
  telinga: number;
};
type BagianSisi = keyof Sisi;

const KIRI: Sisi = { bahu: 11, siku: 13, tangan: 15, pinggul: 23, lutut: 25, kaki: 27, tumit: 29, jari: 31, telinga: 7 };
const KANAN: Sisi = { bahu: 12, siku: 14, tangan: 16, pinggul: 24, lutut: 26, kaki: 28, tumit: 30, jari: 32, telinga: 8 };

/** Garis kerangka badan yang digambar di atas video (wajah tidak digambar). */
export const KONEKSI: [number, number][] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [27, 29], [29, 31], [27, 31],
  [24, 26], [26, 28], [28, 30], [30, 32], [28, 32],
];

export type Konteks = {
  /** Titik ke-i; x sudah dikali rasio lebar/tinggi video supaya sudut tidak penyok. */
  p: (i: number) => Titik;
  /** Sisi badan yang paling jelas terlihat (untuk gerakan yang direkam dari samping). */
  s: Sisi;
  kiri: Sisi;
  kanan: Sisi;
  /**
   * Arah gerak ukuran saat ini: 1 = sedang kembali ke posisi awal (mis. mengangkat bar deadlift
   * dari bawah), -1 = sedang menuju puncak, 0 = diam/tidak jelas.
   */
  arah: -1 | 0 | 1;
};

// =========================================================================
// GEOMETRI
// =========================================================================

/** Sudut ABC di titik B, dalam derajat (0–180). */
export function sudut(a: Titik, b: Titik, c: Titik): number {
  const ab = Math.atan2(a.y - b.y, a.x - b.x);
  const cb = Math.atan2(c.y - b.y, c.x - b.x);
  let d = Math.abs(((ab - cb) * 180) / Math.PI);
  if (d > 180) d = 360 - d;
  return d;
}

/** Kemiringan garis A–B dari arah tegak: 0 = tegak lurus, 90 = mendatar. */
export function dariVertikal(a: Titik, b: Titik): number {
  return (Math.atan2(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 180) / Math.PI;
}

const lutut = (k: Konteks, s = k.s) => sudut(k.p(s.pinggul), k.p(s.lutut), k.p(s.kaki));
const pinggul = (k: Konteks, s = k.s) => sudut(k.p(s.bahu), k.p(s.pinggul), k.p(s.lutut));
const siku = (k: Konteks, s = k.s) => sudut(k.p(s.bahu), k.p(s.siku), k.p(s.tangan));
/** Sudut lengan terhadap badan (pinggul–bahu–siku): 0 = lengan di samping badan, 90 = setinggi bahu. */
const lengan = (k: Konteks, s = k.s) => sudut(k.p(s.pinggul), k.p(s.bahu), k.p(s.siku));
const garisBadan = (k: Konteks, s = k.s) => sudut(k.p(s.bahu), k.p(s.pinggul), k.p(s.kaki));
const condong = (k: Konteks, s = k.s) => dariVertikal(k.p(s.pinggul), k.p(s.bahu));
const lenganAtasMiring = (k: Konteks, s = k.s) => dariVertikal(k.p(s.bahu), k.p(s.siku));
/** 90 = badan mendatar (posisi plank/push-up), 0 = berdiri. */
const badanMendatar = (k: Konteks, s = k.s) => dariVertikal(k.p(s.bahu), k.p(s.kaki));

/** Pinggul di bawah garis bahu–kaki (melorot ke lantai)? false = pinggul terlalu tinggi. */
function pinggulMelorot(k: Konteks, s = k.s): boolean {
  const a = k.p(s.bahu);
  const b = k.p(s.kaki);
  const h = k.p(s.pinggul);
  const dx = b.x - a.x || 1e-6;
  const yGaris = a.y + ((h.x - a.x) / dx) * (b.y - a.y);
  return h.y > yGaris;
}

const panjang = (a: Titik, b: Titik) => Math.hypot(a.x - b.x, a.y - b.y);
/** Panjang badan atas (bahu–pinggul) — patokan ukuran tubuh di gambar, apa pun jarak kameranya. */
const badanAtas = (k: Konteks, s = k.s) => panjang(k.p(s.bahu), k.p(s.pinggul));

/**
 * Badan ditopang lengan (plank siku atau plank tangan), bukan rebahan di lantai:
 * lengan atas kurang lebih tegak dan bahu terangkat jelas di atas siku.
 * Saat tiduran tengkurap, bahu hampir setinggi siku/tangan dan lengan atas mendatar.
 */
function ditopangLengan(k: Konteks, s = k.s): boolean {
  const bahu = k.p(s.bahu);
  const siku = k.p(s.siku);
  return dariVertikal(bahu, siku) < 45 && siku.y - bahu.y > 0.3 * badanAtas(k, s);
}

/** Posisi atas push-up: lengan lurus menopang badan, telapak tangan jauh di bawah bahu. */
function lenganLurusMenopang(k: Konteks, s = k.s): boolean {
  const bahu = k.p(s.bahu);
  const tangan = k.p(s.tangan);
  return dariVertikal(bahu, tangan) < 40 && tangan.y - bahu.y > 0.6 * badanAtas(k, s);
}

const PESAN_LUTUT = "Luruskan lutut — tumpu di ujung kaki, bukan di lutut";

/** Jarak titik P ke ruas garis A–B. */
function jarakKeRuas(p: Titik, a: Titik, b: Titik): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1e-9)));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Arah hadap badan di tampak samping: 1 = menghadap ke kanan gambar, -1 = ke kiri (dari arah ujung kaki). */
const hadap = (k: Konteks, s = k.s) => (k.p(s.jari).x >= k.p(s.tumit).x ? 1 : -1);

/**
 * Lengkung punggung atas (telinga–bahu–pinggul). Kamera tidak bisa melihat tulang belakang langsung,
 * jadi ini perkiraan: kepala dan bahu yang "jatuh" ke depan = punggung membulat. ±170° = rata.
 */
const punggungRata = (k: Konteks, s = k.s) => sudut(k.p(s.telinga), k.p(s.bahu), k.p(s.pinggul));

/** Posisi tangan sepanjang badan, dari bahu (0) ke pinggul (1) — titik sentuh bar saat bench press. */
function titikSentuh(k: Konteks, s = k.s): number {
  const a = k.p(s.bahu);
  const b = k.p(s.pinggul);
  const t = k.p(s.tangan);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return ((t.x - a.x) * dx + (t.y - a.y) * dy) / (dx * dx + dy * dy || 1e-9);
}

// =========================================================================
// ATURAN PER GERAKAN
// =========================================================================

type Cek = {
  /**
   * "selalu" = dicek sepanjang rep/tahan; "puncak" = hanya di posisi puncak (mis. dasar squat);
   * "atas" = saat di posisi awal dan selama bergerak, tapi tidak di puncak (mis. lockout deadlift).
   */
  saat: "selalu" | "puncak" | "atas";
  salah: (k: Konteks) => boolean;
  pesan: string | ((k: Konteks) => string);
};

export type AturanGerakan = {
  tampak: "samping" | "depan";
  /** Gerakan di lantai (plank, push-up): kamera sebaiknya rendah supaya terlihat badan terangkat atau tidak. */
  diLantai?: boolean;
  jenis: "rep" | "tahan";
  /** Titik yang wajib terlihat jelas. Tampak depan: dicek di kedua sisi. */
  wajib: BagianSisi[];
  /** Satu kalimat fokus yang ditampilkan sebelum mulai. */
  fokus: string;
  /** Rep: ukuran yang dihitung (derajat) beserta ambang posisi awal dan puncak. */
  ukur?: (k: Konteks) => number;
  awal?: number;
  puncak?: number;
  /** Sudah lewat setengah jalan tapi tidak sampai puncak. */
  pesanKurang?: string;
  /** Dari puncak tidak kembali penuh ke posisi awal, lalu langsung mengulang. */
  pesanBalik?: string;
  /** Badan sudah di posisi yang benar untuk gerakan ini? (mis. mendatar untuk plank). */
  syarat?: (k: Konteks) => boolean;
  pesanPosisi?: string;
  /**
   * Badan benar-benar terangkat dari lantai (plank, push-up)? Mengembalikan pesan kalau belum.
   * Gerakan tahan: waktu baru jalan kalau lolos. Gerakan rep: dicek di posisi awal (atas),
   * jadi rep tidak terhitung kalau badan cuma rebahan.
   */
  topang?: (k: Konteks) => string | null;
  cek: Cek[];
};

const BADAN: BagianSisi[] = ["bahu", "pinggul", "lutut", "kaki"];
const LENGAN: BagianSisi[] = ["bahu", "siku", "tangan", "pinggul"];

const cekPinggulPlank: Cek = {
  saat: "selalu",
  salah: (k) => garisBadan(k) < 158,
  pesan: (k) =>
    pinggulMelorot(k)
      ? "Pinggul turun — kencangkan perut dan bokong"
      : "Pinggul terlalu tinggi — luruskan badan dari kepala ke tumit",
};

const SQUAT: AturanGerakan = {
  tampak: "samping",
  jenis: "rep",
  wajib: [...BADAN, "tumit", "jari"],
  fokus: "Kedalaman squat, dada tegak, dan tumit menempel lantai.",
  ukur: lutut,
  awal: 160,
  puncak: 100,
  pesanKurang: "Turun lebih dalam — paha sampai sejajar lantai",
  cek: [
    { saat: "puncak", salah: (k) => condong(k) > 50, pesan: "Dada lebih tegak, jangan terlalu membungkuk" },
    {
      saat: "selalu",
      // Tumit lebih tinggi dari ujung kaki, dibanding panjang tulang kering.
      salah: (k) => k.p(k.s.jari).y - k.p(k.s.tumit).y > 0.25 * panjang(k.p(k.s.lutut), k.p(k.s.kaki)),
      pesan: "Tumit tetap menempel lantai",
    },
  ],
};

export const ATURAN: Record<string, AturanGerakan> = {
  Squat: SQUAT,
  "Goblet Squat": {
    ...SQUAT,
    fokus: "Kedalaman squat dan badan tetap tegak dengan beban di depan dada.",
    cek: [{ ...SQUAT.cek[0], salah: (k) => condong(k) > 42 }, SQUAT.cek[1]],
  },
  Lunges: {
    tampak: "samping",
    jenis: "rep",
    wajib: BADAN,
    fokus: "Turun cukup dalam dan badan tetap tegak.",
    ukur: (k) => Math.min(lutut(k, k.kiri), lutut(k, k.kanan)),
    awal: 155,
    puncak: 105,
    pesanKurang: "Turun lebih dalam — lutut belakang mendekati lantai",
    cek: [{ saat: "selalu", salah: (k) => condong(k) > 25, pesan: "Badan tetap tegak, jangan condong ke depan" }],
  },
  "Push Up": {
    tampak: "samping",
    diLantai: true,
    jenis: "rep",
    wajib: [...BADAN, "siku", "tangan"],
    fokus: "Turun sampai siku sekitar 90° dengan badan lurus seperti papan.",
    ukur: siku,
    awal: 150,
    puncak: 95,
    pesanKurang: "Turunkan dada lebih rendah — siku sampai sekitar 90°",
    pesanBalik: "Luruskan lengan penuh di atas sebelum turun lagi",
    syarat: (k) => badanMendatar(k) > 50,
    pesanPosisi: "Ambil posisi push-up menyamping ke kamera",
    topang: (k) =>
      !lenganLurusMenopang(k)
        ? "Angkat badan — telapak tangan di bawah bahu, lengan lurus"
        : lutut(k) < 150
          ? PESAN_LUTUT
          : null,
    cek: [cekPinggulPlank],
  },
  "Bench Press": {
    tampak: "samping",
    diLantai: true,
    jenis: "rep",
    wajib: ["bahu", "siku", "tangan", "pinggul", "lutut", "kaki"],
    fokus:
      "Tulang belikat ditarik & ditekan ke bench, punggung bawah melengkung secukupnya (arch) supaya dada naik, " +
      "bokong tetap menempel bench, bar turun ke dada bawah. Kamera tidak bisa melihat lengkung punggung — " +
      "yang dicek: kedalaman, titik sentuh bar, bokong, dan posisi kaki.",
    ukur: siku,
    awal: 150,
    puncak: 100,
    pesanKurang: "Turunkan bar sampai menyentuh dada bawah",
    pesanBalik: "Dorong sampai lengan lurus di atas sebelum turun lagi",
    syarat: (k) => dariVertikal(k.p(k.s.bahu), k.p(k.s.pinggul)) > 60,
    pesanPosisi: "Berbaring di bench menyamping ke kamera",
    cek: [
      {
        saat: "puncak",
        salah: (k) => titikSentuh(k) < 0.12,
        pesan: "Bar terlalu ke leher — turunkan ke dada bawah, sekitar garis puting",
      },
      {
        saat: "puncak",
        salah: (k) => titikSentuh(k) > 0.6,
        pesan: "Bar terlalu ke perut — arahkan ke garis puting",
      },
      {
        // Arch yang benar dari punggung bawah & dada; mengangkat bokong itu curang dan membebani punggung bawah.
        saat: "selalu",
        salah: (k) => k.p(k.s.bahu).y - k.p(k.s.pinggul).y > 0.2 * badanAtas(k),
        pesan: "Bokong tetap menempel bench — lengkungkan punggung bawah, jangan angkat pinggul",
      },
      {
        // Kaki selonjor ke depan = tidak ada dorongan kaki dan arch sulit dijaga.
        saat: "selalu",
        salah: (k) => lutut(k) > 150,
        pesan: "Tarik kaki ke belakang, telapak menapak lantai — bantu arch dan dorongan kaki",
      },
    ],
  },
  Plank: {
    tampak: "samping",
    diLantai: true,
    jenis: "tahan",
    wajib: [...BADAN, "siku"],
    fokus: "Badan terangkat dari lantai, ditopang siku tepat di bawah bahu, lurus sampai tumit.",
    syarat: (k) => badanMendatar(k) > 55,
    pesanPosisi: "Ambil posisi plank menyamping ke kamera",
    topang: (k) =>
      !ditopangLengan(k)
        ? "Angkat badan dari lantai — tumpu dengan siku tepat di bawah bahu"
        : lutut(k) < 150
          ? PESAN_LUTUT
          : null,
    cek: [cekPinggulPlank],
  },
  "Side Plank": {
    tampak: "depan",
    diLantai: true,
    jenis: "tahan",
    wajib: BADAN,
    fokus: "Pinggul terangkat, badan lurus dari kepala ke kaki.",
    syarat: (k) => badanMendatar(k) > 25,
    pesanPosisi: "Ambil posisi side plank menghadap kamera",
    cek: [{ saat: "selalu", salah: (k) => garisBadan(k) < 155, pesan: "Angkat pinggul — badan lurus dari kepala ke kaki" }],
  },
  Deadlift: {
    tampak: "samping",
    jenis: "rep",
    wajib: BADAN,
    fokus:
      "Punggung bawah netral (rata, tidak membulat dan tidak melenting) dari lantai sampai berdiri, bar menempel kaki, " +
      "dada dan pinggul naik bersamaan, berdiri tegak penuh di atas.",
    ukur: pinggul,
    awal: 165,
    puncak: 115,
    pesanKurang: "Turunkan beban sampai dekat lantai di tiap rep",
    pesanBalik: "Berdiri tegak penuh di atas — kunci pinggul",
    cek: [
      {
        // Bagian paling rawan: punggung membulat saat beban paling berat (dekat lantai).
        saat: "selalu",
        salah: (k) => pinggul(k) < 150 && punggungRata(k) < 145,
        pesan: "Punggung membulat — busungkan dada, kencangkan perut, punggung rata",
      },
      {
        // Lutut sudah lurus tapi badan masih membungkuk saat mengangkat = punggung bawah jadi tuas.
        saat: "selalu",
        salah: (k) => k.arah === 1 && lutut(k) > 160 && pinggul(k) < 120,
        pesan: "Pinggul naik duluan — dada dan pinggul naik bersamaan",
      },
      {
        // Bar jauh dari kaki memperpanjang tuas di punggung bawah.
        saat: "selalu",
        salah: (k) =>
          Math.min(
            jarakKeRuas(k.p(k.s.tangan), k.p(k.s.pinggul), k.p(k.s.lutut)),
            jarakKeRuas(k.p(k.s.tangan), k.p(k.s.lutut), k.p(k.s.kaki)),
          ) >
          0.3 * badanAtas(k),
        pesan: "Bar menjauh — tarik bar menempel tulang kering dan paha",
      },
      { saat: "puncak", salah: (k) => lutut(k) < 70, pesan: "Terlalu jongkok — dorong pinggul ke belakang, ini bukan squat" },
      {
        // Di atas: bahu jauh di belakang pinggul = melenting, punggung bawah tertekan.
        saat: "atas",
        salah: (k) => lutut(k) > 155 && (k.p(k.s.pinggul).x - k.p(k.s.bahu).x) * hadap(k) > 0.15 * badanAtas(k),
        pesan: "Jangan melenting ke belakang di atas — cukup berdiri tegak, kencangkan bokong",
      },
    ],
  },
  "Romanian Deadlift": {
    tampak: "samping",
    jenis: "rep",
    wajib: BADAN,
    fokus: "Dorong pinggul ke belakang dengan lutut sedikit ditekuk.",
    ukur: pinggul,
    awal: 165,
    puncak: 125,
    pesanKurang: "Turunkan beban lebih jauh sambil dorong pinggul ke belakang",
    cek: [{ saat: "selalu", salah: (k) => lutut(k) < 135, pesan: "Lutut cukup sedikit ditekuk — gerakannya dari pinggul" }],
  },
  "Hip Thrust": {
    tampak: "samping",
    jenis: "rep",
    wajib: BADAN,
    fokus: "Dorong pinggul sampai badan lurus dari bahu ke lutut.",
    ukur: pinggul,
    awal: 130,
    puncak: 165,
    pesanKurang: "Dorong pinggul lebih tinggi sampai badan lurus dari bahu ke lutut",
    cek: [
      {
        saat: "puncak",
        salah: (k) => lutut(k) > 120 || lutut(k) < 60,
        pesan: "Atur jarak kaki — saat di atas, lutut sekitar 90°",
      },
    ],
  },
  "Barbell Curl": {
    tampak: "samping",
    jenis: "rep",
    wajib: LENGAN,
    fokus: "Siku diam di samping badan, tanpa mengayun.",
    ukur: siku,
    awal: 145,
    puncak: 65,
    pesanKurang: "Angkat lebih penuh — tekuk siku sampai beban dekat bahu",
    pesanBalik: "Turunkan sampai lengan hampir lurus",
    cek: [
      { saat: "selalu", salah: (k) => lenganAtasMiring(k) > 35, pesan: "Siku tetap menempel di samping badan" },
      { saat: "selalu", salah: (k) => condong(k) > 15, pesan: "Jangan ayun badan — pakai beban yang lebih ringan" },
    ],
  },
  "Overhead Press": {
    tampak: "samping",
    jenis: "rep",
    wajib: LENGAN,
    fokus: "Dorong lurus ke atas tanpa condong ke belakang.",
    ukur: siku,
    awal: 95,
    puncak: 155,
    pesanKurang: "Dorong sampai lengan lurus di atas kepala",
    pesanBalik: "Turunkan beban sampai setinggi bahu",
    syarat: (k) => k.p(k.s.tangan).y < k.p(k.s.bahu).y + 0.05,
    pesanPosisi: "Angkat beban ke depan bahu dulu",
    cek: [{ saat: "selalu", salah: (k) => condong(k) > 18, pesan: "Jangan condong ke belakang — kencangkan perut dan bokong" }],
  },
  "Lateral Raise": {
    tampak: "depan",
    jenis: "rep",
    wajib: ["bahu", "siku", "pinggul"],
    fokus: "Angkat kedua lengan ke samping sampai setinggi bahu, sama tinggi.",
    ukur: (k) => (lengan(k, k.kiri) + lengan(k, k.kanan)) / 2,
    awal: 25,
    puncak: 75,
    pesanKurang: "Angkat sampai lengan setinggi bahu",
    cek: [
      { saat: "puncak", salah: (k) => (lengan(k, k.kiri) + lengan(k, k.kanan)) / 2 > 108, pesan: "Cukup sampai setinggi bahu" },
      { saat: "selalu", salah: (k) => Math.abs(lengan(k, k.kiri) - lengan(k, k.kanan)) > 25, pesan: "Angkat kedua lengan sama tinggi" },
    ],
  },
  "Front Raise": {
    tampak: "samping",
    jenis: "rep",
    wajib: ["bahu", "siku", "pinggul"],
    fokus: "Angkat ke depan sampai setinggi bahu tanpa mengayun badan.",
    ukur: lengan,
    awal: 25,
    puncak: 75,
    pesanKurang: "Angkat sampai lengan setinggi bahu",
    cek: [
      { saat: "puncak", salah: (k) => lengan(k) > 110, pesan: "Cukup sampai setinggi bahu" },
      { saat: "selalu", salah: (k) => condong(k) > 15, pesan: "Jangan ayun badan" },
    ],
  },
  "Overhead Tricep Extension": {
    tampak: "samping",
    jenis: "rep",
    wajib: LENGAN,
    fokus: "Lengan atas tegak, hanya siku yang bergerak.",
    // Mulai dari lengan lurus di atas kepala → turunkan ke belakang kepala → luruskan lagi = 1 rep.
    ukur: siku,
    awal: 150,
    puncak: 75,
    pesanKurang: "Turunkan beban lebih dalam ke belakang kepala",
    pesanBalik: "Luruskan siku penuh di atas kepala",
    syarat: (k) => k.p(k.s.siku).y < k.p(k.s.bahu).y,
    pesanPosisi: "Angkat beban ke atas kepala, siku mengarah ke atas",
    cek: [{ saat: "selalu", salah: (k) => lenganAtasMiring(k) > 35, pesan: "Lengan atas tetap tegak, siku mengarah ke atas" }],
  },
};
ATURAN["Hammer Curl"] = { ...ATURAN["Barbell Curl"], fokus: "Genggaman netral, siku diam di samping badan." };
ATURAN["Dumbbell Shoulder Press"] = ATURAN["Overhead Press"];
ATURAN["Dumbbell Bench Press"] = {
  ...ATURAN["Bench Press"],
  // Dumbbell turun di samping dada, jadi titik sentuh tidak dicek.
  cek: ATURAN["Bench Press"].cek.slice(2),
};

export const didukungKamera = (nama: string) => nama in ATURAN;

// =========================================================================
// PENGHITUNG REP / WAKTU TAHAN
// =========================================================================

export type Fase = "menunggu" | "awal" | "gerak" | "puncak";

export type Masukan = {
  teks: string;
  jenis: "baik" | "salah" | "info";
  /** Kalimat untuk dibacakan (kosong = tidak dibacakan). */
  ucap?: string;
  /** Naik setiap ada masukan baru — dipakai UI untuk animasi & suara. */
  id: number;
};

export type Keadaan = {
  terlihat: boolean;
  diPosisi: boolean;
  sisi: "kiri" | "kanan";
  fase: Fase;
  /** Ukuran yang sedang dihitung (derajat, sudah dihaluskan). */
  nilai: number | null;
  rep: number;
  /** Rep tanpa kesalahan form. */
  repBersih: number;
  /** Gerakan tahan: total detik dengan form benar. */
  detik: number;
  /** Gerakan tahan: lama tahan tanpa putus saat ini, dan yang terlama (untuk tes "plank terlama"). */
  detikBeruntun: number;
  detikTerlama: number;
  masukan: Masukan | null;
  /** Kesalahan → berapa kali terjadi, untuk ringkasan. */
  kesalahan: Record<string, number>;
};

export const PESAN_TIDAK_TERLIHAT = "Mundur sedikit — seluruh badan harus terlihat kamera";
const MIN_TERLIHAT = 0.5;
/** Pelanggaran baru dianggap kalau terjadi beberapa frame berturut-turut (bukan getaran sesaat). */
const FRAME_BERUNTUN = 4;
/** Gerakan tahan dianggap putus kalau posisi/form salah lebih lama dari ini (detik). */
const JEDA_PUTUS = 2;

function pilihSisi(pose: Titik[], wajib: BagianSisi[]): Sisi {
  const skor = (s: Sisi) => wajib.reduce((t, b) => t + (pose[s[b]].visibility ?? 1), 0);
  return skor(KIRI) >= skor(KANAN) ? KIRI : KANAN;
}

function terlihatJelas(pose: Titik[], sisi: Sisi[], wajib: BagianSisi[]): boolean {
  return sisi.every((s) =>
    wajib.every((b) => {
      const t = pose[s[b]];
      return (t.visibility ?? 1) >= MIN_TERLIHAT && t.x > -0.05 && t.x < 1.05 && t.y > -0.05 && t.y < 1.05;
    }),
  );
}

export function buatPenghitung(aturan: AturanGerakan) {
  const k: Keadaan = {
    terlihat: false,
    diPosisi: false,
    sisi: "kiri",
    fase: "menunggu",
    nilai: null,
    rep: 0,
    repBersih: 0,
    detik: 0,
    detikBeruntun: 0,
    detikTerlama: 0,
    masukan: null,
    kesalahan: {},
  };
  let halus: number | null = null;
  let tren = 0;
  let ekstrem = 0; // titik terjauh ke arah puncak selama rep ini
  let balik = 0; // titik terjauh ke arah awal setelah melewati puncak
  let sudahBalik = false;
  let pernahPuncak = false;
  let salahRep = new Set<string>();
  let idPesan = 0;
  let waktuSebelum: number | null = null;
  let milestone = 0;
  let stabil = 0; // frame beruntun di posisi tahan yang benar
  let jeda = 0; // detik beruntun tanpa posisi tahan yang benar
  const terakhir = new Map<string, number>();
  const beruntun = aturan.cek.map(() => 0);

  function pesan(teks: string, jenis: Masukan["jenis"], kini: number, jeda = 2500, ucap: string | undefined = teks) {
    const t = terakhir.get(teks);
    if (t !== undefined && kini - t < jeda) return;
    terakhir.set(teks, kini);
    k.masukan = { teks, jenis, ucap, id: ++idPesan };
  }

  const catat = (teks: string) => {
    k.kesalahan[teks] = (k.kesalahan[teks] ?? 0) + 1;
  };

  const salin = (): Keadaan => ({ ...k, kesalahan: { ...k.kesalahan } });

  /** Kesalahan form yang sedang terjadi (sudah lewat penyaring frame beruntun). */
  function cekForm(ctx: Konteks, tahap: "gerak" | "puncak" | "atas"): string[] {
    const hasil: string[] = [];
    aturan.cek.forEach((c, i) => {
      const aktif =
        c.saat === "selalu" ? tahap !== "atas" : c.saat === "puncak" ? tahap === "puncak" : tahap !== "puncak";
      beruntun[i] = aktif && c.salah(ctx) ? beruntun[i] + 1 : 0;
      if (beruntun[i] >= FRAME_BERUNTUN) hasil.push(typeof c.pesan === "string" ? c.pesan : c.pesan(ctx));
    });
    return hasil;
  }

  function selesaiRep(kini: number) {
    pernahPuncak = false;
    sudahBalik = false;
    k.rep += 1;
    if (salahRep.size === 0) {
      k.repBersih += 1;
      pesan(`Rep ${k.rep} — form bagus`, "baik", kini, 0, String(k.rep));
    } else {
      const [utama] = salahRep;
      for (const t of salahRep) catat(t);
      pesan(`Rep ${k.rep} — ${utama}`, "salah", kini, 0, `${k.rep}. ${utama}`);
    }
    salahRep = new Set();
  }

  function proses(pose: Titik[] | null | undefined, rasio: number, kini: number): Keadaan {
    const dt = waktuSebelum === null ? 0 : Math.min(0.25, Math.max(0, (kini - waktuSebelum) / 1000));
    waktuSebelum = kini;
    /** Frame ini tidak menambah waktu tahan; lewat JEDA_PUTUS detik, tahanan dianggap putus. */
    const tidakDitahan = () => {
      if (aturan.jenis !== "tahan") return;
      jeda += dt;
      if (jeda > JEDA_PUTUS) k.detikBeruntun = 0;
    };

    if (!pose || pose.length < 33) {
      tidakDitahan();
      k.terlihat = false;
      pesan(PESAN_TIDAK_TERLIHAT, "info", kini, 5000);
      return salin();
    }
    const sisi = pilihSisi(pose, aturan.wajib);
    const dicek = aturan.tampak === "depan" ? [KIRI, KANAN] : [sisi];
    k.sisi = sisi === KIRI ? "kiri" : "kanan";
    k.terlihat = terlihatJelas(pose, dicek, aturan.wajib);
    if (!k.terlihat) {
      tidakDitahan();
      pesan(PESAN_TIDAK_TERLIHAT, "info", kini, 5000);
      return salin();
    }

    const ctx: Konteks = {
      p: (i) => ({ x: pose[i].x * rasio, y: pose[i].y, visibility: pose[i].visibility }),
      s: sisi,
      kiri: KIRI,
      kanan: KANAN,
      arah: 0,
    };
    k.diPosisi = aturan.syarat ? aturan.syarat(ctx) : true;
    if (!k.diPosisi) {
      tidakDitahan();
      beruntun.fill(0);
      stabil = 0;
      if (aturan.pesanPosisi) pesan(aturan.pesanPosisi, "info", kini, 5000);
      return salin();
    }

    // ---------- gerakan tahan (plank) ----------
    if (aturan.jenis === "tahan") {
      const masalah = aturan.topang?.(ctx) ?? null;
      const salah = masalah ? [masalah] : cekForm(ctx, "gerak");
      if (masalah) beruntun.fill(0);
      stabil = salah.length ? 0 : stabil + 1;
      if (salah.length || stabil < FRAME_BERUNTUN) tidakDitahan();
      if (salah.length) {
        if (terakhir.get(salah[0]) === undefined || kini - terakhir.get(salah[0])! >= 2500) catat(salah[0]);
        pesan(salah[0], "salah", kini);
      } else if (stabil >= FRAME_BERUNTUN) {
        // Waktu baru jalan setelah posisi benar beberapa frame berturut-turut (bukan kebetulan 1 frame).
        jeda = 0;
        k.detik += dt;
        k.detikBeruntun += dt;
        k.detikTerlama = Math.max(k.detikTerlama, k.detikBeruntun);
        const puluhan = Math.floor(k.detik / 10);
        if (puluhan > milestone) {
          milestone = puluhan;
          pesan(`${puluhan * 10} detik — pertahankan!`, "baik", kini, 0, `${puluhan * 10} detik`);
        }
      }
      return salin();
    }

    // ---------- gerakan rep ----------
    const awal = aturan.awal!;
    const puncak = aturan.puncak!;
    const mentah = aturan.ukur!(ctx);
    const sebelum = halus;
    halus = halus === null ? mentah : halus + 0.5 * (mentah - halus);
    const v = halus;
    k.nilai = Math.round(v);

    const naik = puncak > awal;
    // Tren halus (derajat/frame) → arah gerak untuk aturan yang butuh tahu sedang naik atau turun.
    tren = sebelum === null ? 0 : tren + 0.3 * (v - sebelum - tren);
    const menujuAwal = naik ? tren < 0 : tren > 0;
    ctx.arah = Math.abs(tren) < 0.4 ? 0 : menujuAwal ? 1 : -1;
    const sudutAwal = naik ? v <= awal : v >= awal;
    // Posisi awal baru sah kalau badan ditopang dengan benar (push-up: bukan rebahan dengan lengan lurus).
    const masalahTopang = sudutAwal && aturan.topang ? aturan.topang(ctx) : null;
    if (masalahTopang) pesan(masalahTopang, "info", kini, 4000);
    const diAwal = sudutAwal && !masalahTopang;
    const diPuncak = naik ? v >= puncak : v <= puncak;
    /** a lebih jauh ke arah puncak daripada b? */
    const lebihJauh = (a: number, b: number) => (naik ? a > b : a < b);

    switch (k.fase) {
      case "menunggu":
        if (diPuncak) pernahPuncak = true;
        if (diAwal) {
          k.fase = "awal";
          // Gerakan yang mulai dari posisi puncak (deadlift dari lantai): angkatan pertama ikut dihitung.
          if (pernahPuncak) selesaiRep(kini);
          else pesan("Siap — mulai gerakan", "info", kini, 5000, undefined);
        }
        break;
      case "awal":
        if (!diAwal) {
          k.fase = "gerak";
          ekstrem = v;
          salahRep = new Set();
        }
        break;
      case "gerak":
        if (lebihJauh(v, ekstrem)) ekstrem = v;
        if (diPuncak) {
          k.fase = "puncak";
          pernahPuncak = true;
          balik = v;
        } else if (diAwal) {
          k.fase = "awal";
          // Gerakan setengah (tidak sampai puncak): kesalahan form yang sempat muncul tetap dicatat.
          for (const t of salahRep) catat(t);
          salahRep = new Set();
          if (aturan.pesanKurang && lebihJauh(ekstrem, (awal + puncak) / 2)) {
            catat(aturan.pesanKurang);
            pesan(aturan.pesanKurang, "salah", kini, 0);
          }
        }
        break;
      case "puncak":
        if (diAwal) {
          k.fase = "awal";
          selesaiRep(kini);
        } else if (!diPuncak) {
          if (lebihJauh(balik, v)) balik = v;
          // Belum kembali penuh ke awal tapi sudah berbalik ke arah puncak lagi.
          if (aturan.pesanBalik && !sudahBalik && Math.abs(v - balik) > 15 && lebihJauh(v, balik)) {
            sudahBalik = true;
            salahRep.add(aturan.pesanBalik);
            pesan(aturan.pesanBalik, "salah", kini, 0);
          }
        } else {
          balik = v;
        }
        break;
    }

    if (k.fase === "gerak" || k.fase === "puncak") {
      for (const salah of cekForm(ctx, k.fase)) {
        salahRep.add(salah);
        pesan(salah, "salah", kini);
      }
    } else if (k.fase === "awal") {
      // Kesalahan di posisi atas (mis. melenting saat lockout) dicatat langsung — rep-nya sudah dihitung.
      for (const salah of cekForm(ctx, "atas")) {
        if (terakhir.get(salah) === undefined || kini - terakhir.get(salah)! >= 2500) catat(salah);
        pesan(salah, "salah", kini);
      }
    } else {
      beruntun.fill(0);
    }
    return salin();
  }

  return { proses, keadaan: salin };
}

/** Kesalahan yang paling sering terjadi (untuk ringkasan setelah selesai). */
export function kesalahanTerbanyak(k: Keadaan): string | null {
  const urut = Object.entries(k.kesalahan).sort((a, b) => b[1] - a[1]);
  return urut[0]?.[0] ?? null;
}
