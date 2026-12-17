"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { PesanGalat } from "@/components/system/panel";
import { Button } from "@/components/ui/button";
import { useOpsiMasuk } from "@/lib/queries";

/** Pesan untuk `?google=...` yang dikirim backend setelah kembali dari Google (routers/auth.py). */
export const PESAN_GOOGLE: Record<string, string> = {
  dibatalkan: "Masuk dengan Google dibatalkan.",
  kedaluwarsa: "Permintaan sudah kedaluwarsa. Coba tekan tombol Google sekali lagi.",
  gagal: "Google tidak bisa dihubungi. Coba lagi sebentar lagi.",
  email_belum_verifikasi: "Email di akun Google itu belum diverifikasi.",
  pakai_password: "Akun ini harus masuk dengan password dulu. Setelah itu sambungkan Google di Profil.",
  sudah_dipakai: "Akun sudah tersambung ke akun Google lain.",
  email_beda: "Email akun Google harus sama dengan email akun ini.",
  terlalu_sering: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi.",
  nonaktif: "Masuk dengan Google belum diaktifkan.",
};

export function LogoGoogle() {
  return (
    <svg viewBox="0 0 48 48" className="size-4.5" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24s.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function Galat() {
  const kode = useSearchParams().get("google");
  return <PesanGalat>{kode && (PESAN_GOOGLE[kode] ?? PESAN_GOOGLE.gagal)}</PesanGalat>;
}

/** Tombol "Lanjutkan dengan Google" + pemisah. Tidak tampil kalau Google belum dikonfigurasi di backend. */
export function MasukGoogle() {
  const aktif = useOpsiMasuk().data?.google;
  return (
    <div className="mb-4 space-y-4 empty:hidden">
      <Suspense>
        <Galat />
      </Suspense>
      {aktif && (
        <>
          {/* <a> biasa, bukan <Link>/fetch: alurnya pindah halaman penuh ke situs Google. */}
          <Button asChild variant="outline" className="h-10 w-full font-semibold">
            <a href="/api/auth/google">
              <LogoGoogle /> Lanjutkan dengan Google
            </a>
          </Button>
          <p className="flex items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
            atau pakai email
          </p>
        </>
      )}
    </div>
  );
}
