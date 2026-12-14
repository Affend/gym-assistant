import type { NextConfig } from "next";

// Backend FastAPI. Semua panggilan dari browser lewat /api/* (origin yang sama), jadi cookie
// sesi httpOnly ikut terkirim tanpa urusan CORS.
const BACKEND_URL = process.env.BACKEND_URL ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    // File MediaPipe (±21 MB) jarang berubah: simpan lama di cache browser supaya kamera
    // tidak mengunduh ulang tiap dibuka (versinya dipatok di package.json).
    return [
      {
        source: "/mediapipe/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }],
      },
    ];
  },
  async rewrites() {
    // Di Vercel, /api/* sudah diarahkan ke service backend oleh vercel.json (sebelum sampai ke Next.js).
    if (process.env.VERCEL) return [];
    return [{ source: "/api/:path*", destination: `${BACKEND_URL}/:path*` }];
  },
};

export default nextConfig;
