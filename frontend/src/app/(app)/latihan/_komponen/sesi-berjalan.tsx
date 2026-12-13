"use client";

import { cn } from "cn";
import { Camera, Check, MessageCircleQuestion, PlayCircle, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { DialogCaraGerakan } from "@/components/gerakan/cara-gerakan";
import { punyaPeraga } from "@/components/gerakan/peraga";
import { didukungKamera, KoreksiForm } from "@/components/kamera";
import { Field } from "@/components/system/field";
import { PesanGalat, SystemPanel } from "@/components/system/panel";
import { TombolYakin } from "@/components/system/tombol-yakin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { buddy } from "@/lib/buddy";
import { caraCatat, fmtAngka, fmtSet, jam, namaSplit } from "@/lib/format";
import { useKini } from "@/lib/kini";
import {
  useBatalkanSesi,
  useDaftarGerakan,
  useHapusSet,
  useQuestBoard,
  useSelesaiSesi,
  useTambahSet,
} from "@/lib/queries";
import type { Gerakan, Sesi, SetIn, SetLatihan } from "@/lib/types";

const MIN_SET_SESI = 3; // sama dengan backend: XP sesi butuh minimal 3 set

function fmtStopwatch(detik: number) {
  const j = Math.floor(detik / 3600);
  const m = Math.floor((detik % 3600) / 60);
  const s = detik % 60;
  const dd = (n: number) => String(n).padStart(2, "0");
  return j ? `${j}:${dd(m)}:${dd(s)}` : `${dd(m)}:${dd(s)}`;
}

/** Target dari quest latihan yang sedang aktif — jadi pengingat & pintasan pilih gerakan. */
function TargetQuest({ onPilih }: { onPilih: (exerciseId: number) => void }) {
  const board = useQuestBoard();
  const tugas = (board.data ?? [])
    .filter((q) => q.status === "aktif" && q.jenis !== "recovery")
    .flatMap((q) => q.tugas.map((t, i) => ({ q, t, p: q.progres[i] })));
  if (tugas.length === 0) return null;

  return (
    <div className="space-y-2">
      <p className="sys-label">Target quest</p>
      <div className="flex flex-wrap gap-2">
        {tugas.map(({ q, t, p }, i) => (
          <button
            key={`${q.id}-${i}`}
            type="button"
            disabled={!t.exercise_id}
            onClick={() => t.exercise_id && onPilih(t.exercise_id)}
            className={cn(
              "sys-text rounded-md border px-2 py-1 text-[11px] transition-colors",
              p?.tuntas
                ? "border-chart-3/50 text-chart-3"
                : "border-input text-foreground hover:border-neon/60 disabled:hover:border-input",
            )}
          >
            {p?.tuntas && <Check className="mr-1 inline size-3" />}
            {t.nama} {p ? `${fmtAngka(p.nilai)}/${fmtAngka(p.target)}` : ""}
            {t.target_rep && <span className="text-muted-foreground"> · {t.target_rep}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

function bacaAngka(teks: string, { min, maks, bulat }: { min: number; maks: number; bulat?: boolean }) {
  if (teks.trim() === "") return { nilai: null as number | null };
  const n = Number(teks);
  if (!Number.isFinite(n) || n < min || n > maks || (bulat && !Number.isInteger(n))) {
    return { nilai: null, galat: `Isi ${bulat ? "bilangan bulat " : ""}${min}–${maks}` };
  }
  return { nilai: n };
}

function FormSet({ sesi, gerakan }: { sesi: Sesi; gerakan: Gerakan[] }) {
  const tambah = useTambahSet(sesi.id);
  const [pilihan, setPilihan] = useState("");
  const [rep, setRep] = useState("");
  const [beban, setBeban] = useState("");
  const [durasi, setDurasi] = useState("");
  const [kamera, setKamera] = useState(false);
  const [lihatCara, setLihatCara] = useState(false);

  // Gerakan split sesi ini didahulukan di daftar.
  const kategori = [...new Set(gerakan.map((g) => g.kategori))].sort((a, b) =>
    a === sesi.split_hari ? -1 : b === sesi.split_hari ? 1 : 0,
  );
  const bawaan = gerakan.find((g) => g.kategori === sesi.split_hari) ?? gerakan[0];
  const g = gerakan.find((x) => String(x.id) === pilihan) ?? bawaan;
  const cara = g ? caraCatat(g.rep) : "rep";

  function pilih(id: number | string) {
    setPilihan(String(id));
    // Isi dengan set terakhir gerakan yang sama di sesi ini (biasanya diulang).
    const terakhir = [...sesi.sets].reverse().find((s) => String(s.exercise_id) === String(id));
    setRep(terakhir?.rep ? String(terakhir.rep) : "");
    setBeban(terakhir?.beban_kg ? String(terakhir.beban_kg) : "");
    const x = gerakan.find((e) => String(e.id) === String(id));
    const durasiDetik = terakhir?.durasi_detik ?? null;
    setDurasi(durasiDetik ? String(x && caraCatat(x.rep) === "menit" ? durasiDetik / 60 : durasiDetik) : "");
  }

  const r = bacaAngka(rep, { min: 1, maks: 1000, bulat: true });
  const b = bacaAngka(beban, { min: 0, maks: 1000 });
  const d = bacaAngka(durasi, cara === "menit" ? { min: 1, maks: 360 } : { min: 1, maks: 21600, bulat: true });
  const siap =
    !!g && (cara === "rep" ? r.nilai !== null && !r.galat && !b.galat : d.nilai !== null && !d.galat);

  function kirim(e: React.FormEvent) {
    e.preventDefault();
    if (!g || !siap) return;
    const body: SetIn =
      cara === "rep"
        ? { exercise_id: g.id, rep: r.nilai, beban_kg: b.nilai || null, durasi_detik: null }
        : {
            exercise_id: g.id,
            rep: null,
            beban_kg: null,
            durasi_detik: Math.round((d.nilai ?? 0) * (cara === "menit" ? 60 : 1)),
          };
    tambah.mutate(body, { onError: (err) => toast.error(err.message) });
  }

  return (
    <form onSubmit={kirim} className="space-y-4" noValidate>
      <TargetQuest onPilih={pilih} />

      <Field id="gerakan" label="Gerakan" hint={g ? `Target program: ${g.set} set × ${g.rep}` : undefined}>
        <Select value={g ? String(g.id) : ""} onValueChange={pilih}>
          <SelectTrigger id="gerakan" className="w-full">
            <SelectValue placeholder="Pilih gerakan" />
          </SelectTrigger>
          <SelectContent>
            {kategori.map((k) => (
              <SelectGroup key={k}>
                <SelectLabel>{namaSplit(k)}</SelectLabel>
                {gerakan
                  .filter((x) => x.kategori === k)
                  .map((x) => (
                    <SelectItem key={x.id} value={String(x.id)}>
                      {x.nama}
                    </SelectItem>
                  ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
        {g && (
          <div className="flex flex-wrap gap-x-4 gap-y-1.5">
            {punyaPeraga(g.nama) && (
              <button
                type="button"
                className="flex items-center gap-1.5 text-xs text-neon transition-colors hover:text-foreground"
                onClick={() => setLihatCara(true)}
              >
                <PlayCircle className="size-3.5" /> Lihat cara melakukannya
              </button>
            )}
            {didukungKamera(g.nama) && (
              <button
                type="button"
                className="flex items-center gap-1.5 text-xs text-neon transition-colors hover:text-foreground"
                onClick={() => setKamera(true)}
              >
                <Camera className="size-3.5" /> Cek form & hitung {cara === "rep" ? "rep" : "waktu"} pakai kamera
              </button>
            )}
            <button
              type="button"
              className="flex items-center gap-1.5 text-xs text-violet transition-colors hover:text-neon"
              onClick={() => buddy.tanya(`Gimana form ${g.nama} yang benar? Kasih poin pentingnya.`)}
            >
              <MessageCircleQuestion className="size-3.5" /> Tanya Buddy cara {g.nama} yang benar
            </button>
          </div>
        )}
      </Field>
      {lihatCara && g && <DialogCaraGerakan g={g} onTutup={() => setLihatCara(false)} />}
      {kamera && g && (
        <KoreksiForm
          nama={g.nama}
          onTutup={() => setKamera(false)}
          onPakai={(hasil) => {
            if ("rep" in hasil) setRep(String(hasil.rep));
            else setDurasi(String(hasil.detik));
            setKamera(false);
            toast.success("Hasil kamera dimasukkan ke form — cek lalu tekan Catat set.");
          }}
        />
      )}

      {cara === "rep" ? (
        <div className="grid grid-cols-2 gap-3">
          <Field id="rep" label="Repetisi" error={r.galat}>
            <Input
              id="rep"
              type="number"
              inputMode="numeric"
              min={1}
              placeholder="8"
              value={rep}
              aria-invalid={!!r.galat}
              onChange={(e) => setRep(e.target.value)}
            />
          </Field>
          <Field id="beban" label="Beban (kg)" error={b.galat} hint="Kosong = beban badan">
            <Input
              id="beban"
              type="number"
              inputMode="decimal"
              min={0}
              step={0.5}
              placeholder="0"
              value={beban}
              aria-invalid={!!b.galat}
              onChange={(e) => setBeban(e.target.value)}
            />
          </Field>
        </div>
      ) : (
        <Field id="durasi" label={cara === "menit" ? "Durasi (menit)" : "Durasi (detik)"} error={d.galat}>
          <Input
            id="durasi"
            type="number"
            inputMode="decimal"
            min={1}
            placeholder={cara === "menit" ? "20" : "60"}
            value={durasi}
            aria-invalid={!!d.galat}
            onChange={(e) => setDurasi(e.target.value)}
          />
        </Field>
      )}

      <Button type="submit" className="h-10 w-full font-semibold" disabled={!siap || tambah.isPending}>
        <Plus /> {tambah.isPending ? "Mencatat..." : "Catat set"}
      </Button>
    </form>
  );
}

function DaftarSet({ sesi }: { sesi: Sesi }) {
  const hapus = useHapusSet(sesi.id);
  const kelompok = new Map<number, SetLatihan[]>();
  for (const s of sesi.sets) kelompok.set(s.exercise_id, [...(kelompok.get(s.exercise_id) ?? []), s]);

  if (sesi.sets.length === 0) {
    return <p className="text-sm text-muted-foreground">Belum ada set. Catat set pertamamu di atas.</p>;
  }
  return (
    <div className="space-y-4">
      {[...kelompok.values()].map((sets) => (
        <div key={sets[0].exercise_id}>
          <p className="mb-1.5 text-sm font-semibold">{sets[0].nama}</p>
          <ul className="space-y-1">
            {sets.map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between gap-3 rounded-md border border-border bg-input/10 px-3 py-1.5"
              >
                <span className="sys-text text-xs text-muted-foreground">Set {s.set_ke}</span>
                <span className="sys-text flex-1 text-sm">{fmtSet(s)}</span>
                <span className="sys-text text-[11px] text-muted-foreground">{jam(s.created_at)}</span>
                <TombolYakin
                  size="xs"
                  labelYakin="Hapus"
                  aria-label={`Hapus set ${s.set_ke} ${s.nama}`}
                  disabled={hapus.isPending}
                  onYakin={() => hapus.mutate(s.id, { onError: (e) => toast.error(e.message) })}
                >
                  <Trash2 />
                </TombolYakin>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function SesiBerjalan({ sesi }: { sesi: Sesi }) {
  const gerakan = useDaftarGerakan();
  const selesai = useSelesaiSesi(sesi.id);
  const batal = useBatalkanSesi(sesi.id);
  const kini = useKini(1000);

  const lama = Math.max(0, Math.floor((kini - new Date(sesi.mulai).getTime()) / 1000));
  const volume = sesi.sets.reduce((n, s) => n + (s.rep ?? 0) * (s.beban_kg ?? 0), 0);

  return (
    <>
      <SystemPanel
        judul={`Sesi Berjalan · ${namaSplit(sesi.split_hari)}`}
        kanan={<span className="sys-text text-sm text-neon tabular-nums">{fmtStopwatch(lama)}</span>}
      >
        <div className="sys-text mb-5 grid grid-cols-3 gap-2 text-center">
          {[
            ["Set", String(sesi.sets.length)],
            ["Volume", `${fmtAngka(volume)} kg`],
            ["Mulai", jam(sesi.mulai)],
          ].map(([label, nilai]) => (
            <div key={label} className="rounded-md border border-border bg-input/10 py-2">
              <p className="text-[10px] tracking-widest text-muted-foreground uppercase">{label}</p>
              <p className="text-sm">{nilai}</p>
            </div>
          ))}
        </div>

        {gerakan.isPending && <p className="sys-text animate-pulse text-sm text-neon">Memuat gerakan...</p>}
        <PesanGalat>{gerakan.error?.message}</PesanGalat>
        {gerakan.data && <FormSet sesi={sesi} gerakan={gerakan.data} />}
      </SystemPanel>

      <SystemPanel judul="Set Tercatat">
        <DaftarSet sesi={sesi} />
      </SystemPanel>

      <div className="space-y-2">
        <Button
          className="h-11 w-full font-semibold"
          disabled={selesai.isPending || sesi.sets.length === 0}
          onClick={() =>
            selesai.mutate(undefined, {
              onError: (e) => toast.error(e.message),
            })
          }
        >
          <Check /> {selesai.isPending ? "Menghitung hasil..." : "Selesai latihan"}
        </Button>
        {sesi.sets.length > 0 && sesi.sets.length < MIN_SET_SESI && (
          <p className="text-center text-[11px] text-muted-foreground">
            XP sesi butuh minimal {MIN_SET_SESI} set — kurang {MIN_SET_SESI - sesi.sets.length} lagi.
          </p>
        )}
        <div className="flex justify-center">
          <TombolYakin
            labelYakin="Ya, batalkan & hapus semua set"
            disabled={batal.isPending}
            className="text-muted-foreground"
            onYakin={() => batal.mutate(undefined, { onError: (e) => toast.error(e.message) })}
          >
            <RotateCcw /> Batalkan sesi
          </TombolYakin>
        </div>
      </div>
    </>
  );
}
