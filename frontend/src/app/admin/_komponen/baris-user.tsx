import { ChevronDown } from "lucide-react";

import { fmtAngka, tanggalKalender } from "@/lib/format";
import { namaProgram } from "@/lib/program";
import type { UserAdmin } from "@/lib/types";

const fmtTanggal = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });

/** Satu pengguna: ringkas saat tertutup, data lengkap saat dibuka. */
export function BarisUser({ u }: { u: UserAdmin }) {
  const data: [string, string][] = [
    ["Program", u.program ? namaProgram(u.program) : "Belum isi profil"],
    ["Jenis kelamin", u.jenis_kelamin ? (u.jenis_kelamin === "pria" ? "Pria" : "Wanita") : "-"],
    ["Usia", u.usia !== null ? `${u.usia} tahun` : "-"],
    ["Tinggi", u.tinggi_cm !== null ? `${fmtAngka(u.tinggi_cm)} cm` : "-"],
    ["Berat", u.berat_kg !== null ? `${fmtAngka(u.berat_kg)} kg` : "-"],
    ["Total XP", fmtAngka(u.total_xp)],
    ["Streak", `${u.streak_hari} hari`],
    ["Sesi latihan", fmtAngka(u.jumlah_sesi)],
    ["Terakhir aktif", u.terakhir_aktif ? tanggalKalender(u.terakhir_aktif) : "Belum pernah"],
    ["Bergabung", fmtTanggal.format(new Date(u.created_at))],
  ];
  return (
    <li>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3 py-3 [&::-webkit-details-marker]:hidden">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold">
            {u.nama.charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2 text-sm font-medium">
              <span className="truncate">{u.nama}</span>
              {u.is_admin && (
                <span className="shrink-0 rounded-sm bg-neon/15 px-1.5 text-[11px] font-semibold text-neon">Admin</span>
              )}
            </span>
            <span className="block truncate text-xs text-muted-foreground">{u.email}</span>
          </span>
          <span className="shrink-0 text-right text-xs tabular-nums">
            Lv {u.level} · {u.rank}
          </span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
        </summary>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 pb-4 sm:grid-cols-5 sm:pl-12">
          {data.map(([k, v]) => (
            <div key={k}>
              <dt className="text-[11px] text-muted-foreground">{k}</dt>
              <dd className="text-sm">{v}</dd>
            </div>
          ))}
        </dl>
      </details>
    </li>
  );
}
