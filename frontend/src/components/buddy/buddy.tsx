"use client";

import { useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
import { ArrowUp, History, MessageSquarePlus, RotateCcw, Square, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { TombolYakin } from "@/components/system/tombol-yakin";
import { Button } from "@/components/ui/button";
import { buddy, useBuddy } from "@/lib/buddy";
import { streamChat, type HalamanBuddy } from "@/lib/chat";
import { waktuRelatif } from "@/lib/format";
import { useSorotan } from "@/lib/hadiah";
import { useKini } from "@/lib/kini";
import { bukaSuara, hentikanSuara, ucapkan } from "@/lib/suara";
import { kunci, useBukaPercakapan, useDaftarPercakapan, useHapusPercakapan, useMe } from "@/lib/queries";

import { AvatarBuddy } from "./avatar-buddy";
import { IsiPesan } from "./isi-pesan";
import { halamanDari, KONTEKS, SARAN_SERU, TEKS_MIKIR } from "./saran";

type Pesan = {
  kunci: string;
  role: "user" | "assistant";
  isi: string;
  /** Pertanyaan yang memicu jawaban ini (untuk tombol "Coba lagi"). */
  tanya?: string;
  status?: "mikir" | "mengalir" | "galat" | "berhenti";
  galat?: string;
};

const SIMPAN_PERCAKAPAN = "buddy:percakapan";
const BATAS_PESAN = 2000;
const SIMPAN_SUARA = "buddy:suara";

/** AI Buddy hanya muncul untuk user yang sudah login. */
export function AiBuddy() {
  const me = useMe();
  if (!me.data) return null;
  return <Buddy nama={me.data.nama.split(" ")[0]} />;
}

function Buddy({ nama }: { nama: string }) {
  const path = usePathname();
  const halaman = halamanDari(path);
  const { terbuka, antre } = useBuddy();
  const qc = useQueryClient();

  const [pesan, setPesan] = useState<Pesan[]>([]);
  const [convId, setConvId] = useState<string | null>(null);
  const [mode, setMode] = useState<"chat" | "riwayat">("chat");
  const [mengirim, setMengirim] = useState(false);
  const pembatal = useRef<AbortController | null>(null);
  const sudahPulihkan = useRef(false);
  // Naik tiap ada obrolan baru; hasil muat percakapan lama yang telat datang diabaikan.
  const versi = useRef(0);
  const buka = useBukaPercakapan();
  /** Bacakan tiap jawaban baru otomatis (pilihan disimpan di perangkat). */
  const [suara, setSuara] = useState(() => localStorage.getItem(SIMPAN_SUARA) === "1");
  const suaraRef = useRef(suara);
  /** Pesan yang sedang dibacakan. */
  const [dibaca, setDibaca] = useState<string | null>(null);

  function bacakan(kunciPesan: string, isi: string) {
    setDibaca(kunciPesan);
    ucapkan(isi, { onSelesai: () => setDibaca((d) => (d === kunciPesan ? null : d)) });
  }

  function diamkan() {
    hentikanSuara();
    setDibaca(null);
  }

  function gantiSuara() {
    const baru = !suara;
    setSuara(baru);
    suaraRef.current = baru;
    localStorage.setItem(SIMPAN_SUARA, baru ? "1" : "0");
    if (baru) bukaSuara("Oke, jawabanku aku bacakan ya.");
    else diamkan();
  }

  async function kirim(mentah: string) {
    const teks = mentah.trim().slice(0, BATAS_PESAN);
    if (!teks || mengirim) return;
    diamkan();
    // Dipanggil dari ketukan kirim: HP hanya mengizinkan suara yang dibuka lewat aksi user.
    if (suaraRef.current) bukaSuara();
    versi.current++;
    let jawaban = "";
    let gagal = false;
    const kunciJawab = crypto.randomUUID();
    setMode("chat");
    setPesan((p) => [
      ...p,
      { kunci: crypto.randomUUID(), role: "user", isi: teks },
      { kunci: kunciJawab, role: "assistant", isi: "", tanya: teks, status: "mikir" },
    ]);
    setMengirim(true);
    const ac = new AbortController();
    pembatal.current = ac;
    const ubah = (f: (p: Pesan) => Pesan) =>
      setPesan((ps) => ps.map((p) => (p.kunci === kunciJawab ? f(p) : p)));

    try {
      await streamChat(
        { pesan: teks, conversation_id: convId, halaman },
        {
          onMeta: (id) => {
            setConvId(id);
            sessionStorage.setItem(SIMPAN_PERCAKAPAN, id);
          },
          onToken: (t) => {
            jawaban += t;
            ubah((p) => ({ ...p, isi: p.isi + t, status: "mengalir" }));
          },
          onGalat: (g) => {
            gagal = true;
            ubah((p) => ({ ...p, status: "galat", galat: g }));
          },
        },
        ac.signal,
      );
      ubah((p) => (p.status === "galat" ? p : { ...p, status: undefined }));
      if (suaraRef.current && jawaban && !gagal) bacakan(kunciJawab, jawaban);
    } catch (e) {
      if ((e as Error).name === "AbortError") {
        ubah((p) => ({ ...p, status: "berhenti" }));
      } else {
        ubah((p) => ({ ...p, status: "galat", galat: e instanceof Error ? e.message : "Gagal mengirim pesan" }));
      }
    } finally {
      pembatal.current = null;
      setMengirim(false);
      void qc.invalidateQueries({ queryKey: kunci.percakapan });
    }
  }

  function ulangi(p: Pesan) {
    if (!p.tanya || mengirim) return;
    // Buang pasangan tanya-jawab yang gagal, lalu kirim ulang pertanyaannya.
    setPesan((ps) => {
      const i = ps.findIndex((x) => x.kunci === p.kunci);
      return i > 0 ? [...ps.slice(0, i - 1), ...ps.slice(i + 1)] : ps;
    });
    void kirim(p.tanya);
  }

  function percakapanBaru() {
    versi.current++;
    pembatal.current?.abort();
    diamkan();
    setPesan([]);
    setConvId(null);
    setMode("chat");
    sessionStorage.removeItem(SIMPAN_PERCAKAPAN);
  }

  function muat(id: string) {
    pembatal.current?.abort();
    const v = ++versi.current;
    buka.mutate(id, {
      onSuccess: (d) => {
        if (v !== versi.current) return;
        setConvId(d.id);
        sessionStorage.setItem(SIMPAN_PERCAKAPAN, d.id);
        setPesan(d.pesan.map((m) => ({ kunci: String(m.id), role: m.role, isi: m.isi })));
        setMode("chat");
      },
      onError: () => sessionStorage.removeItem(SIMPAN_PERCAKAPAN),
    });
  }

  // Pertama kali dibuka: lanjutkan percakapan terakhir di tab ini (kalau ada).
  const pulihkan = useEffectEvent(() => {
    if (sudahPulihkan.current) return;
    sudahPulihkan.current = true;
    if (antre) return; // dibuka lewat tombol "Tanya Buddy": mulai obrolan baru dengan pertanyaan itu
    const id = sessionStorage.getItem(SIMPAN_PERCAKAPAN);
    if (id && pesan.length === 0) muat(id);
  });
  useEffect(() => {
    if (terbuka) pulihkan();
  }, [terbuka]);

  // Pertanyaan dari tombol "Tanya Buddy" di halaman lain.
  const prosesAntre = useEffectEvent((teks: string) => {
    buddy.selesaiAntre();
    sudahPulihkan.current = true; // jangan timpa pertanyaan baru dengan percakapan lama
    void kirim(teks);
  });
  useEffect(() => {
    if (antre) prosesAntre(antre.teks);
  }, [antre]);

  // Jendela ditutup → berhenti bicara.
  useEffect(() => {
    if (!terbuka) hentikanSuara();
  }, [terbuka]);

  // Esc menutup jendela.
  useEffect(() => {
    if (!terbuka) return;
    const tekan = (e: KeyboardEvent) => e.key === "Escape" && buddy.tutup();
    window.addEventListener("keydown", tekan);
    return () => window.removeEventListener("keydown", tekan);
  }, [terbuka]);

  return (
    <>
      <TombolBuddy halaman={halaman} terbuka={terbuka} mengirim={mengirim} />
      <AnimatePresence>
        {terbuka && (
          <motion.div
            key="jendela"
            role="dialog"
            aria-label="Chat dengan AI Buddy"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            style={{ transformOrigin: "bottom right" }}
            className="buddy-jendela fixed inset-0 z-50 flex flex-col overflow-hidden sm:inset-auto sm:right-6 sm:bottom-6 sm:h-[min(640px,calc(100dvh-5rem))] sm:w-[400px] sm:rounded-2xl"
          >
            <Kepala
              mengirim={mengirim}
              mode={mode}
              onRiwayat={() => setMode((m) => (m === "riwayat" ? "chat" : "riwayat"))}
              onBaru={percakapanBaru}
              suara={suara}
              onSuara={gantiSuara}
            />
            {mode === "riwayat" ? (
              <Riwayat aktif={convId} onPilih={muat} onBaru={percakapanBaru} onHapus={(id) => id === convId && percakapanBaru()} />
            ) : (
              <>
                <DaftarPesan
                  pesan={pesan}
                  memuat={buka.isPending}
                  nama={nama}
                  halaman={halaman}
                  onSaran={(t) => void kirim(t)}
                  onUlang={ulangi}
                  dibaca={dibaca}
                  onBaca={(p) => {
                    if (dibaca === p.kunci) return diamkan();
                    bacakan(p.kunci, p.isi);
                  }}
                />
                <Masukan mengirim={mengirim} terbuka={terbuka} onKirim={(t) => void kirim(t)} onStop={() => pembatal.current?.abort()} />
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/* ------------------------------------------------------------------------------------------ */

function TombolBuddy({
  halaman,
  terbuka,
  mengirim,
}: {
  halaman: HalamanBuddy | null;
  terbuka: boolean;
  mengirim: boolean;
}) {
  const [colek, setColek] = useState<string | null>(null);
  const sorot = useSorotan();
  const tadiSorot = useRef<string | null>(null);

  // Sekali per halaman per sesi tab: Buddy menyapa lewat gelembung kecil.
  useEffect(() => {
    if (!halaman || terbuka) return;
    const k = `buddy:colek:${halaman}`;
    if (sessionStorage.getItem(k)) return;
    const muncul = window.setTimeout(() => {
      sessionStorage.setItem(k, "1");
      setColek(KONTEKS[halaman].colek);
    }, 1500);
    return () => window.clearTimeout(muncul);
  }, [halaman, terbuka]);

  // Selesai merayakan naik level/rank → Buddy ikut kasih selamat.
  useEffect(() => {
    if (sorot) {
      tadiSorot.current = sorot.jenis === "rank" ? `Rank ${sorot.rank}! Kamu makin gila 🏆` : `Level ${sorot.level}! Mantap, gas terus 🔥`;
      return;
    }
    if (tadiSorot.current) {
      const teks = tadiSorot.current;
      tadiSorot.current = null;
      const t = window.setTimeout(() => setColek(teks), 300);
      return () => window.clearTimeout(t);
    }
  }, [sorot]);

  // Gelembung hilang sendiri.
  useEffect(() => {
    if (!colek) return;
    const t = window.setTimeout(() => setColek(null), 7000);
    return () => window.clearTimeout(t);
  }, [colek]);

  const tanpaNavBawah = halaman === "awakening";

  return (
    <div
      className={cn(
        "fixed right-4 z-40 flex flex-col items-end gap-2 md:right-6 md:bottom-6",
        tanpaNavBawah ? "bottom-5" : "bottom-[calc(4.75rem+env(safe-area-inset-bottom))]",
        terbuka && "pointer-events-none opacity-0",
      )}
    >
      <AnimatePresence>
        {colek && !terbuka && (
          <motion.div
            key={colek}
            initial={{ opacity: 0, y: 8, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.95 }}
            className="relative max-w-60 rounded-2xl rounded-br-sm border border-neon/40 bg-popover/95 py-2 pr-7 pl-3 text-sm backdrop-blur"
          >
            <button type="button" className="text-left" onClick={() => {
              setColek(null);
              buddy.buka();
            }}>
              {colek}
            </button>
            <button
              type="button"
              aria-label="Tutup sapaan Buddy"
              className="absolute top-1.5 right-1.5 rounded p-0.5 text-muted-foreground hover:text-foreground"
              onClick={() => setColek(null)}
            >
              <X className="size-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      <motion.button
        type="button"
        onClick={() => {
              setColek(null);
              buddy.buka();
            }}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        aria-label="Buka chat AI Buddy"
        className="buddy-tombol group relative flex items-center gap-2 rounded-full p-1.5 xl:pr-4"
      >
        <span className="relative grid size-11 place-items-center rounded-full bg-background/80">
          <AvatarBuddy className="size-9" mikir={mengirim} />
          <span className="absolute right-0 bottom-0 size-3 rounded-full border-2 border-background bg-chart-3" />
        </span>
        <span className="hidden text-sm font-semibold text-foreground xl:inline">Tanya Buddy</span>
      </motion.button>
    </div>
  );
}

function Kepala({
  mengirim,
  mode,
  onRiwayat,
  onBaru,
  suara,
  onSuara,
}: {
  mengirim: boolean;
  mode: "chat" | "riwayat";
  onRiwayat: () => void;
  onBaru: () => void;
  suara: boolean;
  onSuara: () => void;
}) {
  return (
    <header className="flex items-center gap-3 border-b border-border px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
      <span className="relative">
        <AvatarBuddy className="size-10" mikir={mengirim} />
        <span className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-popover bg-chart-3" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 font-semibold">
          Buddy
          <span className="rounded bg-violet/20 px-1.5 py-px text-[10px] font-bold tracking-wider text-violet">AI</span>
        </p>
        <p className="sys-text truncate text-[11px] text-muted-foreground">
          {mengirim ? <span className="text-neon">lagi ngetik...</span> : "Teman latihanmu · siap bantu"}
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Bacakan jawaban Buddy"
        title={suara ? "Suara Buddy nyala" : "Suara Buddy mati"}
        aria-pressed={suara}
        className={cn(suara && "bg-neon/15 text-neon")}
        onClick={onSuara}
      >
        {suara ? <Volume2 /> : <VolumeX />}
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Riwayat percakapan"
        aria-pressed={mode === "riwayat"}
        className={cn(mode === "riwayat" && "bg-neon/15 text-neon")}
        onClick={onRiwayat}
      >
        <History />
      </Button>
      <Button variant="ghost" size="icon-sm" aria-label="Percakapan baru" onClick={onBaru}>
        <MessageSquarePlus />
      </Button>
      <Button variant="ghost" size="icon-sm" aria-label="Tutup chat" onClick={buddy.tutup}>
        <X />
      </Button>
    </header>
  );
}

function Mikir() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setI((x) => (x + 1) % TEKS_MIKIR.length), 1600);
    return () => window.clearInterval(t);
  }, []);
  return (
    <span className="flex items-center gap-2 text-muted-foreground">
      <span className="flex gap-1" aria-hidden>
        {[0, 1, 2].map((n) => (
          <span key={n} className="buddy-titik size-1.5 rounded-full bg-neon" style={{ animationDelay: `${n * 0.15}s` }} />
        ))}
      </span>
      <span className="text-xs">{TEKS_MIKIR[i]}</span>
    </span>
  );
}

function LayarSapa({
  nama,
  halaman,
  onSaran,
}: {
  nama: string;
  halaman: HalamanBuddy | null;
  onSaran: (t: string) => void;
}) {
  const k = KONTEKS[halaman ?? "status"];
  const [seru] = useState(() => SARAN_SERU[Math.floor(Math.random() * SARAN_SERU.length)]);
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-5 py-6 text-center">
      <AvatarBuddy className="buddy-mengambang size-16" />
      <div className="space-y-1.5">
        <p className="text-lg font-semibold">Hai, {nama}! Aku Buddy 👋</p>
        <p className="text-sm text-muted-foreground">{k.sapa}</p>
      </div>
      <div className="flex w-full flex-col gap-2">
        {[...k.saran, seru].map((s, i) => (
          <motion.button
            key={s}
            type="button"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 + i * 0.06 }}
            onClick={() => onSaran(s)}
            className="rounded-xl border border-border bg-card/60 px-3.5 py-2.5 text-left text-sm transition-colors hover:border-neon/50 hover:bg-neon/10"
          >
            {s}
          </motion.button>
        ))}
      </div>
    </div>
  );
}

function DaftarPesan({
  pesan,
  memuat,
  nama,
  halaman,
  onSaran,
  onUlang,
  dibaca,
  onBaca,
}: {
  pesan: Pesan[];
  memuat: boolean;
  nama: string;
  halaman: HalamanBuddy | null;
  onSaran: (t: string) => void;
  onUlang: (p: Pesan) => void;
  dibaca: string | null;
  onBaca: (p: Pesan) => void;
}) {
  const wadah = useRef<HTMLDivElement>(null);
  const ikuti = useRef(true);
  const jumlah = pesan.length;
  const akhir = pesan.at(-1);

  // Ikuti jawaban yang sedang mengalir, kecuali user sengaja menggulir ke atas.
  useEffect(() => {
    const el = wadah.current;
    if (el && ikuti.current) el.scrollTop = el.scrollHeight;
  }, [akhir?.isi, akhir?.status]);
  useEffect(() => {
    ikuti.current = true; // pesan baru → kembali ke bawah
    const el = wadah.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [jumlah]);

  if (memuat) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Mikir />
      </div>
    );
  }
  if (jumlah === 0) return <LayarSapa nama={nama} halaman={halaman} onSaran={onSaran} />;

  return (
    <div
      ref={wadah}
      className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4"
      aria-live="polite"
      onScroll={(e) => {
        const el = e.currentTarget;
        ikuti.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
      }}
    >
      {pesan.map((p) =>
        p.role === "user" ? (
          <motion.div key={p.kunci} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end">
            <p className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-3.5 py-2 text-sm whitespace-pre-wrap text-primary-foreground">
              {p.isi}
            </p>
          </motion.div>
        ) : (
          <motion.div key={p.kunci} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex items-end gap-2">
            <AvatarBuddy className="mb-0.5 size-7" mikir={p.status === "mikir"} />
            <div
              className={cn(
                "max-w-[85%] rounded-2xl rounded-bl-md border px-3.5 py-2.5 text-sm leading-relaxed text-foreground/90",
                p.status === "galat" ? "border-destructive/40 bg-destructive/10" : "border-border bg-card/80",
              )}
            >
              {p.status === "mikir" && !p.isi && <Mikir />}
              {p.isi && <IsiPesan teks={p.isi} />}
              {p.status === "mengalir" && <span className="buddy-kursor" aria-hidden />}
              {p.status === "berhenti" && (
                <p className={cn("text-xs text-muted-foreground", p.isi && "mt-1.5")}>Dihentikan.</p>
              )}
              {p.isi && (!p.status || p.status === "berhenti") && (
                <button
                  type="button"
                  onClick={() => onBaca(p)}
                  className="mt-1 -mb-1 -ml-1.5 flex min-h-8 items-center gap-1.5 rounded-md px-1.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  {dibaca === p.kunci ? <Square className="size-3 fill-current" /> : <Volume2 className="size-3.5" />}
                  {dibaca === p.kunci ? "Berhenti" : "Dengarkan"}
                </button>
              )}
              {p.status === "galat" && (
                <div className={cn("space-y-2", p.isi && "mt-2")}>
                  <p className="text-xs text-destructive">{p.galat}</p>
                  {p.tanya && (
                    <Button size="xs" variant="outline" onClick={() => onUlang(p)}>
                      <RotateCcw /> Coba lagi
                    </Button>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        ),
      )}
    </div>
  );
}

function Masukan({
  mengirim,
  terbuka,
  onKirim,
  onStop,
}: {
  mengirim: boolean;
  terbuka: boolean;
  onKirim: (t: string) => void;
  onStop: () => void;
}) {
  const [teks, setTeks] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);

  // Fokus otomatis di layar lebar saja (di HP keyboard langsung menutupi layar).
  useEffect(() => {
    if (terbuka && window.matchMedia("(min-width: 640px)").matches) area.current?.focus();
  }, [terbuka]);

  function sesuaikanTinggi() {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }

  function kirim() {
    if (!teks.trim() || mengirim) return;
    onKirim(teks);
    setTeks("");
    requestAnimationFrame(sesuaikanTinggi);
  }

  return (
    <div className="border-t border-border px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="flex items-end gap-2 rounded-2xl border border-input bg-input/20 p-1.5 pl-3.5 transition-colors focus-within:border-neon/60">
        <textarea
          ref={area}
          rows={1}
          value={teks}
          maxLength={BATAS_PESAN}
          placeholder="Tanya apa aja soal latihan & nutrisi..."
          aria-label="Pesan untuk Buddy"
          className="max-h-33 min-h-8 flex-1 resize-none bg-transparent py-1.5 text-base outline-none placeholder:text-muted-foreground sm:text-sm"
          onChange={(e) => {
            setTeks(e.target.value);
            sesuaikanTinggi();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              kirim();
            }
          }}
        />
        {mengirim ? (
          <Button size="icon" variant="secondary" aria-label="Hentikan jawaban" className="rounded-xl" onClick={onStop}>
            <Square className="fill-current" />
          </Button>
        ) : (
          <Button size="icon" aria-label="Kirim pesan" className="rounded-xl" disabled={!teks.trim()} onClick={kirim}>
            <ArrowUp />
          </Button>
        )}
      </div>
      <p className="mt-1.5 text-center text-[10px] text-muted-foreground">
        Buddy bisa keliru. Untuk cedera atau kondisi medis, tanya tenaga ahli.
      </p>
    </div>
  );
}

function Riwayat({
  aktif,
  onPilih,
  onBaru,
  onHapus,
}: {
  aktif: string | null;
  onPilih: (id: string) => void;
  onBaru: () => void;
  onHapus: (id: string) => void;
}) {
  const daftar = useDaftarPercakapan(true);
  const hapus = useHapusPercakapan();
  const kini = useKini(60_000);

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex items-center justify-between px-4 pt-4 pb-2">
        <p className="sys-label">Riwayat obrolan</p>
        <Button size="xs" variant="outline" onClick={onBaru}>
          <MessageSquarePlus /> Baru
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto overscroll-contain px-2 pb-3">
        {daftar.isPending && <p className="px-2 py-3 text-sm text-muted-foreground">Memuat...</p>}
        {daftar.isError && <p className="px-2 py-3 text-sm text-destructive">{daftar.error.message}</p>}
        {daftar.data?.length === 0 && (
          <p className="px-2 py-3 text-sm text-muted-foreground">Belum ada obrolan. Mulai tanya sesuatu!</p>
        )}
        <ul className="space-y-1">
          {daftar.data?.map((c) => (
            <li
              key={c.id}
              className={cn(
                "group flex items-center gap-1 rounded-lg pr-1 transition-colors hover:bg-muted/60",
                c.id === aktif && "bg-neon/10",
              )}
            >
              <button type="button" className="min-w-0 flex-1 px-2.5 py-2 text-left" onClick={() => onPilih(c.id)}>
                <p className="truncate text-sm">{c.judul ?? "Obrolan"}</p>
                <p className="sys-text text-[11px] text-muted-foreground">{waktuRelatif(c.updated_at, kini)}</p>
              </button>
              <TombolYakin
                size="xs"
                labelYakin="Hapus"
                aria-label={`Hapus obrolan ${c.judul ?? ""}`}
                disabled={hapus.isPending}
                onYakin={() => hapus.mutate(c.id, { onSuccess: () => onHapus(c.id) })}
              >
                <Trash2 />
              </TombolYakin>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
