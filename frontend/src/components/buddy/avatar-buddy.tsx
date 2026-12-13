"use client";

import { cn } from "cn";

/**
 * Wajah Buddy: kepala bulat biru, mata berkedip, senyum.
 * `mikir` = mata melirik ke atas dan kepala sedikit mengambang (sedang menyusun jawaban).
 */
export function AvatarBuddy({ className, mikir = false }: { className?: string; mikir?: boolean }) {
  return (
    <span
      className={cn("relative inline-grid shrink-0 place-items-center", mikir && "buddy-mengambang", className)}
      aria-hidden
    >
      <svg viewBox="0 0 40 40" className="size-full">
        {/* antena kecil */}
        <line x1="20" y1="3.5" x2="20" y2="8" stroke="var(--neon)" strokeWidth="2" strokeLinecap="round" />
        <circle cx="20" cy="3" r="2" fill="var(--gold)" className="buddy-antena" />
        <rect x="4" y="8" width="32" height="28" rx="11" fill="var(--neon)" />
        <rect x="8" y="12.5" width="24" height="17" rx="8" fill="#161616" />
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
