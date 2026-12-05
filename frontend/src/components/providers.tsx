"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { useState } from "react";

import { Toaster } from "@/components/ui/sonner";
import { ApiError } from "@/lib/api";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            // 4xx (belum login, data tidak ada, validasi) tidak akan berubah kalau diulang.
            retry: (gagal, error) =>
              !(error instanceof ApiError && error.status < 500) && gagal < 2,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      {/* Hormati setelan "kurangi animasi" di perangkat user. */}
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
      <Toaster theme="dark" position="top-center" richColors />
    </QueryClientProvider>
  );
}
