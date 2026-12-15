import type { BentukKemasan } from "@/lib/toko";

/** Ilustrasi kemasan produk (digambar sendiri, bukan foto produk asli). */
export function Kemasan({ bentuk, warna, className }: { bentuk: BentukKemasan; warna: string; className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden>
      <ellipse cx="60" cy="109" rx="36" ry="4" fill="#000" opacity="0.35" />
      {bentuk === "toples" && (
        <>
          <rect x="34" y="14" width="52" height="16" rx="4" fill="#4a4a4a" />
          <path d="M40 18v8M48 18v8M56 18v8M64 18v8M72 18v8M80 18v8" stroke="#6a6a6a" strokeWidth="1.5" />
          <rect x="28" y="29" width="64" height="79" rx="9" fill="#e4e4e4" />
          <rect x="28" y="46" width="64" height="46" fill={warna} />
          <rect x="80" y="29" width="12" height="79" rx="6" fill="#000" opacity="0.12" />
        </>
      )}
      {bentuk === "pouch" && (
        <>
          <path d="M30 16h60l5 84q0 8-8 8H33q-8 0-8-8Z" fill={warna} />
          <path d="M30 16h60l.6 10H29.4Z" fill="#000" opacity="0.25" />
          <rect x="36" y="44" width="48" height="40" rx="4" fill="#f0f0f0" />
        </>
      )}
      {bentuk === "botol" && (
        <>
          <rect x="44" y="18" width="32" height="15" rx="3" fill="#f0f0f0" />
          <path d="M42 33h36q8 5 8 14v53q0 8-8 8H42q-8 0-8-8V47q0-9 8-14Z" fill="#8d8d8d" />
          <rect x="34" y="54" width="52" height="38" fill={warna} />
          <rect x="76" y="40" width="10" height="66" rx="5" fill="#000" opacity="0.14" />
        </>
      )}
      {bentuk === "shaker" && (
        <>
          <rect x="50" y="8" width="16" height="12" rx="3" fill="#4a4a4a" />
          <path d="M36 19h48l2 16H34Z" fill={warna} />
          <path d="M37 35h46l-5 67q-.5 6-7 6H49q-6.5 0-7-6Z" fill="#c6c6c6" opacity="0.85" />
          <path d="M66 52h12M66 64h11M66 76h10M66 88h9" stroke="#525252" strokeWidth="2" />
        </>
      )}
      {bentuk !== "shaker" && (
        // Ikon dumbbell di label.
        <g
          stroke={bentuk === "pouch" ? warna : "#fff"}
          strokeLinecap="round"
          fill="none"
          strokeWidth="4"
          transform={`translate(0 ${bentuk === "toples" ? 5 : bentuk === "botol" ? 9 : 0})`}
        >
          <path d="M50 64h20M50 57v14M70 57v14" />
        </g>
      )}
    </svg>
  );
}
