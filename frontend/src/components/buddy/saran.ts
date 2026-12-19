import type { HalamanBuddy } from "@/lib/chat";

export function halamanDari(path: string): HalamanBuddy | null {
  if (path === "/") return "status";
  if (path.startsWith("/quest")) return "quest";
  if (path.startsWith("/latihan")) return "latihan";
  if (path.startsWith("/jadwal")) return "jadwal";
  if (path.startsWith("/gerakan")) return "gerakan";
  if (path.startsWith("/profil")) return "profil";
  if (path.startsWith("/awakening")) return "awakening";
  return null;
}

type Konteks = {
  /** Kalimat pembuka di layar chat kosong. */
  sapa: string;
  /** Pertanyaan siap klik. */
  saran: string[];
  /** Gelembung kecil yang muncul sekali di samping tombol Buddy. */
  colek: string;
};

export const KONTEKS: Record<HalamanBuddy, Konteks> = {
  status: {
    sapa: "Mau aku bacain progresmu atau cari cara biar cepet naik level?",
    saran: ["Gimana cara cepat naik level?", "Stat mana yang perlu aku kejar?", "Kasih aku motivasi hari ini dong"],
    colek: "Penasaran biar cepet naik level? Tanya aku 😎",
  },
  quest: {
    sapa: "Quest hari ini kelihatan seru. Butuh strategi buat nyelesaiinnya?",
    saran: ["Tips nyelesaiin daily quest hari ini", "Ujian Rank itu apa?", "Kenapa bisa dapat quest penalti?"],
    colek: "Quest-nya berat? Aku bantu susun strategi 💡",
  },
  latihan: {
    sapa: "Lagi latihan? Tanya aku soal form, istirahat, atau kapan naikin beban.",
    saran: ["Istirahat antar set berapa lama?", "Kapan aku harus naikin beban?", "Pemanasan yang bagus sebelum latihan?"],
    colek: "Lagi latihan? Tanya aku soal form & istirahat 💪",
  },
  jadwal: {
    sapa: "Ini jadwal mingguanmu. Mau aku jelasin kenapa disusun begini?",
    saran: ["Jelasin jadwal latihan mingguanku", "Ngapain aja pas rest day?", "Boleh tukar hari latihan nggak?"],
    colek: "Bingung sama jadwalnya? Aku jelasin 📅",
  },
  gerakan: {
    sapa: "Lagi lihat-lihat gerakan? Tanya aku bedanya, otot yang kena, atau mana yang cocok buat kamu.",
    saran: [
      "Gerakan apa yang paling kena dada?",
      "Bedanya Sumo Deadlift sama Deadlift conventional?",
      "Variasi apa buat ganti Squat kalau lutut nggak enak?",
    ],
    colek: "Bingung pilih gerakan? Tanya aku 🏋️",
  },
  profil: {
    sapa: "Ini profil & fokus latihanmu. Mau aku cek programmu masih cocok atau perlu ganti?",
    saran: [
      "Program aku sekarang cocok nggak sama tinggi & beratku?",
      "Sudah ada perkembangan belum sejak mulai program?",
      "Kapan waktu yang pas buat ganti dari cutting ke bulking?",
    ],
    colek: "Mau ganti fokus? Cek progresnya dulu bareng aku 📈",
  },
  awakening: {
    sapa: "Selamat datang! Aku bantu pilih program dan siapin tes awalmu.",
    saran: ["Program mana yang cocok buat aku?", "Bedanya bulking dan cutting apa?", "Tips tes push-up biar maksimal"],
    colek: "Baru mulai? Aku bantu pilih program 🙌",
  },
};

/** Pertanyaan iseng supaya ngobrol tidak membosankan — diacak tiap kali layar kosong dibuka. */
export const SARAN_SERU = [
  "Fakta gym random dong 🎲",
  "Kasih tantangan kecil buat hari ini 🔥",
  "Makanan tinggi protein yang murah apa aja?",
  "Mitos gym yang paling sering dipercaya?",
];

export const TEKS_MIKIR = [
  "Buddy lagi mikir...",
  "Ngecek catatan latihanmu...",
  "Sambil pemanasan dulu...",
  "Ngitung repetisi...",
];
