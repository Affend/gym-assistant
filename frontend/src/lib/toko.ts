/**
 * Data CONTOH toko suplemen & partner gym. Semua merek, gym, harga, dan promo di sini fiktif —
 * ganti isinya setelah ada kerja sama resmi dengan sponsor. Belum ada pembayaran sungguhan.
 */

export type KategoriProduk = "protein" | "kreatin" | "energi" | "vitamin" | "aksesori";
export type BentukKemasan = "toples" | "pouch" | "botol" | "shaker";

export type Produk = {
  id: string;
  nama: string;
  merek: string;
  kategori: KategoriProduk;
  harga: number;
  hargaCoret?: number;
  ukuran: string;
  rasa?: string;
  ringkas: string;
  detail: string[];
  bentuk: BentukKemasan;
  /** Warna label kemasan di ilustrasi. */
  warna: string;
};

export const KATEGORI: Record<KategoriProduk, string> = {
  protein: "Protein",
  kreatin: "Kreatin",
  energi: "Energi",
  vitamin: "Vitamin",
  aksesori: "Aksesori",
};

export const PRODUK: Produk[] = [
  {
    id: "whey",
    nama: "Whey Protein",
    merek: "Contoh Nutrisi A",
    kategori: "protein",
    harga: 389_000,
    hargaCoret: 449_000,
    ukuran: "900 g · 30 saji",
    rasa: "Cokelat",
    ringkas: "Whey konsentrat untuk membantu memenuhi target protein harian.",
    detail: ["24 g protein per saji", "Campur dengan 250 ml air atau susu", "Mengandung susu"],
    bentuk: "toples",
    warna: "#2f74ff",
  },
  {
    id: "whey-isolate",
    nama: "Whey Isolate",
    merek: "Contoh Nutrisi A",
    kategori: "protein",
    harga: 579_000,
    ukuran: "900 g · 30 saji",
    rasa: "Vanila",
    ringkas: "Lebih rendah laktosa dan lemak, pas untuk program cutting.",
    detail: ["27 g protein per saji", "Laktosa rendah", "Mengandung susu"],
    bentuk: "toples",
    warna: "#0d9488",
  },
  {
    id: "mass-gainer",
    nama: "Mass Gainer",
    merek: "Contoh Suplemen B",
    kategori: "protein",
    harga: 329_000,
    ukuran: "2 kg · 20 saji",
    rasa: "Pisang",
    ringkas: "Kalori dan protein tinggi untuk yang susah naik berat badan.",
    detail: ["380 kkal dan 20 g protein per saji", "Cocok untuk program bulking", "Mengandung susu dan gluten"],
    bentuk: "pouch",
    warna: "#d97706",
  },
  {
    id: "protein-nabati",
    nama: "Protein Nabati",
    merek: "Contoh Suplemen C",
    kategori: "protein",
    harga: 299_000,
    ukuran: "600 g · 20 saji",
    rasa: "Matcha",
    ringkas: "Protein kacang polong dan beras, tanpa susu.",
    detail: ["21 g protein per saji", "Tanpa bahan hewani"],
    bentuk: "pouch",
    warna: "#16a34a",
  },
  {
    id: "kreatin",
    nama: "Creatine Monohydrate",
    merek: "Contoh Suplemen B",
    kategori: "kreatin",
    harga: 189_000,
    hargaCoret: 219_000,
    ukuran: "300 g · 60 saji",
    rasa: "Tanpa rasa",
    ringkas: "Kreatin monohidrat untuk mendukung tenaga di set berat.",
    detail: ["5 g kreatin per saji", "Diminum tiap hari, jamnya bebas", "Perbanyak minum air putih"],
    bentuk: "toples",
    warna: "#dc2626",
  },
  {
    id: "pre-workout",
    nama: "Pre-Workout",
    merek: "Contoh Nutrisi A",
    kategori: "energi",
    harga: 259_000,
    ukuran: "240 g · 30 saji",
    rasa: "Jeruk",
    ringkas: "Kafein dan beta-alanin sebelum latihan.",
    detail: ["200 mg kafein per saji", "Jangan diminum malam hari", "Hindari kalau sensitif kafein"],
    bentuk: "toples",
    warna: "#ea580c",
  },
  {
    id: "multivitamin",
    nama: "Multivitamin Harian",
    merek: "Contoh Suplemen C",
    kategori: "vitamin",
    harga: 99_000,
    ukuran: "60 tablet",
    ringkas: "Vitamin dan mineral pelengkap makan harian.",
    detail: ["1 tablet per hari setelah makan", "Pelengkap, bukan pengganti makanan"],
    bentuk: "botol",
    warna: "#0891b2",
  },
  {
    id: "omega-3",
    nama: "Omega-3 Minyak Ikan",
    merek: "Contoh Suplemen C",
    kategori: "vitamin",
    harga: 129_000,
    ukuran: "90 softgel",
    ringkas: "Tambahan EPA dan DHA kalau jarang makan ikan.",
    detail: ["2 softgel per hari setelah makan", "Mengandung ikan"],
    bentuk: "botol",
    warna: "#ca8a04",
  },
  {
    id: "shaker",
    nama: "Shaker Gym Assistant",
    merek: "Gym Assistant",
    kategori: "aksesori",
    harga: 59_000,
    ukuran: "700 ml",
    ringkas: "Botol kocok dengan bola pengaduk dan tutup rapat.",
    detail: ["Ada takaran ml", "Aman dicuci dengan sabun"],
    bentuk: "shaker",
    warna: "#2f74ff",
  },
];

export type PartnerGym = { nama: string; kota: string; promo: string };

export const PARTNER_GYM: PartnerGym[] = [
  { nama: "Contoh Gym Satu", kota: "Jakarta", promo: "Gratis 1x latihan percobaan" },
  { nama: "Contoh Gym Dua", kota: "Bandung", promo: "Diskon 15% paket 3 bulan" },
  { nama: "Contoh Gym Tiga", kota: "Surabaya", promo: "Gratis konsultasi pelatih" },
];

const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
export const fmtRupiah = (n: number) => rupiah.format(n);

/** Isi keranjang: id produk → jumlah. */
export type Keranjang = Record<string, number>;
const KUNCI = "toko:keranjang";
export const MAKS_JUMLAH = 10;

export function bacaKeranjang(): Keranjang {
  if (typeof window === "undefined") return {};
  try {
    const data = (JSON.parse(localStorage.getItem(KUNCI) ?? "{}") ?? {}) as Record<string, unknown>;
    const hasil: Keranjang = {};
    for (const { id } of PRODUK) {
      const n = data[id];
      if (typeof n === "number" && Number.isInteger(n) && n > 0 && n <= MAKS_JUMLAH) hasil[id] = n;
    }
    return hasil;
  } catch {
    return {};
  }
}

export function simpanKeranjang(k: Keranjang): void {
  try {
    localStorage.setItem(KUNCI, JSON.stringify(k));
  } catch {
    // Penyimpanan penuh / mode privat: keranjang tetap jalan selama halaman terbuka.
  }
}
