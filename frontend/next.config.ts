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
  async rewrites() {
    // Di Vercel, /api/* sudah diarahkan ke service backend oleh vercel.json (sebelum sampai ke Next.js).
    if (process.env.VERCEL) return [];
    return [{ source: "/api/:path*", destination: `${BACKEND_URL}/:path*` }];
  },
};

export default nextConfig;
