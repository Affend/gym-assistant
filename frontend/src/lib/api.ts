/**
 * Klien API ke backend FastAPI lewat rewrite /api/* (lihat next.config.ts).
 * Cookie sesi httpOnly `gym_session` dikirim otomatis oleh browser.
 */

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// Nama field backend → label yang ramah dibaca di pesan error validasi (422).
const LABEL_FIELD: Record<string, string> = {
  email: "Email",
  password: "Password",
  password_baru: "Password baru",
  nama: "Nama",
  tanggal_lahir: "Tanggal lahir",
  tinggi_cm: "Tinggi badan",
  berat_kg: "Berat badan",
  aktivitas: "Aktivitas",
  program: "Program",
  zona_waktu: "Zona waktu",
  pushup_maks: "Push-up",
  plank_detik: "Plank",
};

type DetailValidasi = { loc?: (string | number)[]; msg?: string };

export function pesanDari(data: unknown, status: number): string {
  const detail = (data as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return (detail as DetailValidasi[])
      .map((d) => {
        const field = String(d.loc?.at(-1) ?? "");
        const pesan = (d.msg ?? "tidak valid").replace(/^Value error, /, "");
        return LABEL_FIELD[field] ? `${LABEL_FIELD[field]}: ${pesan}` : pesan;
      })
      .join(" · ");
  }
  if (status === 401) return "Sesi berakhir, silakan masuk lagi";
  if (status >= 500) return "Server sedang bermasalah, coba lagi sebentar lagi";
  return `Permintaan gagal (${status})`;
}

export async function api<T>(
  path: string,
  init: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers: init.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      credentials: "same-origin",
      signal: init.signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "Tidak bisa terhubung ke server. Pastikan backend menyala.");
  }

  if (res.status === 204) return undefined as T;
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    // Rewrite Next.js mengembalikan 500 tanpa JSON kalau backend mati.
    if (data === null && res.status >= 500) {
      throw new ApiError(res.status, "Tidak bisa terhubung ke server. Pastikan backend menyala.");
    }
    throw new ApiError(res.status, pesanDari(data, res.status));
  }
  return data as T;
}

/** Keluar: hapus cookie lalu muat ulang penuh supaya semua state di memori ikut bersih. */
export async function keluar(tujuan = "/login") {
  await api("/auth/logout", { method: "POST" }).catch(() => undefined);
  window.location.replace(tujuan);
}
