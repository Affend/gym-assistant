"use client";

/**
 * Layar "Cek form pakai kamera": deteksi pose MediaPipe di browser, hitung rep, dan beri koreksi.
 * Video TIDAK dikirim ke server — semua diproses di perangkat user.
 * Komponen ini (dan MediaPipe ±15 MB) baru dimuat saat tombol kamera diklik.
 */
import type { PoseLandmarker } from "@mediapipe/tasks-vision";
import { cn } from "cn";
import { Camera, CheckCircle2, Crown, Lock, MessageCircleQuestion, RefreshCw, ShieldCheck, SwitchCamera, Volume2, VolumeX, X } from "lucide-react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { buddy } from "@/lib/buddy";
import { buatCoach } from "@/lib/coach";
import {
  ATURAN,
  buatPenghitung,
  kesalahanTerbanyak,
  KONEKSI,
  type Keadaan,
  type Titik,
} from "@/lib/pose/aturan";
import { useDaftarPaket, useLangganan } from "@/lib/queries";
import { bukaSuara, hentikanSuara, ucapkan } from "@/lib/suara";

const MODEL = "/mediapipe/pose_landmarker_lite.task";
const WASM_JS = "/mediapipe/wasm/vision_wasm_internal.js";
const WASM_BIN = "/mediapipe/wasm/vision_wasm_internal.wasm";
/** Perkiraan ukuran kalau server tidak mengirim Content-Length (byte). */
const PERKIRAAN = { wasm: 15_000_000, model: 5_800_000 };
/** Unduhan dianggap macet kalau tidak ada data masuk selama ini. */
const BATAS_MACET_MS = 45_000;
const WARNA = { garis: "#38d6f5", salah: "#ff7a7a", sendi: "#f5c542" };
const SENDI_KIRI = [11, 13, 15, 23, 25, 27];
const SENDI_KANAN = [12, 14, 16, 24, 26, 28];

export type HasilKamera = { rep: number } | { detik: number };

type Tahap = "siap" | "memuat" | "jalan" | "selesai" | "galat";

// File deteksi pose disimpan di memori selama tab terbuka: buka-tutup kamera tidak mengunduh ulang.
let wasmUrl: string | null = null;
let modelBytes: Uint8Array | null = null;

type Progres = { dapat: number; total: number };

/** Unduh file sambil melaporkan progres; gagal kalau tidak ada data masuk selama BATAS_MACET_MS. */
async function unduh(url: string, perkiraan: number, lapor: (p: Progres) => void): Promise<Uint8Array<ArrayBuffer>> {
  const ctrl = new AbortController();
  let macet = setTimeout(() => ctrl.abort(), BATAS_MACET_MS);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok || !r.body) throw new Error(`HTTP ${r.status}`);
    const total = Number(r.headers.get("content-length")) || perkiraan;
    const baca = r.body.getReader();
    const potong: Uint8Array[] = [];
    let dapat = 0;
    for (;;) {
      const { done, value } = await baca.read();
      if (done) break;
      clearTimeout(macet);
      macet = setTimeout(() => ctrl.abort(), BATAS_MACET_MS);
      potong.push(value);
      dapat += value.length;
      lapor({ dapat, total: Math.max(total, dapat) });
    }
    const hasil = new Uint8Array(dapat);
    let i = 0;
    for (const b of potong) {
      hasil.set(b, i);
      i += b.length;
    }
    return hasil;
  } catch (e) {
    if (ctrl.signal.aborted) throw new Error("koneksi terlalu lambat atau terputus");
    throw e;
  } finally {
    clearTimeout(macet);
  }
}

/** iPhone/iPad (termasuk iPad yang mengaku Mac). Delegasi GPU MediaPipe di Safari iOS sering macet. */
function perangkatIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function denganBatasWaktu<T>(janji: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    janji,
    new Promise<T>((_, tolak) => setTimeout(() => tolak(new Error("waktu habis")), ms)),
  ]);
}

const mb = (b: number) => (b / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 });

