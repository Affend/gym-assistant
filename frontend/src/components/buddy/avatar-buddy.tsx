"use client";

import { cn } from "cn";
import { useId } from "react";

/**
 * Wajah Buddy: kepala bulat bergradien neon → ungu, mata berkedip, senyum.
 * `mikir` = mata melirik ke atas dan kepala sedikit mengambang (sedang menyusun jawaban).
 */
export function AvatarBuddy({ className, mikir = false }: { className?: string; mikir?: boolean }) {
  const id = useId(); // id gradien unik per avatar (avatar bisa muncul beberapa kali di halaman)
  return (
    <span
      className={cn("relative inline-grid shrink-0 place-items-center", mikir && "buddy-mengambang", className)}
      aria-hidden
    >
      <svg viewBox="0 0 40 40" className="size-full drop-shadow-[0_0_10px_oklch(0.82_0.14_212/45%)]">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--neon)" />
            <stop offset="100%" stopColor="var(--violet)" />
          </linearGradient>
        </defs>
        {/* antena kecil */}
        <line x1="20" y1="3.5" x2="20" y2="8" stroke={`url(#${id})`} strokeWidth="2" strokeLinecap="round" />
        <circle cx="20" cy="3" r="2" fill="var(--gold)" className="buddy-antena" />
        <rect x="4" y="8" width="32" height="28" rx="11" fill={`url(#${id})`} />
        <rect x="8" y="12.5" width="24" height="17" rx="8" fill="oklch(0.16 0.04 268)" />
        <g transform={mikir ? "translate(0 -1.5)" : undefined}>
          <g className="buddy-mata">
            <ellipse cx="15" cy="20" rx="2.4" ry="3" fill="var(--neon)" />
            <ellipse cx="25" cy="20" rx="2.4" ry="3" fill="var(--neon)" />
          </g>
        </g>
        <path
          d={mikir ? "M17 25.5 h6" : "M16 24.5 q4 3.2 8 0"}
          stroke="var(--neon)"
          strokeWidth="1.8"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    </span>
  );
}
