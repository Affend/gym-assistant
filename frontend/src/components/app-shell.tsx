"use client";

import { cn } from "cn";
import { CalendarDays, Dumbbell, LayoutDashboard, LogOut, ScrollText } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Button } from "@/components/ui/button";
import { keluar } from "@/lib/api";
import { useMe, useQuestBoard } from "@/lib/queries";

const MENU = [
  { href: "/", label: "Status", ikon: LayoutDashboard },
  { href: "/quest", label: "Quest", ikon: ScrollText },
  { href: "/latihan", label: "Latihan", ikon: Dumbbell },
  { href: "/jadwal", label: "Jadwal", ikon: CalendarDays },
] as const;

/** Titik penanda di menu Quest kalau ada quest aktif yang belum selesai. */
function useAdaQuestAktif() {
  const siap = useMe().data?.sudah_awakening === true; // jangan minta quest sebelum lolos gerbang
  const board = useQuestBoard(siap);
  return board.data?.some((q) => q.status === "aktif") ?? false;
}

export function NavAtas() {
  const path = usePathname();
  const adaQuest = useAdaQuestAktif();
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/75 backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between gap-4 px-4">
        <Link href="/" className="text-lg font-bold tracking-tight">
          <span className="text-neon text-glow">GYM</span>
          <span className="text-violet text-glow-violet">BOT</span>
        </Link>
        <nav className="hidden items-center gap-1 sm:flex" aria-label="Menu utama">
          {MENU.map((m) => {
            const aktif = path === m.href;
            return (
              <Link
                key={m.href}
                href={m.href}
                aria-current={aktif ? "page" : undefined}
                className={cn(
                  "relative rounded-md px-3 py-1.5 text-sm transition-colors",
                  aktif ? "bg-neon/10 text-neon" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {m.label}
                {m.href === "/quest" && adaQuest && (
                  <span className="absolute top-1 right-1 size-1.5 rounded-full bg-gold" />
                )}
              </Link>
            );
          })}
        </nav>
        <Button variant="ghost" size="sm" onClick={() => keluar()}>
          <LogOut /> <span className="hidden sm:inline">Keluar</span>
        </Button>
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
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:hidden"
    >
      <ul className="grid grid-cols-4">
        {MENU.map((m) => {
          const aktif = path === m.href;
          const Ikon = m.ikon;
          return (
            <li key={m.href}>
              <Link
                href={m.href}
                aria-current={aktif ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center gap-0.5 py-2 text-[11px]",
                  aktif ? "text-neon" : "text-muted-foreground",
                )}
              >
                <Ikon className={cn("size-5", aktif && "drop-shadow-[0_0_6px_var(--neon)]")} />
                {m.label}
                {m.href === "/quest" && adaQuest && (
                  <span className="absolute top-1.5 left-[calc(50%+8px)] size-1.5 rounded-full bg-gold" />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
