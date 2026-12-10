"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { cn } from "cn";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { Field } from "@/components/system/field";
import { PesanGalat, TeksSistem } from "@/components/system/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Aktivitas } from "@/lib/types";

export const PILIHAN_AKTIVITAS: { nilai: Aktivitas; label: string; ket: string }[] = [
  { nilai: "sedentari", label: "Sedentari", ket: "hampir tidak olahraga" },
  { nilai: "ringan", label: "Ringan", ket: "olahraga 1–3x/minggu" },
  { nilai: "sedang", label: "Sedang", ket: "olahraga 3–5x/minggu" },
  { nilai: "aktif", label: "Aktif", ket: "olahraga 6–7x/minggu" },
  { nilai: "sangat_aktif", label: "Sangat aktif", ket: "latihan berat tiap hari / kerja fisik" },
];

function usia(iso: string): number {
  const [th, bl, tg] = iso.split("-").map(Number);
  const kini = new Date();
  const belumUltah =
    kini.getMonth() + 1 < bl || (kini.getMonth() + 1 === bl && kini.getDate() < tg);
  return kini.getFullYear() - th - (belumUltah ? 1 : 0);
}

// Batas sama dengan backend (schemas/profile.py).
const skema = z.object({
  jenis_kelamin: z.enum(["pria", "wanita"], { error: "Pilih salah satu" }),
  tanggal_lahir: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Isi tanggal lahir" })
    .refine((v) => {
      const u = usia(v);
      return u >= 13 && u <= 100;
    }, { error: "Usia harus 13–100 tahun" }),
  tinggi_cm: z
    .number({ error: "Isi tinggi badan" })
    .min(100, { error: "Minimal 100 cm" })
    .max(250, { error: "Maksimal 250 cm" }),
  berat_kg: z
    .number({ error: "Isi berat badan" })
    .min(30, { error: "Minimal 30 kg" })
    .max(300, { error: "Maksimal 300 kg" }),
  aktivitas: z.enum(
    PILIHAN_AKTIVITAS.map((a) => a.nilai) as [Aktivitas, ...Aktivitas[]],
    { error: "Pilih tingkat aktivitas" },
  ),
});
export type DataTubuh = z.infer<typeof skema>;

export function LangkahTubuh({
  awal,
  onLanjut,
  ubah,
}: {
  awal: DataTubuh | null;
  onLanjut: (data: DataTubuh) => void;
  /** Dipakai di halaman Profil: tanpa teks Sistem & kolom berat (berat dicatat lewat "Catat berat"). */
  ubah?: { menyimpan: boolean; galat?: string; onBatal: () => void };
}) {
  const form = useForm<DataTubuh>({
    resolver: zodResolver(skema),
    defaultValues: awal ?? { tanggal_lahir: "" },
  });
  const { errors } = form.formState;

  return (
    <form onSubmit={form.handleSubmit(onLanjut)} className="space-y-5" noValidate>
      {!ubah && (
        <TeksSistem
          baris={[
            "Memindai tubuh...",
            "Data ini dipakai untuk menghitung kebutuhan kalori dan protein harianmu.",
          ]}
        />
      )}

      <Field id="jenis_kelamin" label="Jenis kelamin" error={errors.jenis_kelamin?.message}>
        <Controller
          control={form.control}
          name="jenis_kelamin"
          render={({ field }) => (
            <div role="radiogroup" id="jenis_kelamin" className="grid grid-cols-2 gap-2">
              {(["pria", "wanita"] as const).map((jk) => (
                <button
                  key={jk}
                  type="button"
                  role="radio"
                  aria-checked={field.value === jk}
                  onClick={() => field.onChange(jk)}
                  className={cn(
                    "h-10 rounded-lg border text-sm capitalize transition-colors",
                    field.value === jk
                      ? "border-neon bg-neon/10 text-neon shadow-[0_0_14px_-4px_var(--neon)]"
                      : "border-input bg-input/20 text-muted-foreground hover:border-neon/50",
                  )}
                >
                  {jk}
                </button>
              ))}
            </div>
          )}
        />
      </Field>

      <Field id="tanggal_lahir" label="Tanggal lahir" error={errors.tanggal_lahir?.message}>
        <Input
          id="tanggal_lahir"
          type="date"
          aria-invalid={!!errors.tanggal_lahir}
          {...form.register("tanggal_lahir")}
        />
      </Field>

      <div className={cn("grid gap-3", !ubah && "grid-cols-2")}>
        <Field id="tinggi_cm" label="Tinggi (cm)" error={errors.tinggi_cm?.message}>
          <Input
            id="tinggi_cm"
            type="number"
            inputMode="decimal"
            step="0.1"
            placeholder="170"
            aria-invalid={!!errors.tinggi_cm}
            {...form.register("tinggi_cm", { valueAsNumber: true })}
          />
        </Field>
        <Field id="berat_kg" label="Berat (kg)" error={errors.berat_kg?.message} className={cn(ubah && "hidden")}>
          <Input
            id="berat_kg"
            type="number"
            inputMode="decimal"
            step="0.1"
            placeholder="65"
            aria-invalid={!!errors.berat_kg}
            {...form.register("berat_kg", { valueAsNumber: true })}
          />
        </Field>
      </div>

      <Field id="aktivitas" label="Tingkat aktivitas" error={errors.aktivitas?.message}>
        <Controller
          control={form.control}
          name="aktivitas"
          render={({ field }) => (
            <Select value={field.value ?? ""} onValueChange={field.onChange}>
              <SelectTrigger id="aktivitas" className="w-full" aria-invalid={!!errors.aktivitas}>
                <SelectValue placeholder="Pilih tingkat aktivitas" />
              </SelectTrigger>
              <SelectContent>
                {PILIHAN_AKTIVITAS.map((a) => (
                  <SelectItem key={a.nilai} value={a.nilai}>
                    {a.label} <span className="text-muted-foreground">— {a.ket}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </Field>

      {ubah ? (
        <>
          <PesanGalat>{ubah.galat}</PesanGalat>
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <Button type="button" variant="ghost" className="h-10" disabled={ubah.menyimpan} onClick={ubah.onBatal}>
              Batal
            </Button>
            <Button type="submit" className="h-10 font-semibold" disabled={ubah.menyimpan}>
              {ubah.menyimpan ? "Menyimpan..." : "Simpan perubahan"}
            </Button>
          </div>
        </>
      ) : (
        <Button type="submit" className="h-10 w-full font-semibold">
          Lanjut
        </Button>
      )}
    </form>
  );
}
