import { NextResponse, type NextRequest } from "next/server";

/**
 * Cek optimis berbasis keberadaan cookie sesi (tanpa memvalidasi JWT — itu tugas backend).
 * - Halaman publik (beranda, kebijakan privasi) terbuka untuk siapa saja.
 * - Belum ada cookie → / diarahkan ke /beranda, halaman dalam lainnya ke /login.
 * - Sudah ada cookie → /login & /register diarahkan ke /.
 * Kalau cookie ternyata kedaluwarsa, halaman dalam memanggil /auth/logout (hapus cookie) lalu ke
 * /login, jadi tidak terjadi redirect bolak-balik.
 */
const COOKIE_SESI = "gym_session";
const HALAMAN_TAMU = new Set(["/login", "/register"]);
const HALAMAN_PUBLIK = new Set(["/beranda", "/privasi"]);

export function proxy(request: NextRequest) {
  if (HALAMAN_PUBLIK.has(request.nextUrl.pathname)) return NextResponse.next();

  const adaSesi = request.cookies.has(COOKIE_SESI);
  const halamanTamu = HALAMAN_TAMU.has(request.nextUrl.pathname);

  if (!adaSesi && !halamanTamu) {
    const tujuan = request.nextUrl.pathname === "/" ? "/beranda" : "/login";
    return NextResponse.redirect(new URL(tujuan, request.url));
  }
  if (adaSesi && halamanTamu) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Lewati /api (rewrite ke backend), aset Next.js, dan file statis (yang ada titik di namanya).
  matcher: ["/((?!api/|_next/static|_next/image|.*\\..*).*)"],
};
