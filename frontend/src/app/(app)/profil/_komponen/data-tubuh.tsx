"use client";

import { Pencil } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { LangkahTubuh, PILIHAN_AKTIVITAS } from "@/app/awakening/_langkah/tubuh";
import { BarImt } from "@/components/fokus/kecocokan";
import { SystemPanel } from "@/components/system/panel";
import { Button } from "@/components/ui/button";
import { fmtAngka } from "@/lib/format";
import { useSimpanProfil } from "@/lib/queries";
import type { Profile } from "@/lib/types";

import { CatatBerat } from "./catat-berat";

export function DataTubuh({ profil }: { profil: Profile }) {
  const [ubah, setUbah] = useState(false);
  const simpan = useSimpanProfil();
  const aktivitas = PILIHAN_AKTIVITAS.find((a) => a.nilai === profil.aktivitas);
  const isian = [
    { label: "Tinggi", nilai: `${fmtAngka(profil.tinggi_cm)} cm` },
    { label: "Berat terbaru", nilai: `${fmtAngka(profil.berat_kg)} kg` },
    { label: "Usia", nilai: `${profil.usia} tahun` },
    { label: "Jenis kelamin", nilai: profil.jenis_kelamin === "pria" ? "Pria" : "Wanita" },
  ];

  return (
    <SystemPanel
      judul="Data Tubuh"
      kanan={
        !ubah && (
          <Button size="sm" variant="ghost" onClick={() => setUbah(true)}>
            <Pencil /> Ubah
          </Button>
        )
      }
    >
      {ubah ? (
        <LangkahTubuh
          awal={{
            jenis_kelamin: profil.jenis_kelamin,
            tanggal_lahir: profil.tanggal_lahir,
            tinggi_cm: profil.tinggi_cm,
            berat_kg: profil.berat_kg,
            aktivitas: profil.aktivitas,
          }}
          ubah={{ menyimpan: simpan.isPending, galat: simpan.error?.message, onBatal: () => setUbah(false) }}
          onLanjut={(d) =>
            // Tanpa berat: mengubah data tubuh tidak dihitung sebagai timbangan baru.
            simpan.mutate(
              {
                jenis_kelamin: d.jenis_kelamin,
                tanggal_lahir: d.tanggal_lahir,
                tinggi_cm: d.tinggi_cm,
                aktivitas: d.aktivitas,
                program: profil.program,
                zona_waktu: profil.zona_waktu,
              },
              {
                onSuccess: () => {
                  setUbah(false);
                  toast.success("Data tubuh diperbarui — target harian dihitung ulang");
                },
              },
            )
          }
        />
      ) : (
        <div className="space-y-5">
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {isian.map((i) => (
              <div key={i.label} className="rounded-lg border border-border bg-input/10 p-3">
                <dt className="text-[11px] text-muted-foreground">{i.label}</dt>
                <dd className="sys-text mt-0.5 text-lg font-semibold">{i.nilai}</dd>
              </div>
            ))}
          </dl>
          <p className="-mt-2 text-xs text-muted-foreground">
            Aktivitas: <span className="text-foreground">{aktivitas?.label ?? profil.aktivitas}</span>
            {aktivitas && ` — ${aktivitas.ket}`}
          </p>
          <BarImt imt={profil.imt} />
          <div className="space-y-1.5">
            <p className="text-xs text-muted-foreground">
              Habis timbang? Catat beratmu supaya perkembangan program bisa dinilai.
            </p>
            <CatatBerat beratKini={profil.berat_kg} />
          </div>
        </div>
      )}
    </SystemPanel>
  );
}
