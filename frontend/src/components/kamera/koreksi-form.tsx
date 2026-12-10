"use client";

/**
 * Layar "Cek form pakai kamera": deteksi pose MediaPipe di browser, hitung rep, dan beri koreksi.
 * Video TIDAK dikirim ke server — semua diproses di perangkat user.
 * Komponen ini (dan MediaPipe ±15 MB) baru dimuat saat tombol kamera diklik.
 */
import type { PoseLandmarker } from "@mediapipe/tasks-vision";
import { cn } from "cn";
import { Camera, CheckCircle2, RefreshCw, ShieldCheck, SwitchCamera, Volume2, VolumeX, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  ATURAN,
  buatPenghitung,
  kesalahanTerbanyak,
  KONEKSI,
  type Keadaan,
  type Titik,
} from "@/lib/pose/aturan";

const MODEL = "/mediapipe/pose_landmarker_lite.task";
const WASM = "/mediapipe/wasm";
const WARNA = { garis: "#38d6f5", salah: "#ff7a7a", sendi: "#f5c542" };
const SENDI_KIRI = [11, 13, 15, 23, 25, 27];
const SENDI_KANAN = [12, 14, 16, 24, 26, 28];

export type HasilKamera = { rep: number } | { detik: number };

type Tahap = "siap" | "memuat" | "jalan" | "selesai" | "galat";

function pesanGalat(e: unknown): string {
  const nama = e instanceof DOMException ? e.name : "";
  if (nama === "NotAllowedError" || nama === "SecurityError")
    return "Izin kamera ditolak. Izinkan kamera untuk situs ini di pengaturan browser, lalu coba lagi.";
  if (nama === "NotFoundError" || nama === "OverconstrainedError") return "Kamera tidak ditemukan di perangkat ini.";
  if (nama === "NotReadableError") return "Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu lalu coba lagi.";
  return `Gagal menyiapkan deteksi pose${e instanceof Error && e.message ? ` (${e.message})` : ""}. Coba muat ulang halaman.`;
}

function ucapkan(teks: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(teks);
  u.lang = "id-ID";
  u.rate = 1.05;
  window.speechSynthesis.speak(u);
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

  const videoRef = useRef<HTMLVideoElement>(null);
  const kanvasRef = useRef<HTMLCanvasElement>(null);
  const landmarker = useRef<PoseLandmarker | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const raf = useRef(0);
  const suaraRef = useRef(suara);

  useEffect(() => {
    suaraRef.current = suara;
  }, [suara]);

  const matikanKamera = () => {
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
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  async function siapkanModel() {
    if (landmarker.current) return landmarker.current;
    const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks(WASM);
    const opsi = (delegate: "GPU" | "CPU") => ({
      baseOptions: { modelAssetPath: MODEL, delegate },
      runningMode: "VIDEO" as const,
      numPoses: 1,
    });
    try {
      landmarker.current = await PoseLandmarker.createFromOptions(fileset, opsi("GPU"));
    } catch {
      landmarker.current = await PoseLandmarker.createFromOptions(fileset, opsi("CPU"));
    }
    return landmarker.current;
  }

  async function mulai(kameraDepan = depan) {
    if (!navigator.mediaDevices?.getUserMedia) {
      setGalat("Browser ini tidak bisa membuka kamera. Kamera butuh koneksi aman (HTTPS) atau localhost.");
      setTahap("galat");
      return;
    }
    matikanKamera();
    setTahap("memuat");
    setHud(null);
    try {
      const [media, lm] = await Promise.all([
        navigator.mediaDevices.getUserMedia({
          video: { facingMode: kameraDepan ? "user" : "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        }),
        siapkanModel(),
      ]);
      stream.current = media;
      const video = videoRef.current!;
      video.srcObject = media;
      await video.play();

      const penghitung = buatPenghitung(aturan);
      let waktuVideo = -1;
      let idMasukan = 0;
      let terakhirHud = 0;
      setTahap("jalan");

      const putaran = () => {
        raf.current = requestAnimationFrame(putaran);
        if (video.readyState < 2 || video.currentTime === waktuVideo || !video.videoWidth) return;
        waktuVideo = video.currentTime;
        const kini = performance.now();
        const pose = lm.detectForVideo(video, kini).landmarks[0];
        const k = penghitung.proses(pose, video.videoWidth / video.videoHeight, kini);
        if (kanvasRef.current) gambarKerangka(kanvasRef.current, video, pose, k);
        const baru = k.masukan && k.masukan.id !== idMasukan;
        if (baru) {
          idMasukan = k.masukan!.id;
          if (suaraRef.current && k.masukan!.ucap) ucapkan(k.masukan!.ucap);
        }
        if (baru || kini - terakhirHud > 120) {
          terakhirHud = kini;
          setHud(k);
        }
      };
      putaran();
    } catch (e) {
      matikanKamera();
      setGalat(pesanGalat(e));
      setTahap("galat");
    }
  }

  function selesai() {
    matikanKamera();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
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
      className="fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-background/95 backdrop-blur-md"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-4 sm:py-6">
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
            "relative overflow-hidden rounded-2xl border border-neon/30 bg-black shadow-[0_0_40px_-12px_var(--neon)]",
            tahap === "jalan" || tahap === "memuat" ? "aspect-video" : "hidden",
          )}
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
          {tahap === "memuat" && (
            <div className="absolute inset-0 grid place-items-center bg-black/60">
              <p className="sys-text animate-pulse text-sm text-neon">Menyalakan kamera & memuat deteksi pose...</p>
            </div>
          )}
          {tahap === "jalan" && hud && (
            <>
              <div className="absolute top-3 left-3 rounded-xl border border-neon/40 bg-black/65 px-3.5 py-2 backdrop-blur-sm">
                <p className="sys-label text-[10px]">{tahan ? "Ditahan" : "Rep"}</p>
                <p className="text-4xl leading-none font-bold text-neon tabular-nums text-glow">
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

        {tahap === "siap" && (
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
            </label>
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
                onClick={() => setSuara((s) => !s)}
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
