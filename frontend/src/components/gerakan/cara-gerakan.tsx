"use client";

import { cn } from "cn";
import { AlertTriangle, ArrowUpRight, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

import { PeragaGerakan } from "@/components/gerakan/peraga";
import { buttonVariants } from "@/components/ui/button";
import { namaSplit } from "@/lib/format";
import { labelAlat, labelOtot, pecahTeknik } from "@/lib/gerakan";
import type { Gerakan } from "@/lib/types";

/** Jendela "cara melakukan" satu gerakan: peraga animasi + ringkasan teknik. Esc / klik luar menutup. */
export function DialogCaraGerakan({ g, onTutup }: { g: Gerakan; onTutup: () => void }) {
  const idJudul = useId();
  const tutup = useRef<HTMLButtonElement>(null);
  const teknik = g.teknik ? pecahTeknik(g.teknik) : null;
  // Disimpan di ref supaya efek di bawah hanya jalan sekali walau induknya render ulang.
  const onTutupRef = useRef(onTutup);
  useEffect(() => {
    onTutupRef.current = onTutup;
  });

  useEffect(() => {
    const sebelum = document.activeElement as HTMLElement | null;
    tutup.current?.focus();
    const tekan = (e: KeyboardEvent) => e.key === "Escape" && onTutupRef.current();
    window.addEventListener("keydown", tekan);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", tekan);
      document.body.style.overflow = overflow;
      sebelum?.focus?.();
    };
  }, []);

  // Portal ke <body>: panel induk bisa punya backdrop-filter/transform yang mengurung position: fixed.
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={idJudul}
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 sm:items-center sm:p-6"
      onClick={onTutup}
    >
      <div
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-lg border border-border bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="sys-label">
              {namaSplit(g.kategori)} · {labelAlat(g.alat)}
            </p>
            <h2 id={idJudul} className="mt-0.5 text-xl font-semibold tracking-tight">
              {g.nama}
            </h2>
            {g.otot.length > 0 && (
              <p className="mt-1 text-xs text-muted-foreground">
                Otot utama:{" "}
                {g.otot
                  .slice(0, 3)
                  .map((o) => labelOtot(o.otot).toLowerCase())
                  .join(", ")}
              </p>
            )}
          </div>
          <button
            ref={tutup}
            type="button"
            onClick={onTutup}
            className="grid size-9 shrink-0 place-items-center rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Tutup"
          >
            <X className="size-5" />
          </button>
        </header>

        <PeragaGerakan nama={g.nama} otot={g.otot} />

        {teknik && (
          <div className="mt-5 space-y-3 border-t border-border pt-4">
            <p className="text-sm leading-relaxed font-medium">{teknik.inti}</p>
            {teknik.langkah.length > 0 && (
              <ol className="space-y-2">
                {teknik.langkah.map((l, i) => (
                  <li key={l} className="flex gap-2.5 text-sm leading-relaxed text-foreground/90">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-sm bg-muted text-[11px] font-semibold tabular-nums">
                      {i + 1}
                    </span>
                    {l}
                  </li>
                ))}
              </ol>
            )}
            {teknik.kesalahan.length > 0 && (
              <div className="border-l-2 border-gold bg-gold/8 px-3 py-2.5">
                <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-gold">
                  <AlertTriangle className="size-3.5" /> Hindari
                </p>
                <p className="text-sm text-foreground/90">{teknik.kesalahan.join(" · ")}</p>
              </div>
            )}
          </div>
        )}

        <Link
          href={`/gerakan?g=${g.id}`}
          className={cn(buttonVariants({ variant: "secondary" }), "mt-5 w-full")}
          onClick={onTutup}
        >
          Buka di katalog <ArrowUpRight />
        </Link>
      </div>
    </div>,
    document.body,
  );
}
