"""Lapisan pengaman HTTP. Ditulis sebagai ASGI murni supaya streaming jawaban Buddy tidak tertahan."""

import json
from urllib.parse import urlsplit

from app.config import get_settings

MAKS_BODY = 256 * 1024  # semua body API ini JSON kecil
METODE_AMAN = {"GET", "HEAD", "OPTIONS"}
HALAMAN_DOKUMEN = {"/docs", "/redoc", "/openapi.json", "/docs/oauth2-redirect"}


async def _tolak(send, kode: int, pesan: str) -> None:
    isi = json.dumps({"detail": pesan}).encode()
    await send({
        "type": "http.response.start", "status": kode,
        "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(isi)).encode())],
    })
    await send({"type": "http.response.body", "body": isi})


def _asal_sah(h: dict[bytes, bytes]) -> bool:
    """Request yang mengubah data hanya boleh datang dari halaman kita sendiri (cegah CSRF).
    Header Origin dan Sec-Fetch-Site diisi browser, tidak bisa dipalsukan oleh situs lain."""
    situs = h.get(b"sec-fetch-site", b"").decode("latin-1")
    if situs == "same-origin":
        return True
    asal = h.get(b"origin", b"").decode("latin-1")
    if not asal:
        return situs in ("", "none")  # bukan browser (mis. tes, curl): tidak membawa cookie korban
    if asal in get_settings().asal_tepercaya:
        return True
    host = {h.get(n, b"").decode("latin-1") for n in (b"host", b"x-forwarded-host")} - {""}
    return urlsplit(asal).netloc in host


class Pengaman:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        h = dict(scope["headers"])
        dokumen = scope["path"].removeprefix("/api") in HALAMAN_DOKUMEN

        async def kirim(pesan):
            if pesan["type"] == "http.response.start":
                kepala = list(pesan.get("headers", []))
                ada = {n.lower() for n, _ in kepala}
                tambah = {
                    b"x-content-type-options": b"nosniff",
                    b"x-frame-options": b"DENY",
                    b"referrer-policy": b"same-origin",
                    b"cache-control": b"no-store",  # data pribadi jangan disimpan cache mana pun
                }
                if not dokumen:
                    tambah[b"content-security-policy"] = b"default-src 'none'; frame-ancestors 'none'"
                if get_settings().cookie_aman:
                    tambah[b"strict-transport-security"] = b"max-age=63072000"
                kepala += [(n, v) for n, v in tambah.items() if n not in ada]
                pesan = {**pesan, "headers": kepala}
            await send(pesan)

        if scope["method"] not in METODE_AMAN and not _asal_sah(h):
            return await _tolak(kirim, 403, "Permintaan dari situs lain ditolak")

        panjang = h.get(b"content-length", b"0")
        if not panjang.isdigit() or int(panjang) > MAKS_BODY:
            return await _tolak(kirim, 413, "Data yang dikirim terlalu besar")

        diterima = 0

        async def terima():
            # Body tanpa Content-Length (chunked) tetap dibatasi: diputus begitu melewati batas.
            nonlocal diterima
            pesan = await receive()
            if pesan["type"] == "http.request":
                diterima += len(pesan.get("body", b""))
                if diterima > MAKS_BODY:
                    return {"type": "http.disconnect"}
            return pesan

        await self.app(scope, terima, kirim)
