"""
Gerbang berkunci di depan Ollama — supaya backend di Vercel bisa memakai gymbot di laptop ini
lewat tunnel (mis. Cloudflare Tunnel) tanpa membuka Ollama untuk semua orang.

Hanya request dengan header "Authorization: Bearer <OLLAMA_API_KEY>" yang diteruskan ke Ollama,
dan hanya endpoint yang dipakai backend (/api/chat, /api/embed, /api/tags). Jawaban streaming
diteruskan potong demi potong.

CARA PAKAI (dari folder utama, Ollama sudah jalan):
    $env:OLLAMA_API_KEY = "<kunci acak, sama dengan di Vercel>"
    backend\\.venv\\Scripts\\python ai\\gerbang_ollama.py           # dengar di 127.0.0.1:11435
lalu di terminal lain buka tunnel ke http://127.0.0.1:11435 (lihat README, bagian Deploy).

Buat kunci acak dengan:
    python -c "import secrets; print(secrets.token_urlsafe(32))"
"""

import hmac
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import requests

OLLAMA = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
KUNCI = os.environ.get("OLLAMA_API_KEY", "")
PORT = int(os.environ.get("GERBANG_PORT", "11435"))
DIIZINKAN = {("POST", "/api/chat"), ("POST", "/api/embed"), ("GET", "/api/tags")}
MAKS_BODY = 2 * 1024 * 1024  # 2 MB cukup untuk riwayat chat / teks embedding


class Gerbang(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def _tolak(self, kode: int, pesan: str) -> None:
        isi = pesan.encode()
        self.send_response(kode)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(isi)))
        self.end_headers()
        self.wfile.write(isi)

    def _terus(self, metode: str) -> None:
        if (metode, self.path) not in DIIZINKAN:
            return self._tolak(404, "tidak ada")
        token = self.headers.get("Authorization", "").removeprefix("Bearer ").strip()
        if not hmac.compare_digest(token.encode(), KUNCI.encode()):
            return self._tolak(401, "kunci salah")
        panjang = int(self.headers.get("Content-Length") or 0)
        if panjang > MAKS_BODY:
            return self._tolak(413, "terlalu besar")
        body = self.rfile.read(panjang) if panjang else None
        try:
            r = requests.request(
                metode,
                OLLAMA + self.path,
                data=body,
                headers={"Content-Type": "application/json"},
                stream=True,
                timeout=(5, 300),
            )
        except requests.RequestException:
            return self._tolak(502, "Ollama di laptop tidak bisa dihubungi")
        with r:
            self.send_response(r.status_code)
            self.send_header("Content-Type", r.headers.get("Content-Type", "application/json"))
            self.send_header("Transfer-Encoding", "chunked")
            self.end_headers()
            for potong in r.iter_content(chunk_size=None):
                if potong:
                    self.wfile.write(f"{len(potong):X}\r\n".encode() + potong + b"\r\n")
                    self.wfile.flush()
            self.wfile.write(b"0\r\n\r\n")

    def do_GET(self) -> None:
        self._terus("GET")

    def do_POST(self) -> None:
        self._terus("POST")

    def log_message(self, fmt: str, *args) -> None:  # tanpa isi request di log
        sys.stderr.write(f"{self.command} {self.path} -> {args[1] if len(args) > 1 else ''}\n")


if __name__ == "__main__":
    if len(KUNCI) < 24:
        sys.exit("Isi env OLLAMA_API_KEY dengan kunci acak minimal 24 karakter (lihat docstring).")
    print(f"Gerbang Ollama: http://127.0.0.1:{PORT} -> {OLLAMA} (perlu kunci)")
    ThreadingHTTPServer(("127.0.0.1", PORT), Gerbang).serve_forever()
