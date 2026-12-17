"use client";

import { CalendarDays, Flame, LogOut, Trophy, UserRound } from "lucide-react";

import { GerbangApp } from "@/components/gerbang-app";
import { KeamananAkun } from "@/components/keamanan-akun";
import { JudulHalaman } from "@/components/system/judul";
import { KoneksiTerputus, MemuatSistem } from "@/components/system/panel";
import { Button } from "@/components/ui/button";
import { keluar } from "@/lib/api";
import { useMe, useProfil, useStatus } from "@/lib/queries";

import { DataTubuh } from "./_komponen/data-tubuh";
import { FokusLatihan } from "./_komponen/fokus-latihan";

const fmtBergabung = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" });

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="sys-text flex items-center gap-1.5 rounded-full border border-border bg-card/60 px-3 py-1 text-xs">
      {children}
    </span>
  );
}

function IsiProfil() {
  const me = useMe().data;
  const status = useStatus().data;
  const profil = useProfil();

  if (profil.isError) return <KoneksiTerputus pesan={profil.error.message} onUlang={() => profil.refetch()} />;
  if (!me || !profil.data) return <MemuatSistem pesan="Membuka profil..." />;

  return (
    <>
      <JudulHalaman
        ikon={UserRound}
        label="Profil"
        judul={me.nama}
        sub={me.email}
        kanan={
          <Button variant="outline" size="sm" onClick={() => keluar()}>
            <LogOut /> Keluar
          </Button>
        }
      />
      <div className="-mt-2 flex flex-wrap gap-2">
        {status && (
          <>
            <Chip>
              <Trophy className="size-3.5 text-neon" /> Level {status.level} · Rank {status.rank}
            </Chip>
            <Chip>
              <Flame className="size-3.5 text-gold" /> Streak {status.streak_hari} hari
            </Chip>
          </>
        )}
        <Chip>
          <CalendarDays className="size-3.5 text-muted-foreground" /> Bergabung{" "}
          {fmtBergabung.format(new Date(me.created_at))}
        </Chip>
      </div>
      <FokusLatihan profil={profil.data} />
      <DataTubuh profil={profil.data} />
      <KeamananAkun me={me} />
    </>
  );
}

export default function ProfilPage() {
  return (
    <GerbangApp>
      <IsiProfil />
    </GerbangApp>
  );
}
