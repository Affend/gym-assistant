"use client";

import { cn } from "cn";
import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { LencanaTingkat, PeringatanProgram } from "@/components/fokus/kecocokan";
import { PesanGalat } from "@/components/system/panel";
import { Button } from "@/components/ui/button";
import { fmtAngka } from "@/lib/format";
import { namaProgram, perluPeringatan } from "@/lib/program";
import { useDaftarProgram, useGantiProgram, useSaranProgram } from "@/lib/queries";
import type { Profile, ProgresProgram, StatusProgres } from "@/lib/types";

import { CatatBerat } from "./catat-berat";
import { LencanaStatus, Selisih } from "./progres";

type Tahap = "cek" | "pilih" | "yakin";
type Nada = "tahan" | "boleh";

/** Kesimpulan sebelum ganti fokus, dari status perkembangan program sekarang. */
const KESIMPULAN: Record<StatusProgres, { nada: Nada; teks: string }> = {
  berkembang: {
    nada: "tahan",
    teks: "Programmu sedang menunjukkan hasil. Ganti fokus sekarang bisa menghentikan progres yang sudah jalan — lanjutkan dulu kalau targetmu belum tercapai.",
  },
  terlalu_dini: {
    nada: "tahan",
    teks: "Program ini belum cukup lama untuk dinilai. Kalau ganti sekarang, hasil program lama belum sempat terlihat.",
  },
  perlu_timbang: {
    nada: "tahan",
    teks: "Perkembangan belum bisa dinilai karena belum ada timbangan baru. Catat berat hari ini dulu sebelum memutuskan.",
  },
  stagnan: {
    nada: "boleh",
    teks: "Perkembangan belum terlihat. Ganti fokus boleh dipertimbangkan, terutama kalau tujuanmu memang berubah.",
  },
  berlawanan: {
    nada: "boleh",
    teks: "Hasilnya berlawanan dengan tujuan program. Cek pola makan, atau ganti fokus kalau tujuanmu memang berubah.",
  },
};

function Langkah({ ke, judul }: { ke: number; judul: string }) {
  return (
    <p className="sys-label">
      Langkah {ke}/3 · {judul}
    </p>
  );
}

/**
 * Alur ganti fokus latihan: (1) cek perkembangan program sekarang, (2) pilih program baru
 * beserta kecocokannya dengan IMT, (3) konfirmasi.
 */
