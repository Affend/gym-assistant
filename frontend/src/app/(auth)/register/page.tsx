"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Field } from "@/components/system/field";
import { PesanGalat, SystemPanel } from "@/components/system/panel";
import { MasukGoogle } from "@/components/tombol-google";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, ApiError } from "@/lib/api";
import { kunci } from "@/lib/queries";
import type { User } from "@/lib/types";

// Batas sama dengan backend (schemas/auth.py).
const skema = z
  .object({
    nama: z.string().trim().min(1, { error: "Nama wajib diisi" }).max(100, { error: "Maksimal 100 karakter" }),
    email: z.email({ error: "Format email tidak valid" }),
    password: z
      .string()
      .min(8, { error: "Minimal 8 karakter" })
      .max(128, { error: "Maksimal 128 karakter" }),
    ulangi: z.string(),
  })
  .refine((v) => v.password === v.ulangi, { error: "Password tidak sama", path: ["ulangi"] });
type Daftar = z.infer<typeof skema>;

export default function RegisterPage() {
  const form = useForm<Daftar>({
    resolver: zodResolver(skema),
    defaultValues: { nama: "", email: "", password: "", ulangi: "" },
  });
  const { errors } = form.formState;
  const qc = useQueryClient();
  const router = useRouter();

  const daftar = useMutation({
    mutationFn: ({ nama, email, password }: Daftar) =>
      api<User>("/auth/register", { body: { nama, email, password } }),
    onSuccess: (user) => {
      form.reset(); // halaman tetap tersimpan (Activity) — jangan sisakan password di form
      qc.clear();
      qc.setQueryData(kunci.me, user);
      router.replace("/awakening");
    },
    onError: (e) => {
      const pesan = e instanceof ApiError ? e.message : "Gagal mendaftar";
      if (e instanceof ApiError && e.status === 409) form.setError("email", { message: pesan });
      else form.setError("root", { message: pesan });
    },
  });

  return (
    <SystemPanel judul="Registrasi Baru">
      <MasukGoogle />
      <form onSubmit={form.handleSubmit((v) => daftar.mutate(v))} className="space-y-4" noValidate>
        <Field id="nama" label="Nama panggilan" error={errors.nama?.message}>
          <Input id="nama" autoComplete="nickname" aria-invalid={!!errors.nama} {...form.register("nama")} />
        </Field>
        <Field id="email" label="Email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="kamu@contoh.com"
            aria-invalid={!!errors.email}
            {...form.register("email")}
          />
        </Field>
        <Field id="password" label="Password" error={errors.password?.message} hint="Minimal 8 karakter">
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            aria-invalid={!!errors.password}
            {...form.register("password")}
          />
        </Field>
        <Field id="ulangi" label="Ulangi password" error={errors.ulangi?.message}>
          <Input
            id="ulangi"
            type="password"
            autoComplete="new-password"
            aria-invalid={!!errors.ulangi}
            {...form.register("ulangi")}
          />
        </Field>

        <PesanGalat>{errors.root?.message}</PesanGalat>

        <Button type="submit" className="h-10 w-full font-semibold" disabled={daftar.isPending}>
          {daftar.isPending ? "Mendaftarkan..." : "Daftar & mulai kalibrasi"}
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-muted-foreground">
        Sudah punya akun?{" "}
        <Link href="/login" className="text-neon underline-offset-4 hover:underline">
          Masuk
        </Link>
      </p>
    </SystemPanel>
  );
}
