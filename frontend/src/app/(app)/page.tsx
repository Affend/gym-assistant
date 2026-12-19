"use client";

import { cn } from "cn";
import { ArrowRight, Crown, Dumbbell, Flame, Lock, ScrollText, Sparkles, Swords, Utensils } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { GerbangApp } from "@/components/gerbang-app";
import { MemuatSistem, PesanGalat, SystemPanel } from "@/components/system/panel";
import { AvatarBuddy } from "@/components/buddy/avatar-buddy";
import { BarXp, CincinXp, DaftarStat, LencanaRank } from "@/components/system/stats";
import { Button, buttonVariants } from "@/components/ui/button";
import { buddy } from "@/lib/buddy";
import { fmtAngka, LABEL_SUMBER_XP, LABEL_TIPE_QUEST, namaSplit, tanggalKalender, waktuRelatif } from "@/lib/format";
import { useKini } from "@/lib/kini";
import { useLangganan, useMulaiUjianRank, useQuestBoard, useRiwayatXp, useSesiAktif, useStatus } from "@/lib/queries";
import type { Status } from "@/lib/types";

function KartuUjianRank({ s }: { s: Status }) {
  const router = useRouter();
  const board = useQuestBoard();
  const mulai = useMulaiUjianRank();
  const sedangUjian = board.data?.some((q) => q.tipe === "ujian_rank" && q.status === "aktif");

  return (
    <div className="mt-5 space-y-3 rounded-md border border-gold/40 bg-gold/10 px-4 py-3">
      <p className="sys-text flex items-center gap-2 text-xs text-gold">
        {s.level_terkunci ? <Lock className="size-3.5" /> : <Swords className="size-3.5" />}
        {s.level_terkunci
          ? `Level tertahan di batas Rank ${s.rank}. Lulus Ujian Rank ${s.rank_berikutnya} untuk lanjut naik.`
          : `Ujian Rank ${s.rank_berikutnya} sudah terbuka.`}
      </p>
      {sedangUjian ? (
        <Link href="/quest" className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "w-full")}>
          Ujian sedang berjalan — lihat progres <ArrowRight />
        </Link>
      ) : (
        <Button
          size="sm"
          className="w-full bg-gold font-semibold text-primary-foreground hover:bg-gold/80"
          disabled={mulai.isPending}
          onClick={() =>
            mulai.mutate(undefined, {
              onSuccess: () => router.push("/quest"),
              onError: (e) => toast.error(e.message),
            })
          }
        >
          <Swords /> {mulai.isPending ? "Menyiapkan ujian..." : `Mulai Ujian Rank ${s.rank_berikutnya}`}
        </Button>
      )}
    </div>
  );
}

function QuestHariIni() {
  const board = useQuestBoard();
  const daily = board.data?.find((q) => q.tipe === "daily");
  const penalti = board.data?.find((q) => q.tipe === "penalti" && q.status === "aktif");

  return (
    <SystemPanel
      judul="Hari Ini"
      kanan={
        <Link href="/quest" className="text-xs text-neon underline-offset-4 hover:underline">
          Quest Board
        </Link>
      }
    >
      {board.isPending && (
        <p className="sys-text animate-pulse text-sm text-neon">Sistem menyusun quest harian...</p>
      )}
      <PesanGalat>{board.error?.message}</PesanGalat>
      {penalti && (
        <Link
          href="/quest"
          className="mb-4 block rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          [!] Quest Penalti aktif — selesaikan hari ini untuk memulihkan streak.
        </Link>
      )}
      {daily && (
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="sys-text text-[11px] text-muted-foreground">
                {LABEL_TIPE_QUEST.daily} · {daily.jenis === "recovery" ? "Rest Day" : namaSplit(daily.split)}
              </p>
              <p className="font-semibold">{daily.judul}</p>
            </div>
            <span className="sys-text shrink-0 text-sm text-gold">+{daily.xp_reward} XP</span>
          </div>
          <BarXp persen={daily.persen} />
          <div className="flex items-center justify-between gap-3">
            <span className="sys-text text-xs text-muted-foreground">
              {daily.status === "selesai"
                ? "Selesai ✓"
                : `${daily.progres.filter((p) => p.tuntas).length}/${daily.tugas.length} tugas · ${fmtAngka(daily.persen)}%`}
            </span>
            {daily.status === "aktif" && (
              <Link
                href={daily.jenis === "recovery" ? "/quest" : "/latihan"}
                className={cn(buttonVariants({ size: "sm" }), "font-semibold")}
              >
                {daily.jenis === "recovery" ? "Lapor pemulihan" : "Mulai latihan"} <ArrowRight />
              </Link>
            )}
          </div>
        </div>
      )}
    </SystemPanel>
  );
}

