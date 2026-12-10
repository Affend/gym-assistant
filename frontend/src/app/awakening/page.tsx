"use client";

import { useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Logo } from "@/components/brand";
import { AiBuddy } from "@/components/buddy/buddy";
import { MemuatSistem, PesanGalat, SystemPanel, TeksSistem } from "@/components/system/panel";
import { Button } from "@/components/ui/button";
import { ApiError, keluar } from "@/lib/api";
import { useGerbang } from "@/lib/gerbang";
import { kunci, useAwakening, useSimpanProfil } from "@/lib/queries";
import type { AwakeningIn, AwakeningOut, Profile, User } from "@/lib/types";

import { LangkahHasil } from "./_langkah/hasil";
import { LangkahProgram } from "./_langkah/program";
import { LangkahTarget } from "./_langkah/target";
import { LangkahTes } from "./_langkah/tes";
import { type DataTubuh, LangkahTubuh } from "./_langkah/tubuh";

type Langkah = "intro" | "tubuh" | "program" | "target" | "tes" | "hasil";

const JUDUL: Record<Langkah, string> = {
  intro: "Inisialisasi",
  tubuh: "Tahap 1/3 · Pemindaian Tubuh",
  program: "Tahap 2/3 · Jalur Latihan",
  target: "Tahap 2/3 · Jalur Latihan",
  tes: "Tahap 3/3 · Uji Kemampuan",
  hasil: "Kalibrasi Selesai",
};
const TAHAP: Record<Langkah, number> = { intro: 0, tubuh: 1, program: 2, target: 2, tes: 3, hasil: 4 };

function zonaWaktu() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Jakarta";
}

function IndikatorTahap({ tahap }: { tahap: number }) {
  return (
    <ol className="flex items-center gap-2" aria-label={`Tahap ${Math.min(tahap, 3)} dari 3`}>
      {["Tubuh", "Jalur", "Uji"].map((nama, i) => (
        <li key={nama} className="flex items-center gap-2">
          <span
            className={cn(
              "sys-text grid size-6 place-items-center rounded-full border text-[10px]",
              tahap > i + 1 && "border-neon bg-neon text-primary-foreground",
              tahap === i + 1 && "border-neon text-neon shadow-[0_0_10px_var(--neon)]",
              tahap < i + 1 && "border-input text-muted-foreground",
            )}
          >
            {i + 1}
          </span>
          <span
            className={cn(
              "hidden text-xs sm:inline",
              tahap === i + 1 ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {nama}
          </span>
          {i < 2 && <span className="h-px w-3 bg-border sm:w-5" />}
        </li>
      ))}
    </ol>
  );
}

export default function AwakeningPage() {
  const [langkah, setLangkah] = useState<Langkah | null>(null);
  const [tubuh, setTubuh] = useState<DataTubuh | null>(null);
  const [program, setProgram] = useState<string | null>(null);
  const [profil, setProfil] = useState<Profile | null>(null);
  const [hasil, setHasil] = useState<AwakeningOut | null>(null);

  const me = useGerbang("awakening", { tahan: hasil !== null });
  const simpan = useSimpanProfil();
  const awakening = useAwakening();
  const qc = useQueryClient();
  const router = useRouter();

  const user = me.data;
  if (me.isError) {
    return (
      <main className="mx-auto flex w-full max-w-lg flex-1 items-center px-4">
        <SystemPanel judul="Koneksi Terputus" className="w-full">
          <PesanGalat>{me.error.message}</PesanGalat>
          <Button className="mt-4 w-full" onClick={() => me.refetch()}>
            Coba lagi
          </Button>
        </SystemPanel>
      </main>
    );
  }
  if (!user || (user.sudah_awakening && !hasil)) return <MemuatSistem />;

  // User yang sudah isi profil tapi belum tes (mis. tadi menutup tab) langsung ke tahap tes.
  const aktif: Langkah = langkah ?? (user.sudah_onboarding ? "tes" : "intro");

  function pindah(l: Langkah) {
    setLangkah(l);
    window.scrollTo({ top: 0, behavior: "smooth" }); // tahap sebelumnya bisa panjang
  }

  function simpanProfil(prog: string) {
    setProgram(prog);
    if (!tubuh) return pindah("tubuh");
    simpan.mutate(
      { ...tubuh, program: prog, zona_waktu: zonaWaktu() },
      {
        onSuccess: (p) => {
          setProfil(p);
          pindah("target");
        },
      },
    );
  }

  function kirimTes(body: AwakeningIn) {
    awakening.mutate(body, {
      onSuccess: (h) => {
        setHasil(h);
        pindah("hasil");
      },
      // 409: sudah pernah tes (mis. dari tab lain) atau profil belum ada → segarkan status user.
      onError: (e) => {
        if (e instanceof ApiError && e.status === 409) void qc.invalidateQueries({ queryKey: kunci.me });
      },
    });
  }

  function bukaStatus() {
    qc.setQueryData<User | null>(kunci.me, (u) => (u ? { ...u, sudah_awakening: true } : u));
    router.replace("/");
  }

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-5 px-4 pt-8 pb-24">
      <Logo className="self-center" />
      <div className="flex items-center justify-between gap-3">
        <p className="sys-label">Kalibrasi Awal</p>
        {TAHAP[aktif] >= 1 && TAHAP[aktif] <= 3 && <IndikatorTahap tahap={TAHAP[aktif]} />}
      </div>

      <SystemPanel key={aktif} judul={JUDUL[aktif]}>
        {aktif === "intro" && (
          <div className="space-y-6">
            <TeksSistem
              baris={[
                `Halo, ${user.nama}. Sistem Gym Assistant aktif.`,
                "Sebelum perjalanan dimulai, Sistem perlu mengenal tubuhmu.",
                "Kalibrasi terdiri dari 3 tahap: pemindaian tubuh, pemilihan jalur, dan uji kemampuan.",
                "Hasilnya menentukan rank dan stat awalmu.",
              ]}
              jeda={0.5}
            />
            <Button className="h-10 w-full font-semibold" onClick={() => pindah("tubuh")}>
              Mulai kalibrasi
            </Button>
          </div>
        )}

        {aktif === "tubuh" && (
          <LangkahTubuh
            awal={tubuh}
            onLanjut={(data) => {
              setTubuh(data);
              pindah("program");
            }}
          />
        )}

        {aktif === "program" && (
          <LangkahProgram
            awal={program}
            tubuh={tubuh && { tinggi_cm: tubuh.tinggi_cm, berat_kg: tubuh.berat_kg }}
            menyimpan={simpan.isPending}
            galat={simpan.error?.message}
            onKembali={() => pindah("tubuh")}
            onPilih={simpanProfil}
          />
        )}

        {aktif === "target" && profil && (
          <LangkahTarget profil={profil} onLanjut={() => pindah("tes")} />
        )}

        {aktif === "tes" && (
          <LangkahTes mengirim={awakening.isPending} galat={awakening.error?.message} onKirim={kirimTes} />
        )}

        {aktif === "hasil" && hasil && <LangkahHasil hasil={hasil} onMasuk={bukaStatus} />}
      </SystemPanel>

      {aktif !== "hasil" && (
        <p className="text-center text-xs text-muted-foreground">
          Bukan {user.nama}?{" "}
          <button type="button" className="text-neon underline-offset-4 hover:underline" onClick={() => keluar()}>
            Keluar
          </button>
        </p>
      )}
      <AiBuddy />
    </main>
  );
}
