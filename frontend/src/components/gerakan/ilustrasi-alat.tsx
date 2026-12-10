import { cn } from "cn";

/**
 * Ilustrasi garis alat gym (dibuat sendiri, bukan foto). Semua memakai currentColor,
 * jadi warnanya ikut kelas teks (mis. text-neon). viewBox 120×80.
 */
const isi = { fill: "currentColor", fillOpacity: 0.14 } as const;

const GAMBAR: Record<string, React.ReactNode> = {
  barbell: (
    <>
      <line x1="6" y1="40" x2="114" y2="40" strokeWidth="3.5" />
      <path d="M48 37v6M54 37v6M60 37v6M66 37v6M72 37v6" strokeWidth="1" opacity="0.6" />
      <rect x="18" y="16" width="9" height="48" rx="2" {...isi} />
      <rect x="28" y="23" width="7" height="34" rx="2" {...isi} />
      <rect x="36" y="34" width="4" height="12" rx="1" />
      <rect x="80" y="34" width="4" height="12" rx="1" />
      <rect x="85" y="23" width="7" height="34" rx="2" {...isi} />
      <rect x="93" y="16" width="9" height="48" rx="2" {...isi} />
    </>
  ),
  dumbbell: (
    <>
      <line x1="40" y1="40" x2="80" y2="40" strokeWidth="5" />
      <path d="M48 37v6M54 37v6M60 37v6M66 37v6M72 37v6" strokeWidth="1" opacity="0.6" />
      <path d="M20 26l6-6h6l6 6v28l-6 6h-6l-6-6z" {...isi} />
      <path d="M82 26l6-6h6l6 6v28l-6 6h-6l-6-6z" {...isi} />
      <line x1="38" y1="30" x2="38" y2="50" />
      <line x1="82" y1="30" x2="82" y2="50" />
    </>
  ),
  kettlebell: (
    <>
      <path d="M45 40 C41 12, 79 12, 75 40" strokeWidth="6" fill="none" />
      <path d="M48 38 C46 20, 74 20, 72 38" strokeWidth="1" opacity="0.5" fill="none" />
      <path d="M44 72 A24 24 0 1 1 76 72 Z" {...isi} />
      <path d="M52 52 a10 10 0 0 1 8 -6" strokeWidth="1.5" opacity="0.7" fill="none" />
    </>
  ),
  mesin: (
    <>
      <path d="M22 74h76M30 74V8h60v66" />
      <circle cx="60" cy="14" r="4" {...isi} />
      <line x1="60" y1="18" x2="60" y2="38" strokeWidth="1.5" />
      {[40, 46, 52, 58, 64, 70].map((y) => (
        <rect key={y} x="46" y={y} width="28" height="4" rx="1" {...isi} />
      ))}
      <path d="M74 54h6" strokeWidth="2" />
      <path d="M90 30h14M104 26v8" strokeWidth="2.5" />
    </>
  ),
  kabel: (
    <>
      <rect x="8" y="6" width="12" height="68" rx="2" {...isi} />
      <rect x="100" y="6" width="12" height="68" rx="2" {...isi} />
      <path d="M10 50h8M10 55h8M10 60h8M10 65h8M102 50h8M102 55h8M102 60h8M102 65h8" strokeWidth="1" opacity="0.6" />
      <circle cx="22" cy="16" r="4" />
      <circle cx="98" cy="16" r="4" />
      <path d="M25 18 L50 44M95 18 L70 44" strokeWidth="1.5" strokeDasharray="0" />
      <path d="M44 44h12v4a6 6 0 0 1-12 0z" {...isi} />
      <path d="M64 44h12v4a6 6 0 0 1-12 0z" {...isi} />
      <path d="M4 74h112" />
    </>
  ),
  palang: (
    <>
      <line x1="12" y1="16" x2="108" y2="16" strokeWidth="4" />
      <rect x="34" y="12.5" width="14" height="7" rx="3" {...isi} />
      <rect x="72" y="12.5" width="14" height="7" rx="3" {...isi} />
      <path d="M24 16v58M96 16v58M12 74h24M84 74h24" />
      <path d="M24 30l-8 -14M96 30l8 -14" strokeWidth="1.5" opacity="0.6" />
    </>
  ),
  badan: (
    <>
      <circle cx="22" cy="27" r="6" {...isi} />
      <path d="M30 34 L70 44 L104 58" strokeWidth="4" fill="none" />
      <path d="M33 35 L30 47 L33 60" strokeWidth="3.5" fill="none" />
      <path d="M8 62h108" strokeWidth="1.5" opacity="0.6" />
      <path d="M44 22 l6 -6M52 24 l8 -6" strokeWidth="1.5" opacity="0.5" />
    </>
  ),
  matras: (
    <>
      <path d="M10 64 L80 64 L98 48 L28 48 Z" {...isi} />
      <path d="M24 60 L94 52M20 56 L90 50" strokeWidth="1" opacity="0.4" />
      <ellipse cx="104" cy="40" rx="8" ry="11" {...isi} />
      <path d="M104 40 m-3 0 a3 3 0 1 0 6 0 a5 5 0 1 0 -10 0" strokeWidth="1.2" fill="none" />
      <path d="M96 40 L98 48" />
    </>
  ),
  bangku: (
    <>
      <rect x="12" y="30" width="96" height="11" rx="5" {...isi} />
      <path d="M28 41 L22 70M28 41 L36 70M92 41 L86 70M92 41 L98 70" />
      <path d="M16 70h26M80 70h26" strokeWidth="3" />
    </>
  ),
  treadmill: (
    <>
      <rect x="8" y="56" width="90" height="11" rx="5.5" {...isi} />
      <circle cx="14" cy="61.5" r="3" />
      <circle cx="92" cy="61.5" r="3" />
      <path d="M20 56h66" strokeWidth="1" opacity="0.6" />
      <path d="M92 56 L100 20" strokeWidth="3" />
      <rect x="92" y="10" width="22" height="10" rx="2" {...isi} />
      <path d="M98 32 L72 34 L72 40" />
      <path d="M8 72h96" strokeWidth="1.5" opacity="0.6" />
    </>
  ),
  sepeda: (
    <>
      <path d="M20 74h28M74 74h30" strokeWidth="3" />
      <path d="M34 74 L50 30M50 50 L86 30M86 30 L92 74" />
      <circle cx="82" cy="58" r="14" {...isi} />
      <circle cx="82" cy="58" r="3" />
      <rect x="40" y="24" width="20" height="6" rx="3" {...isi} />
      <path d="M86 30 L88 20M82 20h16" strokeWidth="3" />
      <circle cx="56" cy="58" r="5" />
      <path d="M56 58 L62 68M59 68h6" />
    </>
  ),
  tali: (
    <>
      <rect x="12" y="14" width="9" height="28" rx="4.5" {...isi} />
      <rect x="99" y="14" width="9" height="28" rx="4.5" {...isi} />
      <path d="M16.5 42 C 18 92, 102 92, 103.5 42" strokeWidth="2" fill="none" />
    </>
  ),
  dayung: (
    <>
      <path d="M8 60h88" strokeWidth="4" />
      <path d="M12 60v12M90 60v12M6 72h12M84 72h12" />
      <circle cx="100" cy="46" r="14" {...isi} />
      <circle cx="100" cy="46" r="4" />
      <rect x="32" y="51" width="20" height="7" rx="3" {...isi} />
      <path d="M78 44 L86 58M74 46 L82 60" strokeWidth="2.5" />
      <path d="M96 44 L64 40" strokeWidth="1.5" />
      <path d="M62 34v12" strokeWidth="3.5" />
    </>
  ),
};

export function IlustrasiAlat({
  alat,
  className,
  judul,
}: {
  alat: string | null;
  className?: string;
  /** Teks alternatif; kosongkan kalau gambar hanya hiasan (nama alat sudah tertulis di dekatnya). */
  judul?: string;
}) {
  const gambar = (alat && GAMBAR[alat]) || GAMBAR.badan;
  return (
    <svg
      viewBox="0 0 120 80"
      className={cn("text-neon", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      role={judul ? "img" : undefined}
      aria-label={judul}
      aria-hidden={judul ? undefined : true}
    >
      {gambar}
    </svg>
  );
}
