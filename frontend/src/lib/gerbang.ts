"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { keluar } from "@/lib/api";
import { useMe } from "@/lib/queries";

/**
 * Pastikan user berada di halaman yang sesuai tahapannya:
 * belum login → /login, belum Awakening → /awakening, sudah Awakening → dashboard.
 */
export function useGerbang(halaman: "dashboard" | "awakening", { tahan = false } = {}) {
  const me = useMe();
  const router = useRouter();
  const user = me.data;

  useEffect(() => {
    if (user === undefined || tahan) return; // masih memuat / gagal terhubung / sengaja ditahan
    if (user === null) {
      void keluar("/login"); // cookie ada tapi sesinya sudah tidak berlaku
    } else if (halaman === "dashboard" && !user.sudah_awakening) {
      router.replace("/awakening");
    } else if (halaman === "awakening" && user.sudah_awakening) {
      router.replace("/");
    }
  }, [user, halaman, router, tahan]);

  return me;
}
