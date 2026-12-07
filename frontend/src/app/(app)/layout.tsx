import { NavAtas, NavBawah } from "@/components/app-shell";
import { AiBuddy } from "@/components/buddy/buddy";
import { OverlayHadiah } from "@/components/system/notifikasi";

/** Kerangka halaman setelah Awakening: navigasi, AI Buddy, dan pop-up Level/Rank naik. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <NavAtas />
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 pt-6 pb-28 md:pb-12">{children}</main>
      <NavBawah />
      <AiBuddy />
      <OverlayHadiah />
    </div>
  );
}