export function GantiFokus({
  profil,
  progres,
  awal,
  onTutup,
}: {
  profil: Profile;
  progres: ProgresProgram | undefined;
  /** Program yang langsung terpilih (mis. dari tombol saran), tetap melewati tahap cek dulu. */
  awal: string | null;
  onTutup: () => void;
}) {
  const [tahap, setTahap] = useState<Tahap>("cek");
  const [pilihan, setPilihan] = useState<string | null>(awal);
  const daftar = useDaftarProgram();
  const saran = useSaranProgram(null);
  const ganti = useGantiProgram();
  const cocok = new Map(saran.data?.program.map((c) => [c.program, c]));
  const terpilih = pilihan ? cocok.get(pilihan) : undefined;

  const programTidakCocok = profil.kecocokan.tingkat === "tidak_disarankan";
  const kesimpulan: { nada: Nada; teks: string } | null = programTidakCocok
    ? {
        nada: "boleh",
        teks: `${namaProgram(profil.program)} tidak cocok dengan IMT-mu sekarang, jadi ganti fokus memang disarankan.`,
      }
    : progres
      ? KESIMPULAN[progres.status]
      : null;

  return (
    <div className="space-y-4 rounded-lg border border-neon/35 bg-neon/5 p-4">
      {tahap === "cek" && (
        <>
          <Langkah ke={1} judul="Cek perkembangan dulu" />
          {progres ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">{progres.judul}</p>
                <LencanaStatus status={progres.status} />
              </div>
              <p className="sys-text text-xs text-muted-foreground">
                {progres.hari_berjalan} hari · berat <Selisih g={progres} /> · latihan{" "}
                {fmtAngka(progres.latihan_per_minggu)}×/minggu dari {progres.target_latihan_per_minggu}× di jadwal
              </p>
            </div>
          ) : (
            <p className="animate-pulse text-sm text-neon">Menghitung perkembangan...</p>
          )}
          {kesimpulan && (
            <p
              className={cn(
                "rounded-md border px-3 py-2 text-sm leading-relaxed",
                kesimpulan.nada === "tahan"
                  ? "border-gold/40 bg-gold/10 text-foreground"
                  : "border-chart-3/40 bg-chart-3/10 text-foreground",
              )}
            >
              {kesimpulan.teks}
            </p>
          )}
          {progres?.status === "perlu_timbang" && <CatatBerat beratKini={profil.berat_kg} id="berat-ganti-fokus" />}
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <Button variant="ghost" onClick={onTutup}>
              Batal
            </Button>
            <Button
              className="font-semibold"
              variant={kesimpulan?.nada === "tahan" ? "secondary" : "default"}
              disabled={!progres}
              onClick={() => setTahap("pilih")}
            >
              {kesimpulan?.nada === "tahan" ? "Tetap ganti fokus" : "Pilih fokus baru"}
            </Button>
          </div>
        </>
      )}

      {tahap === "pilih" && (
        <>
          <Langkah ke={2} judul="Pilih fokus baru" />
          {daftar.data && (
            <div role="radiogroup" aria-label="Fokus latihan baru" className="space-y-2">
              {Object.entries(daftar.data).map(([kunci, p]) => {
                const sekarang = kunci === profil.program;
                const c = cocok.get(kunci);
                return (
                  <button
                    key={kunci}
                    type="button"
                    role="radio"
                    aria-checked={pilihan === kunci}
                    disabled={sekarang}
                    onClick={() => setPilihan(kunci)}
                    className={cn(
                      "w-full rounded-lg border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-55",
                      pilihan === kunci
                        ? "border-neon bg-neon/10 shadow-[0_0_16px_-6px_var(--neon)]"
                        : "border-input bg-background/40 hover:border-neon/50",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className={cn("text-sm font-semibold", pilihan === kunci && "text-neon")}>
                        {namaProgram(kunci)}
                      </span>
                      {sekarang ? (
                        <span className="sys-text text-[10px] text-muted-foreground">Sedang dipakai</span>
                      ) : (
                        c && c.tingkat !== "cocok" && <LencanaTingkat tingkat={c.tingkat} />
                      )}
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{p.deskripsi}</span>
                  </button>
                );
              })}
            </div>
          )}
          {terpilih &&
            (perluPeringatan(terpilih.tingkat) ? (
              <PeringatanProgram kecocokan={terpilih} onPilih={setPilihan} />
            ) : (
              <p className="text-xs leading-relaxed text-muted-foreground">{terpilih.pesan}</p>
            ))}
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <Button variant="ghost" onClick={() => setTahap("cek")}>
              Kembali
            </Button>
            <Button
              className="font-semibold"
              disabled={!pilihan || pilihan === profil.program}
              onClick={() => setTahap("yakin")}
            >
              Lanjut
            </Button>
          </div>
        </>
      )}

      {tahap === "yakin" && pilihan && (
        <>
          <Langkah ke={3} judul="Konfirmasi" />
          <p className="flex flex-wrap items-center gap-2 text-lg font-semibold">
            {namaProgram(profil.program)} <ArrowRight className="size-4 text-muted-foreground" />
            <span className="text-neon text-glow">{namaProgram(pilihan)}</span>
          </p>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>Jadwal mingguan dan target kalori/protein berubah mulai hari ini.</li>
            <li>
              Perkembangan program baru dihitung mulai hari ini, dengan berat {fmtAngka(profil.berat_kg)} kg sebagai
              titik awal.
            </li>
            <li>Level, XP, rank, streak, dan riwayat latihan tidak berubah. Daily quest hari ini tetap berlaku.</li>
          </ul>
          {terpilih && perluPeringatan(terpilih.tingkat) && (
            <p className="text-xs text-gold">
              Catatan: {namaProgram(pilihan)}{" "}
              {terpilih.tingkat === "tidak_disarankan" ? "tidak disarankan" : "perlu perhatian"} untuk IMT-mu.
            </p>
          )}
          <PesanGalat>{ganti.error?.message}</PesanGalat>
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <Button variant="ghost" disabled={ganti.isPending} onClick={() => setTahap("pilih")}>
              Kembali
            </Button>
            <Button
              className="font-semibold"
              disabled={ganti.isPending}
              onClick={() =>
                ganti.mutate(pilihan, {
                  onSuccess: () => {
                    toast.success(`Fokus latihan diganti ke ${namaProgram(pilihan)}`);
                    onTutup();
                  },
                })
              }
            >
              {ganti.isPending ? "Mengganti..." : `Ya, ganti ke ${namaProgram(pilihan)}`}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
