import { Dumbbell, MessageCircleHeart, ScrollText, TrendingUp } from "lucide-react";
import Link from "next/link";

import { Logo } from "@/components/brand";

const FITUR = [
  { ikon: TrendingUp, judul: "Leveling & Rank", isi: "Setiap set jadi XP. Naik level, tembus Ujian Rank." },
  { ikon: ScrollText, judul: "Quest harian", isi: "Misi latihan yang disesuaikan jadwal dan rank-mu." },
  { ikon: MessageCircleHeart, judul: "AI Buddy", isi: "Teman ngobrol soal latihan & nutrisi, di setiap halaman." },
  { ikon: Dumbbell, judul: "Workout logger", isi: "Catat rep, beban, dan durasi dalam hitungan detik." },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto grid w-full max-w-5xl flex-1 items-center gap-10 px-4 py-12 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
      <div className="space-y-6 text-center lg:text-left">
        <Logo ukuran="lg" />
        <div className="space-y-2">
          <p className="sys-label">Sistem Leveling Latihan</p>
          <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            Latihan terasa seperti <span className="text-neon">naik level</span>.
          </h1>
          <p className="text-muted-foreground">Setiap repetisi tercatat. Setiap hari dihitung.</p>
        </div>
        <ul className="hidden gap-3 sm:grid sm:grid-cols-2">
          {FITUR.map(({ ikon: Ikon, judul, isi }) => (
            <li key={judul} className="kartu-aksi flex gap-3 p-3.5 text-left">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-neon/12 text-neon">
                <Ikon className="size-4.5" />
              </span>
              <span>
                <span className="block text-sm font-semibold">{judul}</span>
                <span className="block text-xs text-muted-foreground">{isi}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mx-auto w-full max-w-sm">
        {children}
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Dengan masuk atau mendaftar, kamu menyetujui{" "}
          <Link href="/privasi" className="underline underline-offset-4 hover:text-foreground">
            Kebijakan Privasi
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
