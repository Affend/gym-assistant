"use client";

import { cn } from "cn";
import { BookOpen, CalendarDays, Dumbbell, Flame, LayoutDashboard, LogOut, ScrollText } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Logo } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { keluar } from "@/lib/api";
import { useMe, useQuestBoard, useStatus } from "@/lib/queries";

const MENU = [
  { href: "/", label: "Status", ikon: LayoutDashboard },
  { href: "/quest", label: "Quest", ikon: ScrollText },
  { href: "/latihan", label: "Latihan", ikon: Dumbbell },
  { href: "/gerakan", label: "Gerakan", ikon: BookOpen },
  { href: "/jadwal", label: "Jadwal", ikon: CalendarDays },
] as const;

/** Jangan minta data user sebelum lolos gerbang Awakening. */
function useSiap() {
  return useMe().data?.sudah_awakening === true;
}

/** Titik penanda di menu Quest kalau ada quest aktif yang belum selesai. */
function useAdaQuestAktif() {
  const board = useQuestBoard(useSiap());
  return board.data?.some((q) => q.status === "aktif") ?? false;
}

function TitikQuest({ className }: { className?: string }) {
  return (
    <span className={cn("absolute size-1.5 rounded-full bg-gold shadow-[0_0_6px_var(--gold)]", className)} />
  );
}

/** Chip kecil di pojok kanan atas: inisial, level, rank, dan streak. Diklik → halaman Profil. */
function ChipUser() {
  const me = useMe().data;
  const status = useStatus(useSiap()).data;
  const aktif = usePathname() === "/profil";
  if (!me) return null;
  return (
    <Link
      href="/profil"
      aria-current={aktif ? "page" : undefined}
      className={cn(
        "flex items-center gap-2 rounded-full border bg-card/60 py-1 pr-3 pl-1 transition-colors hover:border-neon/40",
        aktif ? "border-neon/60 shadow-[0_0_14px_-4px_var(--neon)]" : "border-border",
      )}
      aria-label={`Profil ${me.nama}${status ? `, Level ${status.level}, Rank ${status.rank}` : ""}`}
    >
      <span className="grid size-7 place-items-center rounded-full bg-linear-to-br from-neon to-violet text-xs font-bold text-primary-foreground">
        {me.nama.charAt(0).toUpperCase()}
      </span>
      {status && (
        <span className="sys-text flex items-center gap-2 text-xs">
          <span>
            Lv <span className="font-semibold text-foreground">{status.level}</span>
          </span>
          <span className="text-neon">{status.rank}</span>
          {status.streak_hari > 0 && (
            <span className="flex items-center gap-0.5 text-gold">
              <Flame className="size-3.5" />
              {status.streak_hari}
            </span>
          )}
        </span>
      )}
    </Link>
  );
}

export function NavAtas() {
  const path = usePathname();
  const adaQuest = useAdaQuestAktif();
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between gap-4 px-4">
        <Link href="/" aria-label="Gym Assistant — halaman Status">
          <Logo ukuran="sm" className="sm:hidden" />
          <Logo className="hidden sm:inline-flex" />
        </Link>
        <nav className="hidden items-center gap-1 rounded-full border border-border bg-card/50 p-1 md:flex" aria-label="Menu utama">
          {MENU.map((m) => {
            const aktif = path === m.href;
            const Ikon = m.ikon;
            return (
              <Link
                key={m.href}
                href={m.href}
                aria-current={aktif ? "page" : undefined}
                className={cn(
                  "relative flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm transition-colors",
                  aktif ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {aktif && (
                  <motion.span
                    layoutId="menu-aktif-atas"
                    className="absolute inset-0 rounded-full bg-linear-to-r from-neon to-violet shadow-[0_0_18px_-4px_var(--neon)]"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <Ikon className="relative size-4" />
                <span className="relative font-medium">{m.label}</span>
                {m.href === "/quest" && adaQuest && <TitikQuest className="top-1 right-1.5" />}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2">
          <ChipUser />
          <Button variant="ghost" size="icon-sm" aria-label="Keluar" onClick={() => keluar()}>
            <LogOut />
          </Button>
        </div>
      </div>
    </header>
  );
}

export function NavBawah() {
  const path = usePathname();
  const adaQuest = useAdaQuestAktif();
  return (
    <nav
      aria-label="Menu utama"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <ul className="grid grid-cols-5">
        {MENU.map((m) => {
          const aktif = path === m.href;
          const Ikon = m.ikon;
          return (
            <li key={m.href}>
              <Link
                href={m.href}
                aria-current={aktif ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] font-medium transition-colors",
                  aktif ? "text-neon" : "text-muted-foreground",
                )}
              >
                {aktif && (
                  <motion.span
                    layoutId="menu-aktif-bawah"
                    className="absolute top-0 h-0.5 w-10 rounded-full bg-linear-to-r from-neon to-violet shadow-[0_0_10px_var(--neon)]"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <span className={cn("grid h-7 w-11 place-items-center rounded-full transition-colors", aktif && "bg-neon/12")}>
                  <Ikon className={cn("size-5", aktif && "drop-shadow-[0_0_6px_var(--neon)]")} />
                </span>
                {m.label}
                {m.href === "/quest" && adaQuest && <TitikQuest className="top-2.5 left-[calc(50%+10px)]" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
