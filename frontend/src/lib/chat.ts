/**
 * Chat AI Buddy: kirim pesan ke POST /chat/stream dan baca jawabannya bertahap (Server-Sent Events).
 * Format event dari backend: meta → token (berulang) → error (kalau Ollama bermasalah) → done.
 */
import { ApiError, pesanDari } from "@/lib/api";

export type HalamanBuddy = "status" | "quest" | "latihan" | "jadwal" | "gerakan" | "profil" | "awakening";

export type Percakapan = { id: string; judul: string | null; updated_at: string };
export type PesanTersimpan = { id: number; role: "user" | "assistant"; isi: string; created_at: string };
export type DetailPercakapan = Percakapan & { pesan: PesanTersimpan[] };

type Penangan = {
  onMeta: (conversationId: string) => void;
  onToken: (teks: string) => void;
  onGalat: (pesan: string) => void;
};

export async function streamChat(
  body: { pesan: string; conversation_id: string | null; halaman: HalamanBuddy | null },
  h: Penangan,
  signal: AbortSignal,
): Promise<void> {
  let res: Response;
  try {
    res = await fetch("/api/chat/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "same-origin",
      signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "Tidak bisa terhubung ke server. Pastikan backend menyala.");
  }

  if (!res.ok || !res.body) {
    const data: unknown = await res.json().catch(() => null);
    if (data === null && res.status >= 500) {
      throw new ApiError(res.status, "Tidak bisa terhubung ke server. Pastikan backend menyala.");
    }
    throw new ApiError(res.status, pesanDari(data, res.status));
  }

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let sisa = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    sisa += value.replaceAll("\r\n", "\n");
    let batas: number;
    while ((batas = sisa.indexOf("\n\n")) !== -1) {
      const blok = sisa.slice(0, batas);
      sisa = sisa.slice(batas + 2);
      let event = "message";
      let data = "";
      for (const baris of blok.split("\n")) {
        if (baris.startsWith("event:")) event = baris.slice(6).trim();
        else if (baris.startsWith("data:")) data += baris.slice(5).trim();
      }
      if (!data) continue;
      const isi = JSON.parse(data) as Record<string, unknown>;
      if (event === "meta") h.onMeta(String(isi.conversation_id));
      else if (event === "token") h.onToken(String(isi.teks ?? ""));
      else if (event === "error") h.onGalat(String(isi.pesan ?? "Buddy sedang tidak bisa menjawab."));
    }
  }
}
