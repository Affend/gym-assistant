"use client";

import { ScrollText, Swords } from "lucide-react";
import { toast } from "sonner";

import { GerbangApp } from "@/components/gerbang-app";
import { QuestCard } from "@/components/quest-card";
import { JudulHalaman } from "@/components/system/judul";
import { PesanGalat, SystemPanel, TeksSistem } from "@/components/system/panel";
import { Button } from "@/components/ui/button";
import { useKini } from "@/lib/kini";
import { useMulaiUjianRank, useQuestBoard, useStatus } from "@/lib/queries";

function IsiQuest() {
  const board = useQuestBoard();
  const status = useStatus();
  const mulaiUjian = useMulaiUjianRank();
  const kini = useKini();

  const s = status.data;
  const sedangUjian = board.data?.some((q) => q.tipe === "ujian_rank" && q.status === "aktif");

  return (
    <>
      <JudulHalaman
        ikon={ScrollText}
        label="Quest Board"
        judul="Misi hari ini"
        sub="Selesaikan quest untuk XP, stat, dan menjaga streak."
      />

      {board.isPending && (
        <SystemPanel judul="Menyusun Quest">
          <TeksSistem
            baris={["Membaca jadwal latihanmu...", "Menyesuaikan beban dengan rank...", "Quest harian hampir siap."]}
            jeda={0.8}
          />
        </SystemPanel>
      )}
      <PesanGalat>{board.error?.message}</PesanGalat>

      {s?.siap_ujian_rank && !sedangUjian && board.data && (
        <SystemPanel judul="Ujian Rank Terbuka">
          <p className="text-sm text-muted-foreground">
            Level {s.level} sudah mencapai batas Rank {s.rank}. Lulus ujian untuk naik ke Rank{" "}
            {s.rank_berikutnya}: selesaikan sejumlah set dari beberapa gerakan berbeda dalam satu hari.
            Waktunya 3 hari sejak dimulai.
          </p>
          <Button
            className="mt-4 h-10 w-full bg-gold font-semibold text-primary-foreground hover:bg-gold/80"
            disabled={mulaiUjian.isPending}
            onClick={() => mulaiUjian.mutate(undefined, { onError: (e) => toast.error(e.message) })}
          >
            <Swords /> {mulaiUjian.isPending ? "Menyiapkan ujian..." : `Mulai Ujian Rank ${s.rank_berikutnya}`}
          </Button>
        </SystemPanel>
      )}

      {board.data?.map((q) => <QuestCard key={q.id} quest={q} kini={kini} />)}

      {board.data?.length === 0 && (
        <p className="text-sm text-muted-foreground">Tidak ada quest saat ini.</p>
      )}

      <p className="text-center text-xs text-muted-foreground">
        Quest latihan selesai otomatis begitu set yang memenuhi target dicatat di menu Latihan.
      </p>
    </>
  );
}

export default function QuestPage() {
  return (
    <GerbangApp>
      <IsiQuest />
    </GerbangApp>
  );
}
