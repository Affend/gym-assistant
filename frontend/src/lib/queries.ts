"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, ApiError } from "@/lib/api";
import type { DetailPercakapan, Percakapan } from "@/lib/chat";
import type {
  AwakeningIn,
  AwakeningOut,
  Checkout,
  DaftarPaket,
  JadwalMenu,
  LanggananSaya,
  Periode,
  DaftarProgram,
  DaftarUserAdmin,
  Gerakan,
  Hadiah,
  Jadwal,
  Profile,
  ProfileIn,
  ProfileUbah,
  ProgresProgram,
  Quest,
  RingkasanAdmin,
  SaranProgram,
  Sesi,
  SesiRingkas,
  SetIn,
  SetLatihan,
  Status,
  User,
  UserAdmin,
  XpEvent,
} from "@/lib/types";
import { useTerimaHadiah } from "@/components/system/notifikasi";

export const kunci = {
  me: ["auth", "me"] as const,
  opsiMasuk: ["auth", "opsi"] as const,
  // Semua data milik user di bawah ["me", ...] supaya bisa disegarkan sekaligus setelah dapat XP.
  status: ["me", "status"] as const,
  profil: ["me", "profile"] as const,
  progres: ["me", "progres-program"] as const,
  saranProgram: ["me", "saran-program"] as const,
  xp: ["me", "xp"] as const,
  jadwal: ["me", "jadwal"] as const,
  langganan: ["me", "langganan"] as const,
  menu: ["me", "menu"] as const,
  paket: ["langganan", "paket"] as const,
  quest: ["quests"] as const,
  sesiAktif: ["workouts", "aktif"] as const,
  riwayat: ["workouts", "riwayat"] as const,
  program: ["program"] as const,
  gerakan: ["exercises"] as const,
  percakapan: ["chat", "percakapan"] as const,
  admin: ["admin"] as const,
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

/** Cara masuk yang aktif di backend (tombol Google hanya tampil kalau sudah dikonfigurasi). */
export function useOpsiMasuk() {
  return useQuery({
    queryKey: kunci.opsiMasuk,
    queryFn: ({ signal }) => api<{ google: boolean }>("/auth/opsi", { signal }),
    staleTime: Infinity,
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
    mutationFn: (body: ProfileIn | ProfileUbah) => api<Profile>("/me/profile", { method: "PUT", body }),
    onSuccess: (profil) => {
      qc.setQueryData(kunci.profil, profil);
      qc.setQueryData<User | null>(kunci.me, (u) => (u ? { ...u, sudah_onboarding: true } : u));
      void qc.invalidateQueries({ queryKey: kunci.progres });
      void qc.invalidateQueries({ queryKey: kunci.saranProgram });
    },
  });
}

// ---------------------------------------------------------------- profil & fokus latihan

export function useProfil(enabled = true) {
  return useQuery({
    queryKey: kunci.profil,
    queryFn: ({ signal }) => api<Profile>("/me/profile", { signal }),
    enabled,
  });
}

/** Perkembangan sejak program saat ini dimulai — dilihat dulu sebelum ganti fokus. */
export function useProgresProgram(enabled = true) {
  return useQuery({
    queryKey: kunci.progres,
    queryFn: ({ signal }) => api<ProgresProgram>("/me/progres-program", { signal }),
    enabled,
  });
}

/**
 * Cocok tidaknya tiap program dengan IMT. `tubuh` null = pakai data profil.
 * Lewat POST supaya tinggi & berat tidak masuk URL.
 */
export function useSaranProgram(tubuh: { tinggi_cm: number; berat_kg: number } | null, enabled = true) {
  return useQuery({
    queryKey: [...kunci.saranProgram, tubuh?.tinggi_cm ?? null, tubuh?.berat_kg ?? null],
    queryFn: ({ signal }) => api<SaranProgram>("/me/saran-program", { body: tubuh ?? {}, signal }),
    enabled,
  });
}

function useSegarkanProfil() {
  const qc = useQueryClient();
  return (profil: Profile) => {
    qc.setQueryData(kunci.profil, profil);
    // Jadwal, target nutrisi, progres, dan saran program ikut berubah.
    void qc.invalidateQueries({ queryKey: ["me"], predicate: (q) => q.queryKey[1] !== "profile" });
  };
}

export function useGantiProgram() {
  const segarkan = useSegarkanProfil();
  return useMutation({
    mutationFn: (program: string) => api<Profile>("/me/program", { method: "PUT", body: { program } }),
    onSuccess: segarkan,
  });
}

export function useCatatBerat() {
  const segarkan = useSegarkanProfil();
  return useMutation({
    mutationFn: (berat_kg: number) => api<Profile>("/me/berat", { body: { berat_kg } }),
    onSuccess: segarkan,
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

// --- Admin -------------------------------------------------------------------------------

export function useRingkasanAdmin() {
  return useQuery({
    queryKey: [...kunci.admin, "ringkasan"],
    queryFn: ({ signal }) => api<RingkasanAdmin>("/admin/ringkasan", { signal }),
  });
}

/** Lewat POST supaya nama/email yang dicari tidak masuk URL. */
export function useDaftarUserAdmin(cari: string, halaman: number) {
  return useQuery({
    queryKey: [...kunci.admin, "users", cari, halaman],
    queryFn: ({ signal }) => api<DaftarUserAdmin>("/admin/users/cari", { body: { cari, halaman }, signal }),
    placeholderData: (lama) => lama,
  });
}

export function useBuatUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { nama: string; email: string; password: string }) => api<UserAdmin>("/admin/users", { body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: kunci.admin }),
  });
}

// --- Langganan ---

export function useDaftarPaket() {
  return useQuery({
    queryKey: kunci.paket,
    queryFn: ({ signal }) => api<DaftarPaket>("/langganan/paket", { signal }),
    staleTime: 10 * 60_000,
  });
}

/** Paket yang berlaku untuk user ini (saat pembayaran belum dipasang: semua fitur terbuka). */
export function useLangganan(enabled = true) {
  return useQuery({
    queryKey: kunci.langganan,
    queryFn: ({ signal }) => api<LanggananSaya>("/langganan/saya", { signal }),
    enabled,
    staleTime: 60_000,
  });
}

export function useCheckout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { paket: "premium" | "pro"; periode: Periode }) =>
      api<Checkout>("/langganan/checkout", { body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: kunci.langganan }),
  });
}

export function useBayarUji() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (orderId: string) => api<LanggananSaya>(`/langganan/uji/${encodeURIComponent(orderId)}`, { method: "POST" }),
    onSuccess: (data) => {
      qc.setQueryData(kunci.langganan, data);
      void qc.invalidateQueries({ queryKey: kunci.menu });
    },
  });
}

export function useMenu() {
  return useQuery({
    queryKey: kunci.menu,
    queryFn: ({ signal }) => api<JadwalMenu>("/me/menu", { signal }),
  });
}
