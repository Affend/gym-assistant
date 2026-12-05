import { NextResponse, type NextRequest } from "next/server";

/**
 * Cek optimis berbasis keberadaan cookie sesi (tanpa memvalidasi JWT — itu tugas backend).
 * - Belum ada cookie → halaman dalam diarahkan ke /login.
 * - Sudah ada cookie → /login & /register diarahkan ke /.
 * Kalau cookie ternyata kedaluwarsa, halaman dalam memanggil /auth/logout (hapus cookie) lalu ke
 * /login, jadi tidak terjadi redirect bolak-balik.
 */
const COOKIE_SESI = "gym_session";
const HALAMAN_TAMU = new Set(["/login", "/register"]);

export function proxy(request: NextRequest) {
  const adaSesi = request.cookies.has(COOKIE_SESI);
  const halamanTamu = HALAMAN_TAMU.has(request.nextUrl.pathname);

  if (!adaSesi && !halamanTamu) {
    return NextResponse.redirect(new URL("/login", request.url));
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
