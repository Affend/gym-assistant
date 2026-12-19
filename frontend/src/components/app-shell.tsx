"use client";

import { cn } from "cn";
import { BookOpen, CalendarDays, Crown, Dumbbell, Flame, LayoutDashboard, LogOut, ScrollText, ShieldUser, ShoppingBag } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Logo } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { keluar } from "@/lib/api";
import { useLangganan, useMe, useQuestBoard, useStatus } from "@/lib/queries";

const MENU = [
  { href: "/", label: "Status", ikon: LayoutDashboard },
  { href: "/quest", label: "Quest", ikon: ScrollText },
  { href: "/latihan", label: "Latihan", ikon: Dumbbell },
  { href: "/gerakan", label: "Gerakan", ikon: BookOpen },
  { href: "/jadwal", label: "Jadwal", ikon: CalendarDays },
  { href: "/toko", label: "Toko", ikon: ShoppingBag },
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
    <span className={cn("absolute size-1.5 rounded-full bg-gold", className)} />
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
        "tekan flex items-center gap-2 rounded-full border bg-card py-1 pr-3 pl-1 hover:border-muted-foreground",
        aktif ? "border-foreground" : "border-border",
      )}
      aria-label={`Profil ${me.nama}${status ? `, Level ${status.level}, Rank ${status.rank}` : ""}`}
    >
      <span className="grid size-7 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
        {me.nama.charAt(0).toUpperCase()}
      </span>
      {status && (
        <span className="sys-text flex items-center gap-2 text-xs whitespace-nowrap">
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

/** Hanya tampil untuk akun admin. Hak aksesnya tetap dicek backend di tiap permintaan. */
function TautanAdmin() {
  if (!useMe().data?.is_admin) return null;
  return (
    <Button asChild variant="ghost" size="icon-sm">
      <Link href="/admin" aria-label="Halaman admin" title="Admin">
        <ShieldUser />
      </Link>
    </Button>
  );
}

/** Tombol mahkota ke halaman Premium; emas kalau sudah berlangganan. */
function TautanPremium() {
  const siap = useSiap();
  const paket = useLangganan(siap).data?.paket;
  const aktif = usePathname() === "/premium";
  if (!siap) return null;
  return (
    <Button asChild variant="ghost" size="icon-sm" className={cn(aktif && "bg-muted")}>
      <Link href="/premium" aria-label="Premium" title="Premium">
        <Crown className={paket && paket !== "gratis" ? "text-gold" : undefined} />
      </Link>
    </Button>
  );
}

export function NavAtas() {
  const path = usePathname();
  const adaQuest = useAdaQuestAktif();
  return (
    <header className="kaca sticky top-0 z-30 border-b border-border pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between gap-2 px-4 lg:gap-4">
        <Link href="/" aria-label="Gym Assistant — halaman Status" className="shrink-0 whitespace-nowrap">
          <Logo ukuran="sm" className="sm:hidden" />
          <Logo className="hidden sm:inline-flex" />
        </Link>
        <nav className="hidden items-center gap-0.5 md:flex" aria-label="Menu utama">
          {MENU.map((m) => {
            const aktif = path === m.href;
            return (
              <Link
                key={m.href}
                href={m.href}
                aria-current={aktif ? "page" : undefined}
                className={cn(
                  "tekan relative flex items-center rounded-full px-2.5 py-1.5 text-sm lg:px-3",
                  aktif ? "text-foreground" : "text-muted-foreground hover:bg-white/6 hover:text-foreground",
                )}
              >
                {aktif && (
                  // Tanpa animasi geser: isi header bertambah setelah data user masuk, dan penanda bisa meleset.
                  <span className="absolute inset-0 rounded-full bg-white/10" />
                )}
                <span className="relative font-medium">{m.label}</span>
                {m.href === "/quest" && adaQuest && <TitikQuest className="top-1 right-1.5" />}
              </Link>
            );
          })}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <TautanAdmin />
          <TautanPremium />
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
      className="kaca fixed inset-x-0 bottom-0 z-30 border-t border-border pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid grid-cols-6">
        {MENU.map((m) => {
          const aktif = path === m.href;
          const Ikon = m.ikon;
          return (
            <li key={m.href}>
              <Link
                href={m.href}
                aria-current={aktif ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center gap-1 pt-2 pb-1.5 text-[10.5px] font-medium transition-colors duration-300",
                  aktif ? "text-neon" : "text-muted-foreground",
                )}
              >
                <span className="tekan relative grid h-8 w-14 place-items-center">
                  {aktif && (
                    <motion.span
                      layoutId="menu-aktif-bawah"
                      className="absolute inset-0 rounded-full bg-primary/18"
                      transition={{ type: "spring", stiffness: 380, damping: 32, mass: 0.8 }}
                    />
                  )}
                  <Ikon className="relative size-5" strokeWidth={aktif ? 2.3 : 1.9} />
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
