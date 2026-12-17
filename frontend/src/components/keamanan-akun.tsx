"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { toast } from "sonner";

import { Field } from "@/components/system/field";
import { PesanGalat, SystemPanel } from "@/components/system/panel";
import { LogoGoogle, PESAN_GOOGLE } from "@/components/tombol-google";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, keluar } from "@/lib/api";
import { kunci, useOpsiMasuk } from "@/lib/queries";
import type { User } from "@/lib/types";

/** Hasil kembali dari Google (`?google=...`), ditampilkan sekali lalu dibuang dari alamat. */
function KabarGoogle() {
  const kode = useSearchParams().get("google");
  const router = useRouter();
  useEffect(() => {
    if (!kode) return;
    if (kode === "tersambung") toast.success("Google tersambung. Sekarang bisa masuk lewat Google juga.");
    else if (kode === "password_dihapus")
      toast.warning("Kamu masuk lewat Google, jadi password lama dinonaktifkan. Buat yang baru di Keamanan Akun.", {
        duration: 12_000,
      });
    else toast.error(PESAN_GOOGLE[kode] ?? PESAN_GOOGLE.gagal);
    router.replace(window.location.pathname, { scroll: false });
  }, [kode, router]);
  return null;
}

function FormPassword({ me, onSelesai }: { me: User; onSelesai: () => void }) {
  const qc = useQueryClient();
  const [galat, setGalat] = useState<string>();
  const simpan = useMutation({
    mutationFn: (body: { password_lama?: string; password_baru: string }) => api<User>("/auth/password", { body }),
    onSuccess: (user) => {
      qc.setQueryData(kunci.me, user);
      toast.success("Password disimpan. Perangkat lain otomatis keluar.");
      onSelesai();
    },
    onError: (e) => setGalat(e.message),
  });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const isi = new FormData(e.currentTarget);
        const baru = String(isi.get("baru"));
        if (baru.length < 8) return setGalat("Password baru minimal 8 karakter");
        if (baru !== isi.get("ulangi")) return setGalat("Password baru tidak sama");
        setGalat(undefined);
        simpan.mutate({ password_baru: baru, password_lama: me.punya_password ? String(isi.get("lama")) : undefined });
      }}
    >
      {/* Untuk pengelola password di browser. */}
      <input type="text" name="username" autoComplete="username" value={me.email} readOnly hidden />
      {me.punya_password && (
        <Field id="pw-lama" label="Password lama">
          <Input id="pw-lama" name="lama" type="password" autoComplete="current-password" maxLength={128} required />
        </Field>
      )}
      <Field id="pw-baru" label="Password baru" hint="Minimal 8 karakter">
        <Input id="pw-baru" name="baru" type="password" autoComplete="new-password" maxLength={128} required />
      </Field>
      <Field id="pw-ulangi" label="Ulangi password baru">
        <Input id="pw-ulangi" name="ulangi" type="password" autoComplete="new-password" maxLength={128} required />
      </Field>
      <PesanGalat>{galat}</PesanGalat>
      <div className="flex gap-2">
        <Button type="submit" disabled={simpan.isPending}>
          {simpan.isPending ? "Menyimpan..." : "Simpan password"}
        </Button>
        <Button type="button" variant="ghost" onClick={onSelesai}>
          Batal
        </Button>
      </div>
    </form>
  );
}

function Baris({ judul, isi, children }: { judul: string; isi: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1 basis-48">
        <p className="text-sm font-medium">{judul}</p>
        <p className="text-xs text-muted-foreground">{isi}</p>
      </div>
      {children}
    </div>
  );
}

/** Cara masuk (password & Google) dan keluar dari semua perangkat. */
export function KeamananAkun({ me }: { me: User }) {
  const [ubah, setUbah] = useState(false);
  const [yakin, setYakin] = useState(false);
  const googleAktif = useOpsiMasuk().data?.google;
  const keluarSemua = useMutation({
    mutationFn: () => api("/auth/keluar-semua", { method: "POST" }),
    onSuccess: () => keluar(),
    onError: (e) => toast.error(e.message),
  });

  return (
    <SystemPanel judul="Keamanan Akun">
      <Suspense>
        <KabarGoogle />
      </Suspense>
      {ubah ? (
        <FormPassword me={me} onSelesai={() => setUbah(false)} />
      ) : (
        <div className="divide-y divide-border">
          <Baris
            judul="Password"
            isi={me.punya_password ? "Ganti kalau ada yang mungkin mengetahuinya." : "Belum ada; kamu masuk lewat Google."}
          >
            <Button size="sm" variant="outline" onClick={() => setUbah(true)}>
              {me.punya_password ? "Ganti password" : "Buat password"}
            </Button>
          </Baris>
          {(googleAktif || me.google_tersambung) && (
            <Baris
              judul="Google"
              isi={me.google_tersambung ? "Tersambung. Bisa masuk lewat Google." : `Pakai akun Google ${me.email}.`}
            >
              {!me.google_tersambung && (
                <Button asChild size="sm" variant="outline">
                  <a href="/api/auth/google?sambung=true">
                    <LogoGoogle /> Sambungkan
                  </a>
                </Button>
              )}
            </Baris>
          )}
          <Baris judul="Semua perangkat" isi="Pakai kalau HP hilang atau lupa keluar di perangkat orang lain.">
            <Button
              size="sm"
              variant={yakin ? "destructive" : "outline"}
              disabled={keluarSemua.isPending}
              onClick={() => (yakin ? keluarSemua.mutate() : setYakin(true))}
              onBlur={() => setYakin(false)}
            >
              {yakin ? "Ya, keluarkan semua" : "Keluar semua"}
            </Button>
          </Baris>
        </div>
      )}
    </SystemPanel>
  );
}