function RiwayatXp() {
  const xp = useRiwayatXp();
  const kini = useKini(60_000);
  return (
    <SystemPanel judul="Log Sistem">
      {xp.isPending && <p className="sys-text animate-pulse text-sm text-neon">Memuat log...</p>}
      <PesanGalat>{xp.error?.message}</PesanGalat>
      {xp.data?.length === 0 && (
        <p className="text-sm text-muted-foreground">Belum ada XP. Catat set pertamamu di menu Latihan.</p>
      )}
      <ul className="divide-y divide-border">
        {xp.data?.map((e, i) => (
          <li key={`${e.created_at}-${i}`} className="flex items-center justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-sm">{e.keterangan ?? LABEL_SUMBER_XP[e.sumber] ?? e.sumber}</p>
              <p className="sys-text text-[11px] text-muted-foreground">
                {LABEL_SUMBER_XP[e.sumber] ?? e.sumber} · {waktuRelatif(e.created_at, kini)}
              </p>
            </div>
            <span className={cn("sys-text shrink-0 text-sm", e.jumlah < 0 ? "text-destructive" : "text-neon")}>
              {e.jumlah > 0 ? "+" : ""}
              {e.jumlah}
            </span>
          </li>
        ))}
      </ul>
    </SystemPanel>
  );
}

const SEMANGAT = [
  "Satu set hari ini lebih baik dari nol set besok.",
  "Konsisten mengalahkan sempurna. Datang, catat, ulangi.",
  "Otot tumbuh saat istirahat — tapi dimulai saat latihan.",
  "Level naik bukan karena hoki, tapi karena repetisi.",
  "Hari berat bikin kamu kuat. Gas pelan-pelan.",
  "Progres kecil tetap progres. Jangan putus streak-nya!",
  "Rank berikutnya menunggu. Ayo cicil XP-nya.",
];

function sapaan(jam: number) {
  if (jam < 4) return "Masih melek";
  if (jam < 11) return "Selamat pagi";
  if (jam < 15) return "Selamat siang";
  if (jam < 19) return "Selamat sore";
  return "Selamat malam";
}

function Sapaan({ nama }: { nama: string }) {
  const kini = useKini(60_000);
  const hariKe = Math.floor(kini / 86_400_000);
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="sys-label">Status</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
          {sapaan(new Date(kini).getHours())}, <span className="text-neon">{nama.split(" ")[0]}</span> 👋
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{SEMANGAT[hariKe % SEMANGAT.length]}</p>
      </div>
    </div>
  );
}

function KartuAksi({
  href,
  onClick,
  ikon,
  judul,
  sub,
  aksen,
}: {
  href?: string;
  onClick?: () => void;
  ikon: React.ReactNode;
  judul: string;
  sub: string;
  aksen: string;
}) {
  const isi = (
    <>
      <span
        className="grid size-10 shrink-0 place-items-center rounded-xl"
        style={{ background: `color-mix(in oklch, ${aksen} 16%, transparent)`, color: aksen }}
      >
        {ikon}
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block text-sm font-semibold">{judul}</span>
        <span className="block truncate text-xs text-muted-foreground">{sub}</span>
      </span>
      <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </>
  );
  const kelas = "kartu-aksi group flex items-center gap-3 p-3.5";
  return href ? (
    <Link href={href} className={kelas}>
      {isi}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={kelas}>
      {isi}
    </button>
  );
}

