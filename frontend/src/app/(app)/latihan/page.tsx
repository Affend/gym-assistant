"use client";

import { Dumbbell, Play } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { GerbangApp } from "@/components/gerbang-app";
import { JudulHalaman } from "@/components/system/judul";
import { MemuatSistem, PesanGalat, SystemPanel, TeksSistem } from "@/components/system/panel";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { fmtAngka, fmtDurasi, namaSplit, tanggal } from "@/lib/format";
import { useDaftarGerakan, useJadwal, useMulaiSesi, useRiwayatSesi, useSesiAktif } from "@/lib/queries";

import { SesiBerjalan } from "./_komponen/sesi-berjalan";

function MulaiSesi() {
  const jadwal = useJadwal();
  const gerakan = useDaftarGerakan();
  const mulai = useMulaiSesi();
  const [lain, setLain] = useState("");

  const hariIni = jadwal.data?.hari.find((h) => h.hari_ini);
  const kategori = [...new Set((gerakan.data ?? []).map((g) => g.kategori))];
  const mulaiDengan = (split: string | null) =>
    mulai.mutate(split, { onError: (e) => toast.error(e.message) });

  return (
    <SystemPanel judul="Mulai Latihan">
      {jadwal.isPending ? (
        <p className="sys-text animate-pulse text-sm text-neon">Membaca jadwal...</p>
      ) : (
        <TeksSistem
          baris={
            hariIni?.split
              ? [
                  `Jadwal hari ini (${hariIni.hari}): ${namaSplit(hariIni.split)}.`,
                  `${hariIni.gerakan.map((g) => `${g.nama} ${g.set}×${g.rep}`).join(", ")}.`,
                ]
              : ["Hari ini rest day — fokus pemulihan.", "Tetap mau latihan? Pilih kelompok otot di bawah."]
          }
        />
      )}
      <PesanGalat>{jadwal.error?.message}</PesanGalat>

      <div className="mt-5 space-y-3">
        {hariIni?.split && (
          <Button className="h-11 w-full font-semibold" disabled={mulai.isPending} onClick={() => mulaiDengan(null)}>
            <Play /> {mulai.isPending ? "Membuka sesi..." : `Mulai latihan ${namaSplit(hariIni.split)}`}
          </Button>
        )}
        <div className="flex gap-2">
          <Select value={lain} onValueChange={setLain}>
            <SelectTrigger className="flex-1" aria-label="Pilih kelompok otot lain">
              <SelectValue placeholder={hariIni?.split ? "Atau latihan lain..." : "Pilih kelompok otot"} />
            </SelectTrigger>
            <SelectContent>
              {kategori.map((k) => (
                <SelectItem key={k} value={k}>
                  {namaSplit(k)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant={hariIni?.split ? "secondary" : "default"}
            disabled={!lain || mulai.isPending}
            onClick={() => mulaiDengan(lain)}
          >
            Mulai
          </Button>
        </div>
      </div>
    </SystemPanel>
  );
}

function RiwayatSesi() {
  const riwayat = useRiwayatSesi();
  const selesai = riwayat.data?.filter((s) => s.selesai) ?? [];

  return (
    <SystemPanel judul="Riwayat Latihan">
      {riwayat.isPending && <p className="sys-text animate-pulse text-sm text-neon">Memuat riwayat...</p>}
      <PesanGalat>{riwayat.error?.message}</PesanGalat>
      {riwayat.data && selesai.length === 0 && (
        <p className="text-sm text-muted-foreground">Belum ada sesi yang selesai.</p>
      )}
      <ul className="divide-y divide-border">
        {selesai.map((s) => {
          const durasi = Math.round((new Date(s.selesai!).getTime() - new Date(s.mulai).getTime()) / 1000);
          return (
            <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
              <div>
                <p className="text-sm font-medium">
                  {s.split_hari ? namaSplit(s.split_hari) : (s.catatan ?? "Latihan bebas")}
                </p>
                <p className="sys-text text-[11px] text-muted-foreground">
                  {tanggal(s.mulai)}
                  {durasi >= 60 && ` · ${fmtDurasi(durasi)}`}
                </p>
              </div>
              <div className="sys-text text-right text-xs">
                <p>{s.jumlah_set} set</p>
                {s.volume_kg > 0 && <p className="text-muted-foreground">{fmtAngka(s.volume_kg)} kg</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </SystemPanel>
  );
}

function IsiLatihan() {
  const aktif = useSesiAktif();

  return (
    <>
      <JudulHalaman
        ikon={Dumbbell}
        label="Workout Logger"
        judul="Catat latihan"
        sub="Setiap set yang tercatat berubah jadi XP."
      />
      {aktif.isPending && <MemuatSistem pesan="Memeriksa sesi latihan..." />}
      <PesanGalat>{aktif.error?.message}</PesanGalat>
      {aktif.data && <SesiBerjalan key={aktif.data.id} sesi={aktif.data} />}
      {aktif.data === null && <MulaiSesi />}
      <RiwayatSesi />
    </>
  );
}

export default function LatihanPage() {
  return (
    <GerbangApp>
      <IsiLatihan />
    </GerbangApp>
  );
}
