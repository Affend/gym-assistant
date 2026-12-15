"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { keluar } from "@/lib/api";
import { useMe } from "@/lib/queries";

/**
 * Pastikan user berada di halaman yang sesuai tahapannya:
 * belum login → /login, belum Awakening → /awakening, sudah Awakening → dashboard.
 * Admin yang belum Awakening diarahkan ke /admin (tidak wajib mengisi profil tubuh).
 */
export function useGerbang(halaman: "dashboard" | "awakening" | "admin", { tahan = false } = {}) {
  const me = useMe();
  const router = useRouter();
  const user = me.data;

  useEffect(() => {
    if (user === undefined || tahan) return; // masih memuat / gagal terhubung / sengaja ditahan
    if (user === null) {
      void keluar("/login"); // cookie ada tapi sesinya sudah tidak berlaku
    } else if (halaman === "admin") {
      if (!user.is_admin) router.replace("/");
    } else if (halaman === "dashboard" && !user.sudah_awakening) {
      router.replace(user.is_admin ? "/admin" : "/awakening");
    } else if (halaman === "awakening" && user.sudah_awakening) {
      router.replace("/");
    }
  }, [user, halaman, router, tahan]);

  return me;
}
