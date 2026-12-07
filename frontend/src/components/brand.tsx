"use client";

import { cn } from "cn";
import { useId } from "react";

/** Lambang Gym Assistant: segi enam bergradien dengan dumbel di tengah. */
export function LogoMark({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 40 40" className={cn("size-8", className)} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--neon)" />
          <stop offset="100%" stopColor="var(--violet)" />
        </linearGradient>
      </defs>
      <path
        d="M20 2.5 35.2 11.25v17.5L20 37.5 4.8 28.75v-17.5Z"
        fill="oklch(0.16 0.04 268)"
        stroke={`url(#${id})`}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <g fill={`url(#${id})`}>
        <rect x="9.5" y="15" width="3.5" height="10" rx="1.2" />
        <rect x="13.5" y="16.75" width="2.5" height="6.5" rx="1" />
        <rect x="15.5" y="18.75" width="9" height="2.5" rx="1" />
        <rect x="24" y="16.75" width="2.5" height="6.5" rx="1" />
        <rect x="27" y="15" width="3.5" height="10" rx="1.2" />
      </g>
    </svg>
  );
}

const UKURAN = {
  sm: { mark: "size-7", teks: "text-base" },
  md: { mark: "size-8", teks: "text-lg" },
  lg: { mark: "size-12", teks: "text-3xl sm:text-4xl" },
};

export function Logo({ ukuran = "md", className }: { ukuran?: keyof typeof UKURAN; className?: string }) {
  const u = UKURAN[ukuran];
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className={cn(u.mark, "drop-shadow-[0_0_12px_oklch(0.82_0.14_212/45%)]")} />
      <span className={cn("font-bold tracking-tight", u.teks)}>
        Gym <span className="text-gradient">Assistant</span>
      </span>
    </span>
  );
}
