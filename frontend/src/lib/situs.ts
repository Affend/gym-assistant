/**
 * Kontak pengelola untuk halaman publik. Diisi lewat environment variable (dibaca saat build),
 * supaya email pribadi tidak tertulis di kode.
 */
export const EMAIL_KONTAK = process.env.NEXT_PUBLIC_EMAIL_KONTAK?.trim() || null;
