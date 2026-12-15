"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Field } from "@/components/system/field";
import { PesanGalat, SystemPanel } from "@/components/system/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api";
import { useBuatUser } from "@/lib/queries";

// Batas sama dengan backend (schemas/auth.py).
const skema = z.object({
  nama: z.string().trim().min(1, { error: "Nama wajib diisi" }).max(100, { error: "Maksimal 100 karakter" }),
  email: z.email({ error: "Format email tidak valid" }),
  password: z.string().min(8, { error: "Minimal 8 karakter" }).max(128, { error: "Maksimal 128 karakter" }),
});
type Isi = z.infer<typeof skema>;

export function FormUser({ onTutup }: { onTutup: () => void }) {
  const form = useForm<Isi>({ resolver: zodResolver(skema), defaultValues: { nama: "", email: "", password: "" } });
  const { errors } = form.formState;
  const buat = useBuatUser();

  const kirim = (v: Isi) =>
    buat.mutate(v, {
      onSuccess: (u) => {
        form.reset();
        toast.success(`Akun ${u.nama} dibuat`, { description: "Berikan email dan password awalnya ke pengguna." });
        onTutup();
      },
      onError: (e) => {
        if (e instanceof ApiError && e.status === 409) form.setError("email", { message: e.message });
        else form.setError("root", { message: e.message });
      },
    });

  return (
    <SystemPanel judul="Tambah pengguna">
      <form onSubmit={form.handleSubmit(kirim)} className="space-y-4" noValidate autoComplete="off">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="user-nama" label="Nama" error={errors.nama?.message}>
            <Input id="user-nama" autoComplete="off" aria-invalid={!!errors.nama} {...form.register("nama")} />
          </Field>
          <Field id="user-email" label="Email" error={errors.email?.message}>
            <Input
              id="user-email"
              type="email"
              autoComplete="off"
              aria-invalid={!!errors.email}
              {...form.register("email")}
            />
          </Field>
          <Field id="user-password" label="Password awal" error={errors.password?.message} hint="Minimal 8 karakter">
            <Input
              id="user-password"
              type="password"
              autoComplete="new-password"
              aria-invalid={!!errors.password}
              {...form.register("password")}
            />
          </Field>
        </div>
        <PesanGalat>{errors.root?.message}</PesanGalat>
        <div className="flex gap-2">
          <Button type="submit" className="h-10 font-semibold" disabled={buat.isPending}>
            {buat.isPending ? "Membuat..." : "Buat akun"}
          </Button>
          <Button type="button" variant="ghost" className="h-10" onClick={onTutup}>
            Batal
          </Button>
        </div>
      </form>
    </SystemPanel>
  );
}
