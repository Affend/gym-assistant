"use client";

import { KoneksiTerputus, MemuatSistem } from "@/components/system/panel";
import { useGerbang } from "@/lib/gerbang";

/**
 * Isi halaman aplikasi baru tampil setelah user dipastikan login & sudah Awakening.
 * Dipasang di tiap halaman (bukan di layout) supaya layout selalu merender `children` —
 * syarat validasi instant navigation Next.js.
 */
export function GerbangApp({ children }: { children: React.ReactNode }) {
  const me = useGerbang("dashboard");
  if (me.isError) return <KoneksiTerputus pesan={me.error.message} onUlang={() => me.refetch()} />;
  if (!me.data?.sudah_awakening) return <MemuatSistem />;
  return children;
}
