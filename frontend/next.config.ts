import type { NextConfig } from "next";

// Backend FastAPI. Semua panggilan dari browser lewat /api/* (origin yang sama), jadi cookie
// sesi httpOnly ikut terkirim tanpa urusan CORS.
const BACKEND_URL = process.env.BACKEND_URL ?? "http://127.0.0.1:8000";

const DEV = process.env.NODE_ENV === "development";

/**
 * Content Security Policy: browser hanya boleh memuat kode dan mengirim data ke domain kita sendiri,
 * jadi skrip titipan tidak bisa mengirim data user ke luar.
 * - 'unsafe-inline' untuk skrip: halaman dirender statis (cacheComponents), dan nonce tidak bisa
 *   dipakai bersamanya (lihat dokumen Next.js "Content Security Policy").
 * - 'wasm-unsafe-eval' + blob: untuk deteksi pose MediaPipe; blob:/data: untuk tekstur 3D.
 */
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${DEV ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self' blob: data:${DEV ? " ws:" : ""}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(process.env.VERCEL ? ["upgrade-insecure-requests"] : []),
].join("; ");

const HEADER_PENGAMAN = [
  { key: "Content-Security-Policy", value: CSP },
  { key: "X-Frame-Options", value: "DENY" }, // situs lain tidak bisa membingkai halaman ini (clickjacking)
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(process.env.VERCEL ? [{ key: "Strict-Transport-Security", value: "max-age=63072000" }] : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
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
      // Respons /api punya header sendiri dari backend (app/middleware.py).
      { source: "/((?!api/).*)", headers: HEADER_PENGAMAN },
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
