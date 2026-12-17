import Link from "next/link";

import { Logo } from "@/components/brand";
import { Button } from "@/components/ui/button";

/** Halaman yang bisa dibuka siapa saja tanpa login (lihat HALAMAN_PUBLIK di src/proxy.ts). */
export default function PublikLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col pt-[env(safe-area-inset-top)]">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4">
          <Link href="/beranda" aria-label="Gym Assistant, halaman depan">
            <Logo />
          </Link>
          <Button asChild variant="outline" className="h-10 px-4 font-semibold">
            <Link href="/login">Masuk</Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4">{children}</main>
      <footer className="border-t border-border pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted-foreground">
          <p>Gym Assistant</p>
          <nav className="flex gap-5" aria-label="Tautan bawah">
            <Link href="/beranda" className="py-1 hover:text-foreground">
              Beranda
            </Link>
            <Link href="/privasi" className="py-1 hover:text-foreground">
              Kebijakan Privasi
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