function pesanGalat(e: unknown): string {
  const nama = e instanceof DOMException ? e.name : "";
  if (nama === "NotAllowedError" || nama === "SecurityError")
    return "Izin kamera ditolak. Izinkan kamera untuk situs ini di pengaturan browser, lalu coba lagi.";
  if (nama === "NotFoundError" || nama === "OverconstrainedError") return "Kamera tidak ditemukan di perangkat ini.";
  if (nama === "NotReadableError") return "Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu lalu coba lagi.";
  return `Gagal menyiapkan deteksi pose${e instanceof Error && e.message ? ` (${e.message})` : ""}. Coba muat ulang halaman.`;
}

function gambarKerangka(kanvas: HTMLCanvasElement, video: HTMLVideoElement, pose: Titik[] | undefined, k: Keadaan) {
  if (kanvas.width !== video.videoWidth || kanvas.height !== video.videoHeight) {
    kanvas.width = video.videoWidth;
    kanvas.height = video.videoHeight;
  }
  const c = kanvas.getContext("2d");
  if (!c) return;
  c.clearRect(0, 0, kanvas.width, kanvas.height);
  if (!pose) return;
  const w = kanvas.width;
  const h = kanvas.height;
  const tebal = Math.max(2, w / 260);
  const salah = k.masukan?.jenis === "salah" && k.fase !== "awal";

  c.lineCap = "round";
  c.lineWidth = tebal;
  c.strokeStyle = salah ? WARNA.salah : WARNA.garis;
  c.shadowColor = c.strokeStyle;
  c.shadowBlur = tebal * 3;
  c.beginPath();
  for (const [a, b] of KONEKSI) {
    if ((pose[a].visibility ?? 1) < 0.4 || (pose[b].visibility ?? 1) < 0.4) continue;
    c.moveTo(pose[a].x * w, pose[a].y * h);
    c.lineTo(pose[b].x * w, pose[b].y * h);
  }
  c.stroke();

  c.shadowBlur = 0;
  const aktif = k.sisi === "kiri" ? SENDI_KIRI : SENDI_KANAN;
  for (const i of [...SENDI_KIRI, ...SENDI_KANAN]) {
    if ((pose[i].visibility ?? 1) < 0.4) continue;
    const utama = aktif.includes(i);
    c.fillStyle = utama ? WARNA.sendi : WARNA.garis;
    c.beginPath();
    c.arc(pose[i].x * w, pose[i].y * h, tebal * (utama ? 2.2 : 1.5), 0, Math.PI * 2);
    c.fill();
  }
}

