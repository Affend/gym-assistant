// Menyiapkan file MediaPipe untuk fitur "Cek form pakai kamera" (dijalankan otomatis sebelum dev/build).
//   1. Salin WebAssembly MediaPipe dari node_modules ke public/mediapipe/wasm
//   2. Unduh model pose (pose_landmarker_lite.task, ±5,8 MB, Apache-2.0) dari Google sekali saja
// Hasilnya tidak di-commit (lihat .gitignore). Kalau unduhan gagal, aplikasi tetap jalan —
// hanya fitur kamera yang menampilkan pesan error.
import { copyFile, mkdir, rename, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const AKAR = join(dirname(fileURLToPath(import.meta.url)), "..");
const SUMBER_WASM = join(AKAR, "node_modules", "@mediapipe", "tasks-vision", "wasm");
const TUJUAN = join(AKAR, "public", "mediapipe");
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
const MODEL = join(TUJUAN, "pose_landmarker_lite.task");

const ukuran = (p) => stat(p).then((s) => s.size, () => -1);

async function salinWasm() {
  await mkdir(join(TUJUAN, "wasm"), { recursive: true });
  for (const nama of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) {
    const dari = join(SUMBER_WASM, nama);
    const ke = join(TUJUAN, "wasm", nama);
    if ((await ukuran(dari)) < 0) throw new Error(`${nama} tidak ada — jalankan "npm install" dulu`);
    if ((await ukuran(dari)) !== (await ukuran(ke))) await copyFile(dari, ke);
  }
}

async function unduhModel() {
  if ((await ukuran(MODEL)) > 1_000_000) return false;
  console.log("[mediapipe] Mengunduh model pose (±5,8 MB) ...");
  const r = await fetch(MODEL_URL, { signal: AbortSignal.timeout(120_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const isi = Buffer.from(await r.arrayBuffer());
  if (isi.length < 1_000_000) throw new Error(`ukuran file aneh (${isi.length} byte)`);
  await writeFile(`${MODEL}.part`, isi);
  await rename(`${MODEL}.part`, MODEL);
  return true;
}

try {
  await salinWasm();
} catch (e) {
  console.warn(`[mediapipe] Gagal menyalin WebAssembly: ${e.message}. Fitur kamera tidak akan jalan.`);
}
try {
  if (await unduhModel()) console.log("[mediapipe] Model pose siap.");
} catch (e) {
  console.warn(
    `[mediapipe] Gagal mengunduh model pose (${e.message}). Fitur kamera tidak akan jalan.\n` +
      `            Unduh manual: ${MODEL_URL}\n            simpan sebagai: public/mediapipe/pose_landmarker_lite.task`,
  );
}
