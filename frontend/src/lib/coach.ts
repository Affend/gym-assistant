/**
 * AI Coach suara (paket Pro): kalimat penyemangat & aba-aba yang menumpang pada hitungan kamera.
 *
 * Koreksi form tetap datang dari aturan pose (lib/pose/aturan.ts); coach menambahkan semangat,
 * pujian saat form membaik, aba-aba menjelang target, dan rangkuman suara di akhir set.
 */
import type { Keadaan } from "@/lib/pose/aturan";

const SEMANGAT = [
  "Mantap, pertahankan!",
  "Bagus, ritmenya pas.",
  "Kuat! Terus begitu.",
  "Gerakanmu rapi, lanjut!",
  "Napas teratur, kamu bisa.",
  "Keren, kontrol gerakannya bagus.",
];
const MEMBAIK = ["Nah, itu dia! Sudah benar.", "Sip, sekarang formnya pas.", "Perbaikan yang bagus!"];
const TAHAN = ["Tahan, kamu kuat!", "Napas pelan, perut tetap kencang.", "Sedikit lagi, jangan turun!", "Fokus, badan tetap lurus."];

export const TARGET_REP = 10;

function acak<T>(daftar: T[]): T {
  return daftar[Math.floor(Math.random() * daftar.length)];
}

export type Coach = {
  /** Dipanggil tiap frame; mengembalikan kalimat untuk diucapkan (atau null). */
  ikuti: (k: Keadaan) => string | null;
  ringkasan: (k: Keadaan, tahan: boolean, kesalahanUtama: string | null) => string;
};

export function buatCoach(tahan: boolean, target = TARGET_REP): Coach {
  let repLalu = 0;
  let bersihLalu = 0;
  let salahBaru = false;
  let detikLalu = 0;
  let bersihBeruntun = 0;

  return {
    ikuti(k) {
      if (k.masukan?.jenis === "salah") salahBaru = true;
      if (tahan) {
        const d = Math.floor(k.detik);
        if (d > detikLalu && d > 0 && d % 10 === 0) {
          detikLalu = d;
          return `${d} detik. ${acak(TAHAN)}`;
        }
        detikLalu = Math.max(detikLalu, d);
        return null;
      }
      if (k.rep <= repLalu) return null;
      const bersih = k.repBersih > bersihLalu;
      repLalu = k.rep;
      bersihLalu = k.repBersih;
      bersihBeruntun = bersih ? bersihBeruntun + 1 : 0;

      if (k.rep === 1) return "Mulai bagus!";
      if (k.rep === target - 2) return "Dua lagi!";
      if (k.rep === target - 1) return "Satu lagi, kuat!";
      if (k.rep === target) return "Target tercapai! Tambah satu kalau masih kuat.";
      if (bersih && salahBaru) {
        salahBaru = false;
        return acak(MEMBAIK);
      }
      if (bersih && bersihBeruntun > 0 && bersihBeruntun % 3 === 0) return acak(SEMANGAT);
      return null;
    },

    ringkasan(k, tahanan, kesalahanUtama) {
      if (tahanan) {
        const d = Math.floor(k.detik);
        if (!d) return "Belum ada waktu tahan yang terhitung. Atur posisi, lalu coba lagi ya.";
        return `Selesai, ${d} detik. ${kesalahanUtama ? `Perhatikan: ${kesalahanUtama}.` : "Formnya stabil, mantap!"} Istirahat sebentar, lalu kita lanjut.`;
      }
      if (!k.rep) return "Belum ada rep yang terhitung. Pastikan seluruh badan terlihat kamera, lalu coba lagi.";
      const persen = Math.round((k.repBersih / k.rep) * 100);
      const nilai = persen >= 90 ? "Form kamu sangat konsisten!" : persen >= 60 ? "Lumayan, masih bisa lebih rapi." : "Turunkan beban atau tempo dulu supaya formnya benar.";
      return `Set selesai: ${k.rep} rep, ${k.repBersih} dengan form bagus. ${nilai} ${
        kesalahanUtama ? `Yang perlu diperbaiki: ${kesalahanUtama}.` : ""
      } Istirahat sekitar 90 detik, lalu kita lanjut!`;
    },
  };
}