function AksiCepat() {
  const sesi = useSesiAktif();
  const board = useQuestBoard();
  const aktif = board.data?.filter((q) => q.status === "aktif").length;
  const paket = useLangganan().data?.paket;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <KartuAksi
        href="/latihan"
        ikon={<Dumbbell className="size-5" />}
        judul={sesi.data ? "Lanjutkan sesi" : "Catat latihan"}
        sub={sesi.data ? "Sesi sedang berjalan" : "Catat set & raih XP"}
        aksen="var(--neon)"
      />
      <KartuAksi
        href="/quest"
        ikon={<ScrollText className="size-5" />}
        judul="Quest Board"
        sub={aktif === undefined ? "Memuat quest..." : aktif ? `${aktif} quest aktif` : "Semua quest beres ✓"}
        aksen="var(--gold)"
      />
      <KartuAksi
        onClick={buddy.buka}
        ikon={<AvatarBuddy className="size-7" />}
        judul="Tanya Buddy"
        sub="Teman AI-mu, kapan aja"
        aksen="var(--violet)"
      />
      <KartuAksi
        href="/makan"
        ikon={<Utensils className="size-5" />}
        judul="Jadwal makan & minum"
        sub="Menu & target air sesuai programmu"
        aksen="var(--chart-3)"
      />
      <KartuAksi
        href="/premium"
        ikon={<Crown className="size-5" />}
        judul={paket === "gratis" ? "Upgrade ke Premium" : "Langganan"}
        sub={paket === "gratis" ? "AI Coach suara, menu 7 hari, chat lebih banyak" : "Lihat paket & riwayat bayar"}
        aksen="var(--gold)"
      />
    </div>
  );
}

function IsiStatus() {
  const status = useStatus();

  if (status.isError) return <PesanGalat>{status.error.message}</PesanGalat>;
  if (!status.data) return <MemuatSistem pesan="Membuka Status Window..." />;
  const s = status.data;

  return (
    <>
      <Sapaan nama={s.nama} />
      <SystemPanel judul="Status Window" kanan={<Sparkles className="size-4 text-violet" />}>
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <CincinXp persen={s.progres_level_persen}>
              <LencanaRank rank={s.rank} />
            </CincinXp>
            <div>
              <p className="text-xl font-semibold">{s.nama}</p>
              <p className="sys-text text-sm text-muted-foreground">
                Rank {s.rank} · Level <span className="text-foreground">{s.level}</span>
              </p>
            </div>
          </div>
          <div className="flex-1 space-y-1.5">
            <div className="sys-text flex justify-between text-xs text-muted-foreground">
              <span>XP level ini</span>
              <span>
                {fmtAngka(s.xp_di_level_ini)} / {fmtAngka(s.xp_untuk_naik_level)}
              </span>
            </div>
            <BarXp persen={s.progres_level_persen} />
            <p className="sys-text flex justify-between text-[11px] text-muted-foreground">
              <span>Total {fmtAngka(s.total_xp)} XP</span>
              {s.level_minimal_ujian_rank && (
                <span>
                  Ujian Rank {s.rank_berikutnya}: Level {s.level_minimal_ujian_rank}
                </span>
              )}
            </p>
          </div>
        </div>
        {s.siap_ujian_rank && <KartuUjianRank s={s} />}
      </SystemPanel>

      <AksiCepat />

      <QuestHariIni />

      <div className="grid gap-5 sm:grid-cols-2">
        <SystemPanel judul="Atribut">
          <DaftarStat stats={s.stats} />
        </SystemPanel>
        <SystemPanel judul="Konsistensi">
          <div className="flex items-center gap-4">
            <Flame
              className={cn(
                "size-10",
                s.streak_hari > 0 ? "text-gold" : "text-muted-foreground",
              )}
            />
            <div>
              <p className="sys-text text-3xl font-bold">
                {s.streak_hari} <span className="text-sm font-normal text-muted-foreground">hari</span>
              </p>
              <p className="text-xs text-muted-foreground">Terpanjang: {s.streak_terpanjang} hari</p>
              {s.terakhir_aktif && (
                <p className="text-xs text-muted-foreground">Terakhir aktif: {tanggalKalender(s.terakhir_aktif)}</p>
              )}
            </div>
          </div>
        </SystemPanel>
      </div>

      <RiwayatXp />
    </>
  );
}

export default function StatusPage() {
  return (
    <GerbangApp>
      <IsiStatus />
    </GerbangApp>
  );
}
