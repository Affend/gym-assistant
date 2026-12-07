"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, ApiError } from "@/lib/api";
import type { DetailPercakapan, Percakapan } from "@/lib/chat";
import type {
  AwakeningIn,
  AwakeningOut,
  DaftarProgram,
  Gerakan,
  Hadiah,
  Jadwal,
  Profile,
  ProfileIn,
  Quest,
  Sesi,
  SesiRingkas,
  SetIn,
  SetLatihan,
  Status,
  User,
  XpEvent,
} from "@/lib/types";
import { useTerimaHadiah } from "@/components/system/notifikasi";

export const kunci = {
  me: ["auth", "me"] as const,
  // Semua data milik user di bawah ["me", ...] supaya bisa disegarkan sekaligus setelah dapat XP.
  status: ["me", "status"] as const,
  profil: ["me", "profile"] as const,
  xp: ["me", "xp"] as const,
  jadwal: ["me", "jadwal"] as const,
  quest: ["quests"] as const,
  sesiAktif: ["workouts", "aktif"] as const,
  riwayat: ["workouts", "riwayat"] as const,
  program: ["program"] as const,
  gerakan: ["exercises"] as const,
  percakapan: ["chat", "percakapan"] as const,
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

export function useRiwayatXp() {
  return useQuery({
    queryKey: kunci.xp,
    queryFn: ({ signal }) => api<XpEvent[]>("/me/xp?limit=12", { signal }),
  });
}

export function useJadwal() {
  return useQuery({
    queryKey: kunci.jadwal,
    queryFn: ({ signal }) => api<Jadwal>("/me/jadwal", { signal }),
  });
}

export function useDaftarProgram() {
  return useQuery({
    queryKey: kunci.program,
    queryFn: ({ signal }) => api<DaftarProgram>("/program", { signal }),
    staleTime: Infinity,
  });
}

export function useDaftarGerakan() {
  return useQuery({
    queryKey: kunci.gerakan,
    queryFn: ({ signal }) => api<Gerakan[]>("/exercises", { signal }),
    staleTime: Infinity,
  });
}

/** Quest Board. Pembukaan pertama tiap hari bisa beberapa detik (AI menyusun daily quest). */
export function useQuestBoard(enabled = true) {
  return useQuery({
    queryKey: kunci.quest,
    queryFn: ({ signal }) => api<Quest[]>("/quests", { signal }),
    enabled,
  });
}

export function useSesiAktif() {
  return useQuery({
    queryKey: kunci.sesiAktif,
    queryFn: ({ signal }) => api<Sesi | null>("/workouts/aktif", { signal }),
  });
}

export function useRiwayatSesi() {
  return useQuery({
    queryKey: kunci.riwayat,
    queryFn: ({ signal }) => api<SesiRingkas[]>("/workouts?limit=10", { signal }),
  });
}

// ---------------------------------------------------------------- onboarding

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

// ---------------------------------------------------------------- quest

export function useLaporQuest() {
  const terima = useTerimaHadiah();
  return useMutation({
    mutationFn: ({ id, tugas, nilai }: { id: number; tugas: number; nilai: number }) =>
      api<{ quest: Quest; hadiah: Hadiah }>(`/quests/${id}/lapor`, { body: { tugas, nilai } }),
    onSuccess: ({ hadiah }) => terima(hadiah, "Laporan tercatat"),
  });
}

export function useMulaiUjianRank() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<Quest>("/quests/ujian-rank", { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: kunci.quest }),
  });
}

// ---------------------------------------------------------------- workout logger

function useSegarkanSesi() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["workouts"] });
}

export function useMulaiSesi() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (split_hari: string | null) => api<Sesi>("/workouts", { body: { split_hari } }),
    onSuccess: (sesi) => qc.setQueryData(kunci.sesiAktif, sesi),
  });
}

export function useTambahSet(sesiId: number) {
  const qc = useQueryClient();
  const terima = useTerimaHadiah();
  return useMutation({
    mutationFn: (body: SetIn) =>
      api<{ set: SetLatihan; hadiah: Hadiah }>(`/workouts/${sesiId}/sets`, { body }),
    onSuccess: ({ set, hadiah }) => {
      qc.setQueryData<Sesi | null>(kunci.sesiAktif, (s) =>
        s && s.id === sesiId ? { ...s, sets: [...s.sets, set] } : s,
      );
      terima(hadiah, `${set.nama} set ${set.set_ke} tercatat`);
    },
  });
}

export function useHapusSet(sesiId: number) {
  const segarkan = useSegarkanSesi();
  const terima = useTerimaHadiah();
  return useMutation({
    mutationFn: (setId: number) =>
      api<Hadiah>(`/workouts/${sesiId}/sets/${setId}`, { method: "DELETE" }),
    onSuccess: (hadiah) => {
      void segarkan();
      terima(hadiah, "Set dihapus");
    },
  });
}

export function useSelesaiSesi(sesiId: number) {
  const qc = useQueryClient();
  const terima = useTerimaHadiah();
  return useMutation({
    mutationFn: () => api<{ sesi: Sesi; hadiah: Hadiah }>(`/workouts/${sesiId}/selesai`, { method: "POST" }),
    onSuccess: ({ hadiah }) => {
      qc.setQueryData(kunci.sesiAktif, null);
      void qc.invalidateQueries({ queryKey: ["workouts"] });
      terima(hadiah, "Sesi selesai");
    },
  });
}

export function useBatalkanSesi(sesiId: number) {
  const qc = useQueryClient();
  const terima = useTerimaHadiah();
  return useMutation({
    mutationFn: () => api<Hadiah>(`/workouts/${sesiId}`, { method: "DELETE" }),
    onSuccess: (hadiah) => {
      qc.setQueryData(kunci.sesiAktif, null);
      void qc.invalidateQueries({ queryKey: ["workouts"] });
      terima(hadiah, "Sesi dibatalkan");
    },
  });
}

// --- Chat AI Buddy -----------------------------------------------------------------------

export function useDaftarPercakapan(enabled: boolean) {
  return useQuery({
    queryKey: kunci.percakapan,
    queryFn: ({ signal }) => api<Percakapan[]>("/chat/conversations", { signal }),
    enabled,
  });
}

export function useBukaPercakapan() {
  return useMutation({
    mutationFn: (id: string) => api<DetailPercakapan>(`/chat/conversations/${id}`),
  });
}

export function useHapusPercakapan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/chat/conversations/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: kunci.percakapan }),
  });
}