export default function KoreksiForm({
  nama,
  onTutup,
  onPakai,
  mode = "latihan",
}: {
  nama: string;
  onTutup: () => void;
  /** Kalau diisi, ringkasan menampilkan tombol "Pakai N rep" (mis. untuk mengisi form catat set). */
  onPakai?: (hasil: HasilKamera) => void;
  /** "tes" = uji kemampuan (Awakening): gerakan tahan memakai tahanan terlama tanpa putus, bukan total. */
  mode?: "latihan" | "tes";
}) {
  const aturan = ATURAN[nama];
  const [tahap, setTahap] = useState<Tahap>("siap");
  const [galat, setGalat] = useState("");
  const [hud, setHud] = useState<Keadaan | null>(null);
  const [suara, setSuara] = useState(true);
  const [depan, setDepan] = useState(true); // kamera depan (selfie) = tampilan dicerminkan
  /** Progres unduhan file deteksi pose; null = sudah siap (atau belum mulai). */
  const [muat, setMuat] = useState<Progres | null>(null);
  const [poseSiap, setPoseSiap] = useState(false);
  /** Rasio lebar/tinggi video kamera (HP tegak biasanya < 1). */
  const [rasio, setRasio] = useState(16 / 9);

  const videoRef = useRef<HTMLVideoElement>(null);
  const kanvasRef = useRef<HTMLCanvasElement>(null);
  const landmarker = useRef<PoseLandmarker | null>(null);
  const janjiModel = useRef<Promise<PoseLandmarker> | null>(null);
  const putaranKe = useRef(0); // naik tiap mulai() supaya putaran lama berhenti
  const stream = useRef<MediaStream | null>(null);
  const raf = useRef(0);
  const suaraRef = useRef(suara);
  const langganan = useLangganan().data;
  const kameraGratis = useDaftarPaket().data?.kamera_gratis;
  // Paket Gratis: hanya beberapa gerakan. Tes Awakening selalu boleh.
  const terkunci =
    mode !== "tes" && !!langganan && !langganan.kamera_semua && !!kameraGratis && !kameraGratis.includes(nama);
  const bolehCoach = !!langganan?.coach_suara;
  const [coach, setCoach] = useState(true);
  const coachAktif = bolehCoach && coach;
  const coachRef = useRef(coachAktif);
  const terakhir = useRef<Keadaan | null>(null);
  const [catatanCoach, setCatatanCoach] = useState<string | null>(null);

  useEffect(() => {
    suaraRef.current = suara;
    coachRef.current = coachAktif;
  }, [suara, coachAktif]);

  const matikanKamera = () => {
    putaranKe.current++;
    cancelAnimationFrame(raf.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  const tutupDenganEsc = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") onTutup();
  });

  // Tutup kamera, model, dan suara saat layar ditutup.
  useEffect(() => {
    const lama = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => tutupDenganEsc(e);
    window.addEventListener("keydown", esc);
    const rafAktif = raf;
    const streamAktif = stream;
    const model = landmarker;
    return () => {
      document.body.style.overflow = lama;
      window.removeEventListener("keydown", esc);
      cancelAnimationFrame(rafAktif.current);
      streamAktif.current?.getTracks().forEach((t) => t.stop());
      model.current?.close();
      model.current = null;
      hentikanSuara();
    };
  }, []);

  function siapkanModel(): Promise<PoseLandmarker> {
    if (landmarker.current) return Promise.resolve(landmarker.current);
    janjiModel.current ??= (async () => {
      const ukur = { wasm: { dapat: 0, total: PERKIRAAN.wasm }, model: { dapat: 0, total: PERKIRAAN.model } };
      const lapor = () =>
        setMuat({ dapat: ukur.wasm.dapat + ukur.model.dapat, total: ukur.wasm.total + ukur.model.total });
      if (!wasmUrl || !modelBytes) {
        lapor();
        const [wasm, model] = await Promise.all([
          wasmUrl
            ? null
            : unduh(WASM_BIN, PERKIRAAN.wasm, (p) => {
                ukur.wasm = p;
                lapor();
              }),
          modelBytes
            ? null
            : unduh(MODEL, PERKIRAAN.model, (p) => {
                ukur.model = p;
                lapor();
              }),
        ]);
        if (wasm) wasmUrl = URL.createObjectURL(new Blob([wasm], { type: "application/wasm" }));
        if (model) modelBytes = model;
      }
      const { PoseLandmarker } = await import("@mediapipe/tasks-vision");
      const fileset = { wasmLoaderPath: WASM_JS, wasmBinaryPath: wasmUrl! };
      const opsi = (delegate: "GPU" | "CPU") => ({
        // Salinan, karena MediaPipe bisa mengambil alih buffer yang diberikan.
        baseOptions: { modelAssetBuffer: modelBytes!.slice(), delegate },
        runningMode: "VIDEO" as const,
        numPoses: 1,
      });
      let lm: PoseLandmarker;
      if (perangkatIOS()) {
        lm = await PoseLandmarker.createFromOptions(fileset, opsi("CPU"));
      } else {
        try {
          // GPU kadang tidak pernah selesai (driver/WebGL bermasalah) — jangan tunggu selamanya.
          lm = await denganBatasWaktu(PoseLandmarker.createFromOptions(fileset, opsi("GPU")), 20_000);
        } catch {
          lm = await PoseLandmarker.createFromOptions(fileset, opsi("CPU"));
        }
      }
      landmarker.current = lm;
      return lm;
    })();
    // Kalau gagal, percobaan berikutnya boleh mengulang dari awal.
    janjiModel.current.catch(() => {
      janjiModel.current = null;
    });
    return janjiModel.current;
  }

  async function mulai(kameraDepan = depan) {
    if (!navigator.mediaDevices?.getUserMedia) {
      setGalat("Browser ini tidak bisa membuka kamera. Kamera butuh koneksi aman (HTTPS) atau localhost.");
      setTahap("galat");
      return;
    }
    // Harus sebelum await: Safari iOS hanya membuka suara langsung dari ketukan user.
    if (suara) bukaSuara(coachAktif ? "Coach siap. Aku pantau gerakanmu, ayo mulai!" : "Suara nyala. Atur posisi kamu.");
    setCatatanCoach(null);
    terakhir.current = null;
    matikanKamera();
    const ke = ++putaranKe.current;
    setTahap("memuat");
    setHud(null);
    // Unduhan model dimulai bersamaan, tapi kamera tidak menunggunya: video tampil duluan.
    const model = siapkanModel();
    model.catch(() => {});
    try {
      // Dipanggil langsung dari klik (Safari iOS hanya mengizinkan kamera dari aksi user).
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: kameraDepan ? "user" : "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      if (ke !== putaranKe.current) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = media;
      const video = videoRef.current!;
      video.srcObject = media;
      video.onloadedmetadata = () => {
        if (video.videoWidth && video.videoHeight) setRasio(video.videoWidth / video.videoHeight);
      };
      await video.play();
      setTahap("jalan");

      const lm = await model;
      if (ke !== putaranKe.current) return;
      setMuat(null);
      setPoseSiap(true);

      const penghitung = buatPenghitung(aturan);
      const pelatih = buatCoach(aturan.jenis === "tahan");
      let waktuVideo = -1;
      let idMasukan = 0;
      let terakhirHud = 0;

      const putaran = () => {
        if (ke !== putaranKe.current) return;
        raf.current = requestAnimationFrame(putaran);
        if (video.readyState < 2 || video.currentTime === waktuVideo || !video.videoWidth) return;
        waktuVideo = video.currentTime;
        const kini = performance.now();
        const pose = lm.detectForVideo(video, kini).landmarks[0];
        const k = penghitung.proses(pose, video.videoWidth / video.videoHeight, kini);
        if (kanvasRef.current) gambarKerangka(kanvasRef.current, video, pose, k);
        terakhir.current = k;
        const kalimat = pelatih.ikuti(k);
        const ucapCoach = coachRef.current && suaraRef.current ? kalimat : null;
        const baru = k.masukan && k.masukan.id !== idMasukan;
        if (baru) {
          idMasukan = k.masukan!.id;
          const ucap = k.masukan!.ucap;
          // Koreksi didahulukan; kalimat coach ikut di belakangnya supaya tidak saling memotong.
          if (suaraRef.current && ucap) {
            ucapkan(ucapCoach && k.masukan!.jenis !== "salah" ? `${ucap}. ${ucapCoach}` : ucap, { nada: k.masukan!.jenis });
          } else if (ucapCoach) ucapkan(ucapCoach, { nada: "baik" });
        } else if (ucapCoach) {
          ucapkan(ucapCoach, { nada: "baik" });
        }
        if (baru || kini - terakhirHud > 120) {
          terakhirHud = kini;
          setHud(k);
        }
      };
      putaran();
    } catch (e) {
      if (ke !== putaranKe.current) return;
      matikanKamera();
      setMuat(null);
      setGalat(pesanGalat(e));
      setTahap("galat");
    }
  }

  function selesai() {
    matikanKamera();
    hentikanSuara();
    const k = terakhir.current;
    if (coachAktif && k) {
      const tahanan = aturan.jenis === "tahan";
      const catatan = buatCoach(tahanan).ringkasan(k, tahanan, kesalahanTerbanyak(k));
      setCatatanCoach(catatan);
      if (suara) ucapkan(catatan, { nada: "info" });
    }
    setTahap("selesai");
  }

  const tahan = aturan.jenis === "tahan";
  const tes = mode === "tes";
  const detik = Math.floor((tes ? hud?.detikTerlama : hud?.detik) ?? 0);
  const hasil: HasilKamera | null = hud
    ? tahan
      ? detik > 0 ? { detik } : null
      : hud.rep > 0 ? { rep: hud.rep } : null
    : null;
  const posisi =
    aturan.tampak === "samping"
      ? "di samping kamu — badan menyamping ke kamera"
      : "di depanmu — badan menghadap kamera";
  const sampaiKaki = aturan.wajib.includes("kaki");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="judul-kamera"
      className="fixed inset-0 z-[60] flex flex-col overflow-y-auto overscroll-contain bg-background/95 backdrop-blur-md"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-3 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:gap-4 sm:px-4 sm:py-6">
        <header className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="sys-label">{tes ? "Uji kemampuan · kamera" : "Koreksi form · kamera"}</p>
            <h2 id="judul-kamera" className="truncate text-xl font-bold">
              {nama}
            </h2>
          </div>
          <Button variant="ghost" size="icon" aria-label="Tutup kamera" onClick={onTutup}>
            <X />
          </Button>
        </header>

        {/* Video selalu ada di DOM supaya ref siap saat kamera dinyalakan. */}
        <div
          className={cn(
            "relative mx-auto overflow-hidden rounded-lg border border-border bg-black",
            tahap === "jalan" || tahap === "memuat" ? "block" : "hidden",
          )}
          // Ikuti bentuk video (HP tegak = potret), tapi jangan lebih tinggi dari layar.
          style={{ aspectRatio: rasio, width: `min(100%, calc(66dvh * ${rasio}))` }}
        >
          <video
            ref={videoRef}
            playsInline
            muted
            className={cn("absolute inset-0 h-full w-full object-contain", depan && "-scale-x-100")}
          />
          <canvas
            ref={kanvasRef}
            className={cn("absolute inset-0 h-full w-full object-contain", depan && "-scale-x-100")}
          />
          {(tahap === "memuat" || (tahap === "jalan" && !poseSiap)) && (
            <div className="absolute inset-0 grid place-items-center bg-black/60 p-4">
              <div className="w-full max-w-xs space-y-2 text-center">
                <p className="text-sm font-semibold">
                  {tahap === "memuat" ? "Menyalakan kamera..." : "Memuat deteksi pose..."}
                </p>
                {muat && (
                  <>
                    <div
                      className="h-1.5 overflow-hidden rounded-full bg-white/15"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round((muat.dapat / muat.total) * 100)}
                    >
                      <div
                        className="h-full bg-primary transition-[width]"
                        style={{ width: `${Math.min(100, (muat.dapat / muat.total) * 100)}%` }}
                      />
                    </div>
                    <p className="sys-text text-xs text-muted-foreground">
                      {muat.dapat >= muat.total
                        ? "Menyiapkan..."
                        : `${Math.round((muat.dapat / muat.total) * 100)}% · ${mb(muat.dapat)} / ${mb(muat.total)} MB`}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Hanya sekali per kunjungan. Pakai Wi-Fi supaya lebih cepat.
                    </p>
                  </>
                )}
              </div>
            </div>
          )}
          {tahap === "jalan" && poseSiap && hud && (
            <>
              <div className="absolute top-3 left-3 rounded-xl border border-neon/40 bg-black/65 px-3.5 py-2 backdrop-blur-sm">
                <p className="sys-label text-[10px]">{tahan ? "Ditahan" : "Rep"}</p>
                <p className="text-4xl leading-none font-bold text-neon tabular-nums">
                  {tahan ? `${Math.floor(tes ? hud.detikBeruntun : hud.detik)}s` : hud.rep}
                </p>
                {tahan && tes && detik > 0 && (
                  <p className="sys-text mt-1 text-[11px] text-muted-foreground">terlama {detik}s</p>
                )}
                {!tahan && hud.rep > 0 && (
                  <p className="sys-text mt-1 text-[11px] text-muted-foreground">{hud.repBersih} form bagus</p>
                )}
              </div>
              {hud.nilai !== null && (
                <p className="sys-text absolute top-3 right-3 rounded-lg bg-black/65 px-2.5 py-1 text-xs text-foreground/80 tabular-nums">
                  sudut {hud.nilai}°
                </p>
              )}
              <AnimatePresence mode="popLayout">
                {hud.masukan && (
                  <motion.p
                    key={hud.masukan.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    role="status"
                    className={cn(
                      "absolute inset-x-3 bottom-3 rounded-xl border px-4 py-2.5 text-center text-sm font-semibold backdrop-blur-sm sm:text-base",
                      hud.masukan.jenis === "baik" && "border-chart-3/60 bg-chart-3/25 text-chart-3",
                      hud.masukan.jenis === "salah" && "border-destructive/60 bg-destructive/25 text-red-200",
                      hud.masukan.jenis === "info" && "border-neon/40 bg-black/70 text-foreground",
                    )}
                  >
                    {hud.masukan.teks}
                  </motion.p>
                )}
              </AnimatePresence>
            </>
          )}
        </div>

        {tahap === "siap" && terkunci && (
          <div className="sys-panel space-y-4 p-5 text-center">
            <span className="mx-auto grid size-11 place-items-center rounded-full bg-primary/15 text-neon">
              <Lock className="size-5" />
            </span>
            <div>
              <p className="font-semibold">Cek form {nama} khusus Premium</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Paket Gratis bisa cek form {kameraGratis?.join(", ")}. Premium membuka cek kamera untuk semua gerakan;
                Pro Coach menambahkan pelatih suara yang menyemangati dan membenarkan gerakanmu.
              </p>
            </div>
            <div className="flex justify-center gap-2">
              <Button asChild className="rounded-full">
                <Link href="/premium" onClick={onTutup}>
                  <Crown /> Lihat Premium
                </Link>
              </Button>
              <Button variant="ghost" onClick={onTutup}>
                Tutup
              </Button>
            </div>
          </div>
        )}

        {tahap === "siap" && !terkunci && (
          <div className="sys-panel space-y-4 p-5">
            <div className="flex gap-3">
              <Camera className="mt-0.5 size-5 shrink-0 text-neon" />
              <div className="space-y-1 text-sm">
                <p className="font-semibold">Atur posisi kamera</p>
                <p className="text-muted-foreground">
                  Taruh HP/laptop ±2–3 meter {posisi},{" "}
                  {aturan.diLantai ? "rendah dekat lantai (setinggi lutut)" : "kira-kira setinggi pinggang"}.{" "}
                  {sampaiKaki ? "Kepala sampai kaki" : "Kepala sampai pinggul"} harus terlihat, dan ruangan cukup terang.
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-neon" />
              <div className="space-y-1 text-sm">
                <p className="font-semibold">Yang dicek</p>
                <p className="text-muted-foreground">{aturan.fokus}</p>
              </div>
            </div>
            <div className="flex gap-3">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-chart-3" />
              <p className="text-sm text-muted-foreground">
                Video diproses langsung di perangkatmu — tidak dikirim atau disimpan ke mana pun.
              </p>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={suara}
                onChange={(e) => setSuara(e.target.checked)}
                className="size-4 accent-[var(--neon)]"
              />
              Bacakan hitungan & koreksi
              <Button
                type="button"
                variant="outline"
                size="xs"
                className="ml-auto"
                onClick={(e) => {
                  e.preventDefault();
                  bukaSuara("Halo, suara pelatih sudah aktif.");
                }}
              >
                <Volume2 /> Tes suara
              </Button>
            </label>
            {bolehCoach ? (
              <label className="flex cursor-pointer items-start gap-2 rounded-xl bg-gold/10 p-3 text-sm">
                <input
                  type="checkbox"
                  checked={coach}
                  onChange={(e) => setCoach(e.target.checked)}
                  className="mt-0.5 size-4 accent-[var(--gold)]"
                />
                <span>
                  <span className="flex items-center gap-1.5 font-semibold">
                    <Crown className="size-4 text-gold" /> Mode AI Coach
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    Pelatih menyemangati, memberi aba-aba menjelang target {aturan.jenis === "tahan" ? "" : "(10 rep) "}dan
                    merangkum set dengan suara.
                  </span>
                </span>
              </label>
            ) : (
              langganan && (
                <Link
                  href="/premium"
                  onClick={onTutup}
                  className="tekan flex items-center gap-2 rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground hover:text-foreground"
                >
                  <Crown className="size-4 shrink-0 text-gold" />
                  Mau dilatih langsung? AI Coach suara ada di paket Pro Coach.
                </Link>
              )
            )}
            <p className="text-xs text-muted-foreground">
              Tidak terdengar di HP? Matikan mode senyap, naikkan volume media, dan buka lewat Safari atau Chrome (bukan
              dari dalam WhatsApp/Instagram).
            </p>
            <Button className="h-11 w-full font-semibold" onClick={() => mulai()}>
              <Camera /> Nyalakan kamera
            </Button>
            <p className="text-xs text-muted-foreground">
              Deteksi pose bisa meleset kalau cahaya redup, baju terlalu longgar, atau badan tertutup alat. Anggap ini
              panduan, bukan penilaian pelatih.
            </p>
          </div>
        )}

        {tahap === "jalan" && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const baru = !depan;
                  setDepan(baru);
                  mulai(baru);
                }}
              >
                <SwitchCamera /> Ganti kamera
              </Button>
              <Button
                variant="secondary"
                size="sm"
                aria-pressed={suara}
                onClick={() => {
                  if (suara) hentikanSuara();
                  else bukaSuara("Suara nyala.");
                  setSuara(!suara);
                }}
              >
                {suara ? <Volume2 /> : <VolumeX />} Suara {suara ? "nyala" : "mati"}
              </Button>
            </div>
            <Button className="font-semibold" onClick={selesai}>
              Selesai
            </Button>
          </div>
        )}

        {tahap === "selesai" && (
          <div className="sys-panel space-y-4 p-5">
            <p className="sys-label">Ringkasan</p>
            {hud && (tahan ? detik > 0 : hud.rep > 0) ? (
              <>
                <p className="text-3xl font-bold">
                  {tahan ? `${detik} detik` : `${hud.rep} rep`}
                  {!tahan && (
                    <span className="ml-2 text-base font-normal text-muted-foreground">
                      ({hud.repBersih} dengan form bagus)
                    </span>
                  )}
                  {tahan && tes && (
                    <span className="ml-2 text-base font-normal text-muted-foreground">
                      (tahan terlama tanpa putus · total {Math.floor(hud.detik)} detik)
                    </span>
                  )}
                </p>
                {kesalahanTerbanyak(hud) ? (
                  <p className="text-sm">
                    <span className="text-muted-foreground">Paling sering perlu diperbaiki: </span>
                    {kesalahanTerbanyak(hud)}
                  </p>
                ) : (
                  <p className="text-sm text-chart-3">Form kamu konsisten — mantap!</p>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Belum ada {tahan ? "waktu tahan" : "rep"} yang terhitung. Pastikan seluruh badan terlihat kamera dan
                lakukan gerakan penuh.
              </p>
            )}
            {catatanCoach && (
              <div className="rounded-xl bg-gold/10 p-3 text-sm">
                <p className="mb-1 flex items-center gap-1.5 font-semibold">
                  <Crown className="size-4 text-gold" /> Catatan Coach
                </p>
                <p className="text-foreground/90">{catatanCoach}</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  onClick={() => {
                    onTutup();
                    buddy.tanya(
                      `Aku baru selesai ${nama}. ${catatanCoach} Kasih saran perbaikan form dan target set berikutnya.`,
                    );
                  }}
                >
                  <MessageCircleQuestion /> Bahas dengan Buddy
                </Button>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {onPakai && hasil && (
                <Button className="font-semibold" onClick={() => onPakai(hasil)}>
                  {tes
                    ? "Pakai hasil ini"
                    : `Pakai ${"rep" in hasil ? `${hasil.rep} rep` : `${hasil.detik} detik`} di form`}
                </Button>
              )}
              <Button variant="secondary" onClick={() => mulai()}>
                <RefreshCw /> Ulangi
              </Button>
              <Button variant="ghost" onClick={onTutup}>
                Tutup
              </Button>
            </div>
          </div>
        )}

        {tahap === "galat" && (
          <div className="sys-panel space-y-4 p-5">
            <p role="alert" className="sys-text text-sm text-destructive">
              [!] {galat}
            </p>
            <div className="flex gap-2">
              <Button onClick={() => mulai()}>
                <RefreshCw /> Coba lagi
              </Button>
              <Button variant="ghost" onClick={onTutup}>
                Tutup
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
