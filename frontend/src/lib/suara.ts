/**
 * Suara (text-to-speech bawaan browser) untuk koreksi kamera dan jawaban Buddy.
 *
 * Aturan di HP yang ditangani di sini:
 * - Safari iOS hanya mengizinkan suara yang PERTAMA kali dimulai langsung dari ketukan user, jadi
 *   `bukaSuara()` wajib dipanggil di dalam handler klik sebelum `ucapkan()` dipakai dari tempat lain.
 * - `cancel()` yang langsung diikuti `speak()` membuat ucapan baru ikut terbuang → diberi jeda.
 * - Ucapan yang tidak disimpan referensinya bisa hilang di tengah jalan (garbage collection).
 * - Browser tanpa suara (mis. browser di dalam WhatsApp/Instagram Android) memakai bunyi nada.
 */

type Nada = "baik" | "salah" | "info";

const adaTts = () => typeof window !== "undefined" && "speechSynthesis" in window;

let antrean: SpeechSynthesisUtterance[] = [];
let jeda: ReturnType<typeof setTimeout> | undefined;
let nomor = 0; // naik tiap ucapan baru; callback ucapan lama diabaikan
let audio: AudioContext | null = null;
let ttsGagal = false;

function suaraIndonesia(): SpeechSynthesisVoice | null {
  const semua = window.speechSynthesis.getVoices();
  return semua.find((v) => /^(id|in)([-_]|$)/i.test(v.lang)) ?? null;
}

function buatUcapan(teks: string): SpeechSynthesisUtterance {
  const u = new SpeechSynthesisUtterance(teks);
  u.lang = "id-ID";
  const v = suaraIndonesia();
  if (v) u.voice = v;
  u.rate = 1.05;
  return u;
}

/** Buka izin suara. Panggil LANGSUNG di handler klik (sebelum await apa pun). */
export function bukaSuara(sapaan?: string): void {
  if (typeof window === "undefined") return;
  try {
    // iOS 16.4+: anggap sebagai pemutaran media supaya nada tetap terdengar di mode senyap.
    const sesi = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (sesi) sesi.type = "playback";
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    audio = null;
  }
  if (!adaTts()) return;
  const s = window.speechSynthesis;
  s.getVoices(); // memicu pemuatan daftar suara
  s.resume();
  if (s.speaking && !sapaan) return;
  clearTimeout(jeda);
  nomor++;
  const u = buatUcapan(sapaan ?? " ");
  if (!sapaan) u.volume = 0;
  antrean = [u];
  s.speak(u);
}

/** Bunyi nada singkat: cadangan kalau browser tidak bisa bicara. */
function bunyikan(nada: Nada): void {
  if (!audio) return;
  const mulai = audio.currentTime;
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.frequency.value = nada === "salah" ? 300 : nada === "baik" ? 880 : 600;
  g.gain.setValueAtTime(0.25, mulai);
  g.gain.exponentialRampToValueAtTime(0.001, mulai + (nada === "salah" ? 0.4 : 0.18));
  o.connect(g).connect(audio.destination);
  o.start(mulai);
  o.stop(mulai + 0.45);
}

/** Ucapkan teks; ucapan sebelumnya dihentikan. `onSelesai` dipanggil saat habis, gagal, atau diganti. */
export function ucapkan(teks: string, opsi: { nada?: Nada; onSelesai?: () => void } = {}): void {
  const { nada = "info", onSelesai } = opsi;
  if (!adaTts() || ttsGagal) {
    bunyikan(nada);
    onSelesai?.();
    return;
  }
  const s = window.speechSynthesis;
  const ke = ++nomor;
  const potongan = potong(teks);
  if (!potongan.length) {
    onSelesai?.();
    return;
  }
  const bicara = () => {
    if (ke !== nomor) {
      onSelesai?.();
      return;
    }
    s.resume(); // Safari menjeda suara setelah tab sempat ke latar belakang
    antrean = potongan.map(buatUcapan);
    let selesai = false;
    const habis = () => {
      if (selesai) return;
      selesai = true;
      onSelesai?.();
    };
    antrean.forEach((u, i) => {
      if (i === antrean.length - 1) u.onend = habis;
      u.onerror = (e) => {
        if (e.error === "synthesis-unavailable" || e.error === "language-unavailable" || e.error === "voice-unavailable") {
          ttsGagal = true;
          bunyikan(nada);
        }
        habis();
      };
      s.speak(u);
    });
  };
  clearTimeout(jeda);
  if (s.speaking || s.pending) {
    s.cancel();
    jeda = setTimeout(bicara, 120);
  } else {
    bicara();
  }
}

export function hentikanSuara(): void {
  nomor++;
  clearTimeout(jeda);
  antrean = [];
  if (adaTts()) window.speechSynthesis.cancel();
}

/** Teks panjang dipecah per kalimat: Chrome menghentikan satu ucapan yang lebih dari ±15 detik. */
function potong(teks: string): string[] {
  return bersihkan(teks)
    .replace(/([.!?])\s+/g, "$1\n") // tanpa lookbehind: Safari < 16.4 tidak mendukungnya
    .split(/\n+/)
    .map((t) => t.trim())
    .filter((t) => /[\p{L}\p{N}]/u.test(t));
}

/** Buang markdown dan emoji supaya tidak ikut dibaca. */
function bersihkan(teks: string): string {
  return teks
    .replace(/[*_`#>]/g, "")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "")
    .replace(/\s*[—–]\s+/g, ", ");
}
