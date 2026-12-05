"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, ApiError } from "@/lib/api";
import type {
  AwakeningIn,
  AwakeningOut,
  DaftarProgram,
  Profile,
  ProfileIn,
  Status,
  User,
} from "@/lib/types";

export const kunci = {
  me: ["auth", "me"] as const,
  status: ["me", "status"] as const,
  profil: ["me", "profile"] as const,
  program: ["program"] as const,
};

/** User yang login, atau `null` kalau belum login / sesi kedaluwarsa. */
export function useMe() {
  return useQuery({
    queryKey: kunci.me,
    queryFn: async ({ signal }) => {
      try {
        return await api<User>("/auth/me", { signal });
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
  });
}

export function useStatus(enabled = true) {
  return useQuery({
    queryKey: kunci.status,
    queryFn: ({ signal }) => api<Status>("/me/status", { signal }),
    enabled,
  });
}

export function useDaftarProgram() {
  return useQuery({
    queryKey: kunci.program,
    queryFn: ({ signal }) => api<DaftarProgram>("/program", { signal }),
    staleTime: Infinity,
  });
}

export function useSimpanProfil() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ProfileIn) => api<Profile>("/me/profile", { method: "PUT", body }),
    onSuccess: (profil) => {
      qc.setQueryData(kunci.profil, profil);
      qc.setQueryData<User | null>(kunci.me, (u) => (u ? { ...u, sudah_onboarding: true } : u));
    },
  });
}

export function useAwakening() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AwakeningIn) => api<AwakeningOut>("/me/awakening", { body }),
    // `me.sudah_awakening` sengaja belum diubah di sini: layar hasil masih harus tampil.
    // Halaman Awakening yang menandainya saat user menekan tombol lanjut.
    onSuccess: (hasil) => qc.setQueryData(kunci.status, hasil.status),
  });
}
