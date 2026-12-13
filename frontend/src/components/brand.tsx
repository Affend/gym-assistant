"use client";

import { cn } from "cn";

/** Lambang Gym Assistant: segi enam biru datar dengan dumbel putih di tengah. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("size-8", className)} aria-hidden>
      <path
        d="M20 2.5 35.2 11.25v17.5L20 37.5 4.8 28.75v-17.5Z"
        fill="var(--primary)"
        stroke="var(--primary)"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <g fill="var(--primary-foreground)">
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
      <LogoMark className={u.mark} />
      <span className={cn("font-semibold tracking-tight", u.teks)}>
        Gym <span className="text-neon">Assistant</span>
      </span>
    </span>
  );
}
