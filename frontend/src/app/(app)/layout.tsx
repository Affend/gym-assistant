import { NavAtas, NavBawah } from "@/components/app-shell";
import { OverlayHadiah } from "@/components/system/notifikasi";

/** Kerangka halaman setelah Awakening: navigasi + pop-up Level/Rank naik. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <NavAtas />
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 pt-6 pb-24 sm:pb-10">{children}</main>
      <NavBawah />
      <OverlayHadiah />
    </div>
  );
}
