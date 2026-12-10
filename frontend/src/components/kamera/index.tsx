"use client";

import dynamic from "next/dynamic";

import { MemuatSistem } from "@/components/system/panel";

export type { HasilKamera } from "./koreksi-form";
export { didukungKamera } from "@/lib/pose/aturan";

/**
 * Layar koreksi form, dimuat hanya saat dibuka (MediaPipe & model pose cukup besar).
 * Pakai: `{buka && <KoreksiForm nama="Squat" onTutup={...} />}`.
 */
export const KoreksiForm = dynamic(() => import("./koreksi-form"), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-0 z-[60] flex bg-background/95 backdrop-blur-md">
      <MemuatSistem pesan="Menyiapkan kamera..." />
    </div>
  ),
});
