import { Camera, Dumbbell, MessageCircleHeart, PersonStanding, ScrollText, TrendingUp } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PeragaGerakan } from "@/components/gerakan/peraga";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: { absolute: "Gym Assistant: asisten latihan dengan sistem leveling" },
  description:
    "Catat latihan, ikuti quest harian, pelajari 52 gerakan lewat peraga, dan tanya AI Buddy. Setiap set menambah XP.",
};

const FITUR = [
  { ikon: TrendingUp, judul: "Leveling & rank", isi: "Setiap set yang dicatat jadi XP. Naik level, lalu lulus Ujian Rank." },
  { ikon: ScrollText, judul: "Quest harian", isi: "Tugas latihan tiap hari, menyesuaikan jadwal program dan rank kamu." },
  { ikon: PersonStanding, judul: "52 peraga gerakan", isi: "Cara melakukan tiap gerakan dalam 2D dan 3D, lengkap dengan otot yang bekerja." },
  { ikon: Camera, judul: "Cek form pakai kamera", isi: "Hitung rep dan koreksi posisi. Video diproses di perangkatmu, tidak dikirim ke server." },
  { ikon: MessageCircleHeart, judul: "AI Buddy", isi: "Tanya soal latihan dan nutrisi. Jawabannya menyesuaikan profil dan programmu." },
  { ikon: Dumbbell, judul: "Catatan latihan", isi: "Simpan rep, beban, dan durasi, lalu lihat perkembanganmu." },
];

const LANGKAH = [
  { judul: "Buat akun", isi: "Pakai email atau akun Google." },
  { judul: "Isi profil tubuh", isi: "Tinggi, berat, dan tujuanmu dipakai untuk menghitung target serta menyarankan program." },
  { judul: "Mulai latihan", isi: "Ikuti jadwal, catat set, dan kumpulkan XP." },
];

export default function BerandaPage() {
  return (
    <>
      <section className="grid items-center gap-10 py-12 lg:grid-cols-2 lg:gap-16 lg:py-20">
        <div className="space-y-6 text-center lg:text-left">
          <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl">
            Latihan terasa seperti <span className="text-neon">naik level</span>.
          </h1>
          <p className="text-lg text-pretty text-muted-foreground">
            Gym Assistant membantu kamu menyusun jadwal, mencatat latihan, dan belajar gerakan yang benar. Setiap set
            yang selesai menambah XP.
          </p>
          <div className="flex flex-wrap justify-center gap-3 lg:justify-start">
            <Button asChild className="h-11 px-6 text-base font-semibold">
              <Link href="/register">Daftar gratis</Link>
            </Button>
            <Button asChild variant="outline" className="h-11 px-6 text-base font-semibold">
              <Link href="/login">Sudah punya akun</Link>
            </Button>
          </div>
        </div>
        <div className="sys-panel mx-auto w-full max-w-md p-4">
          <PeragaGerakan
            nama="Squat"
            otot={[
              { otot: "paha_depan", persen: 45 },
              { otot: "bokong", persen: 30 },
              { otot: "paha_belakang", persen: 10 },
            ]}
          />
        </div>
      </section>

      <section className="border-t border-border py-12">
        <h2 className="text-2xl font-bold tracking-tight">Yang bisa kamu lakukan</h2>
        <ul className="mt-6 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
          {FITUR.map(({ ikon: Ikon, judul, isi }) => (
            <li key={judul} className="flex gap-3">
              <Ikon className="mt-0.5 size-5 shrink-0 text-neon" aria-hidden />
              <div>
                <h3 className="font-semibold">{judul}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{isi}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-t border-border py-12">
        <h2 className="text-2xl font-bold tracking-tight">Cara mulai</h2>
        <ol className="mt-6 grid gap-6 sm:grid-cols-3">
          {LANGKAH.map((l, i) => (
            <li key={l.judul}>
              <p className="sys-text text-sm text-neon">{i + 1}</p>
              <h3 className="mt-1 font-semibold">{l.judul}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{l.isi}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-3 border-t border-border py-12 text-sm text-muted-foreground">
        <h2 className="text-2xl font-bold tracking-tight text-foreground">Data kamu</h2>
        <p className="max-w-2xl">
          Kalau masuk dengan Google, kami hanya menerima nama, alamat email, dan ID akun Google, dan hanya memakainya
          untuk membuat serta membuka akunmu. Data tubuh dan catatan latihan dipakai untuk menghitung target dan
          perkembanganmu. Selengkapnya ada di{" "}
          <Link href="/privasi" className="text-neon underline underline-offset-4">
            Kebijakan Privasi
          </Link>
          .
        </p>
        <p className="max-w-2xl">
          Panduan di aplikasi ini bersifat umum dan tidak menggantikan dokter atau pelatih. Kalau punya cedera atau
          penyakit, konsultasikan dulu sebelum mulai berlatih.
        </p>
      </section>
    </>
  );
}
