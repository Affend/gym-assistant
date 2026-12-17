"use client";

import { ArrowLeft, ChevronLeft, ChevronRight, LogOut, Search, ShieldUser, UserPlus } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useState } from "react";

import { KeamananAkun } from "@/components/keamanan-akun";
import { JudulHalaman } from "@/components/system/judul";
import { KoneksiTerputus, MemuatSistem, PesanGalat, SystemPanel } from "@/components/system/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { keluar } from "@/lib/api";
import { fmtAngka } from "@/lib/format";
import { useGerbang } from "@/lib/gerbang";
import { namaProgram } from "@/lib/program";
import { useDaftarUserAdmin, useRingkasanAdmin } from "@/lib/queries";

import { BarisUser } from "./_komponen/baris-user";
import { FormUser } from "./_komponen/form-user";

function Ringkasan() {
  const r = useRingkasanAdmin();
  if (r.isError) return <PesanGalat>{r.error.message}</PesanGalat>;
  const d = r.data;
  const angka: [string, number | undefined][] = [
    ["Total pengguna", d?.total_user],
    ["Baru, 7 hari terakhir", d?.user_baru_7_hari],
    ["Aktif, 7 hari terakhir", d?.aktif_7_hari],
    ["Sesi latihan selesai", d?.total_sesi],
  ];
  const program = Object.entries(d?.per_program ?? {});
  return (
    <SystemPanel judul="Ringkasan">
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {angka.map(([label, n]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">{n === undefined ? "…" : fmtAngka(n)}</dd>
          </div>
        ))}
      </dl>
      {program.length > 0 && (
        <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
          Program dipakai: {program.map(([p, n]) => `${namaProgram(p)} ${n}`).join(" · ")}
        </p>
      )}
    </SystemPanel>
  );
}

function DaftarUser() {
  const [cari, setCari] = useState("");
  const [halaman, setHalaman] = useState(1);
  const q = useDaftarUserAdmin(useDeferredValue(cari.trim()), halaman);
  const d = q.data;
  const jumlahHalaman = d ? Math.max(1, Math.ceil(d.total / d.per_halaman)) : 1;

  return (
    <SystemPanel
      judul="Pengguna"
      kanan={d && <span className="text-xs text-muted-foreground tabular-nums">{fmtAngka(d.total)} akun</span>}
    >
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={cari}
          maxLength={100}
          onChange={(e) => {
            setCari(e.target.value);
            setHalaman(1);
          }}
          placeholder="Cari nama atau email"
          aria-label="Cari pengguna"
          autoComplete="off"
          className="h-10 pl-9"
        />
      </div>
      {q.isError && (
        <div className="mt-3">
          <PesanGalat>{q.error.message}</PesanGalat>
        </div>
      )}
      {q.isPending && <p className="py-6 text-center text-sm text-muted-foreground">Memuat pengguna...</p>}
      {d?.users.length === 0 && (
        <p className="py-6 text-center text-sm text-muted-foreground">Tidak ada pengguna yang cocok.</p>
      )}
      <ul className="mt-2 divide-y divide-border">
        {d?.users.map((u) => (
          <BarisUser key={u.id} u={u} />
        ))}
      </ul>
      {jumlahHalaman > 1 && (
        <div className="mt-3 flex items-center justify-between">
          <Button variant="outline" className="h-10" disabled={halaman <= 1} onClick={() => setHalaman(halaman - 1)}>
            <ChevronLeft /> Sebelumnya
          </Button>
          <span className="text-xs text-muted-foreground tabular-nums">
            {halaman} / {jumlahHalaman}
          </span>
          <Button
            variant="outline"
            className="h-10"
            disabled={halaman >= jumlahHalaman}
            onClick={() => setHalaman(halaman + 1)}
          >
            Berikutnya <ChevronRight />
          </Button>
        </div>
      )}
    </SystemPanel>
  );
}

export default function AdminPage() {
  const me = useGerbang("admin");
  const [tambah, setTambah] = useState(false);
  if (me.isError) return <KoneksiTerputus pesan={me.error.message} onUlang={() => me.refetch()} />;
  if (!me.data?.is_admin) return <MemuatSistem />;

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(3rem,env(safe-area-inset-bottom))]">
      <nav className="flex items-center justify-between" aria-label="Navigasi admin">
        <Button asChild variant="ghost" className="-ml-2 h-10">
          {me.data.sudah_awakening ? (
            <Link href="/">
              <ArrowLeft /> Ke aplikasi
            </Link>
          ) : (
            <Link href="/awakening">Isi profil latihan</Link>
          )}
        </Button>
        <Button variant="ghost" className="h-10" onClick={() => keluar()}>
          <LogOut /> Keluar
        </Button>
      </nav>
      <JudulHalaman
        ikon={ShieldUser}
        label="Admin"
        judul="Kelola pengguna"
        sub={me.data.email}
        kanan={
          !tambah && (
            <Button className="h-10 font-semibold" onClick={() => setTambah(true)}>
              <UserPlus /> Tambah pengguna
            </Button>
          )
        }
      />
      {tambah && <FormUser onTutup={() => setTambah(false)} />}
      <Ringkasan />
      <DaftarUser />
      <KeamananAkun me={me.data} />
    </main>
  );
}
