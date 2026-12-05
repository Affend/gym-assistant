"use client";

import { Flame, LogOut, Lock, Swords } from "lucide-react";

import { MemuatSistem, PesanGalat, SystemPanel } from "@/components/system/panel";
import { BarXp, DaftarStat, LencanaRank } from "@/components/system/stats";
import { Button } from "@/components/ui/button";
import { keluar } from "@/lib/api";
import { useGerbang } from "@/lib/gerbang";
import { useStatus } from "@/lib/queries";

const angka = new Intl.NumberFormat("id-ID");

/** Dashboard sementara: Status Window ringkas. Quest Board & Workout Logger menyusul. */
export default function DashboardPage() {
  const me = useGerbang("dashboard");
  const siap = me.data?.sudah_awakening === true;
  const status = useStatus(siap);

  if (me.isError || status.isError) {
    return (
      <main className="mx-auto flex w-full max-w-lg flex-1 items-center px-4">
        <SystemPanel judul="Koneksi Terputus" className="w-full">
          <PesanGalat>{(me.error ?? status.error)?.message}</PesanGalat>
          <Button className="mt-4 w-full" onClick={() => (me.isError ? me.refetch() : status.refetch())}>
            Coba lagi
          </Button>
        </SystemPanel>
      </main>
    );
  }
  if (!siap || !status.data) return <MemuatSistem />;

  const s = status.data;
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 py-8">
      <header className="flex items-center justify-between">
        <p className="text-lg font-bold tracking-tight">
          <span className="text-neon text-glow">GYM</span>
          <span className="text-violet text-glow-violet">BOT</span>
        </p>
        <Button variant="ghost" size="sm" onClick={() => keluar()}>
          <LogOut /> Keluar
        </Button>
      </header>

      <SystemPanel judul="Status">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <LencanaRank rank={s.rank} />
            <div>
              <p className="text-xl font-semibold">{s.nama}</p>
              <p className="sys-text text-sm text-muted-foreground">
                Rank {s.rank} · Level <span className="text-foreground">{s.level}</span>
              </p>
            </div>
          </div>
          <div className="flex-1 space-y-1.5">
            <div className="sys-text flex justify-between text-xs text-muted-foreground">
              <span>XP</span>
              <span>
                {angka.format(s.xp_di_level_ini)} / {angka.format(s.xp_untuk_naik_level)}
              </span>
            </div>
            <BarXp persen={s.progres_level_persen} />
            <p className="sys-text text-[11px] text-muted-foreground">Total {angka.format(s.total_xp)} XP</p>
          </div>
        </div>

        {s.siap_ujian_rank && (
          <p className="sys-text mt-5 flex items-center gap-2 rounded-md border border-gold/40 bg-gold/10 px-3 py-2 text-xs text-gold">
            {s.level_terkunci ? <Lock className="size-3.5" /> : <Swords className="size-3.5" />}
            {s.level_terkunci
              ? `Level tertahan di batas Rank ${s.rank}. Selesaikan Ujian Rank ${s.rank_berikutnya} untuk lanjut.`
              : `Ujian Rank ${s.rank_berikutnya} sudah terbuka.`}
          </p>
        )}
      </SystemPanel>

      <div className="grid gap-5 sm:grid-cols-2">
        <SystemPanel judul="Atribut">
          <DaftarStat stats={s.stats} />
        </SystemPanel>
        <SystemPanel judul="Konsistensi">
          <div className="flex items-center gap-4">
            <Flame className="size-10 text-gold drop-shadow-[0_0_10px_var(--gold)]" />
            <div>
              <p className="sys-text text-3xl font-bold">
                {s.streak_hari} <span className="text-sm font-normal text-muted-foreground">hari</span>
              </p>
              <p className="text-xs text-muted-foreground">Streak terpanjang: {s.streak_terpanjang} hari</p>
            </div>
          </div>
        </SystemPanel>
      </div>

      <SystemPanel judul="Segera Hadir">
        <p className="text-sm text-muted-foreground">
          Quest Board, Workout Logger, dan jadwal latihan mingguan sedang disiapkan.
        </p>
      </SystemPanel>
    </main>
  );
}
