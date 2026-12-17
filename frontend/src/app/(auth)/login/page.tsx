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

const skema = z.object({
  email: z.email({ error: "Format email tidak valid" }),
  password: z.string().min(1, { error: "Password wajib diisi" }),
});
type Masuk = z.infer<typeof skema>;

export default function LoginPage() {
  const form = useForm<Masuk>({
    resolver: zodResolver(skema),
    defaultValues: { email: "", password: "" },
  });
  const { errors } = form.formState;
  const qc = useQueryClient();
  const router = useRouter();

  const masuk = useMutation({
    mutationFn: (body: Masuk) => api<User>("/auth/login", { body }),
    onSuccess: (user) => {
      form.reset(); // halaman tetap tersimpan (Activity) — jangan sisakan password di form
      qc.clear(); // jangan sampai data akun sebelumnya terbawa
      qc.setQueryData(kunci.me, user);
      router.replace(user.sudah_awakening ? "/" : "/awakening");
    },
    onError: (e) => {
      form.setValue("password", "");
      form.setError("root", { message: e instanceof ApiError ? e.message : "Gagal masuk" });
    },
  });

  return (
    <SystemPanel judul="Akses Sistem">
      <MasukGoogle />
      <form onSubmit={form.handleSubmit((v) => masuk.mutate(v))} className="space-y-4" noValidate>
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
        <Field id="password" label="Password" error={errors.password?.message}>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            aria-invalid={!!errors.password}
            {...form.register("password")}
          />
        </Field>

        <PesanGalat>{errors.root?.message}</PesanGalat>

        <Button type="submit" className="h-10 w-full font-semibold" disabled={masuk.isPending}>
          {masuk.isPending ? "Memverifikasi..." : "Masuk"}
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-muted-foreground">
        Belum punya akun?{" "}
        <Link href="/register" className="text-neon underline-offset-4 hover:underline">
          Daftar
        </Link>
      </p>
    </SystemPanel>
  );
}
