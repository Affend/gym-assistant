"""
Masuk dengan Google (OAuth 2.0 authorization code + PKCE, OpenID Connect).

Alurnya: /auth/google → halaman izin Google → /auth/google/callback. Kode dari Google ditukar
di server memakai client secret, jadi token Google tidak pernah menyentuh browser. Token Google
hanya dipakai sekali untuk membaca identitas, lalu dibuang — tidak disimpan.
"""

import base64
import hashlib
import secrets
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from urllib.parse import urlencode

import jwt
import requests

from app.config import get_settings
from app.security import kunci_rahasia

URL_IZIN = "https://accounts.google.com/o/oauth2/v2/auth"
URL_TOKEN = "https://oauth2.googleapis.com/token"
PENERBIT = ("https://accounts.google.com", "accounts.google.com")

COOKIE_GOOGLE = "gym_google"
UMUR_COOKIE = 600  # detik; waktu user memilih akun Google
_AUD = "gym-google"  # pembeda dari token sesi: cookie ini tidak bisa dipakai sebagai cookie login


class GoogleGagal(RuntimeError):
    """`kode` ditampilkan frontend sebagai pesan (lihat components/tombol-google.tsx)."""

    def __init__(self, kode: str):
        super().__init__(kode)
        self.kode = kode


@dataclass(frozen=True)
class AkunGoogle:
    sub: str
    email: str
    nama: str
    # True = Google sendiri yang mengelola alamat ini (Gmail / Google Workspace), jadi pemilik akun
    # Google pasti pemilik emailnya. Untuk email lain, verifikasinya bisa saja sudah lama berlalu.
    email_dikelola_google: bool


def _redirect_uri() -> str:
    return f"{get_settings().alamat_publik}/api/auth/google/callback"


def mulai(sambung_ke: str | None = None) -> tuple[str, str]:
    """Return (URL halaman izin Google, isi cookie pengaman)."""
    s = get_settings()
    state, nonce, verifier = (secrets.token_urlsafe(32) for _ in range(3))
    tantangan = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    url = URL_IZIN + "?" + urlencode({
        "client_id": s.google_client_id,
        "redirect_uri": _redirect_uri(),
        "response_type": "code",
        "scope": "openid email profile",
        "state": state,
        "nonce": nonce,
        "code_challenge": tantangan,
        "code_challenge_method": "S256",
        "prompt": "select_account",
    })
    cookie = jwt.encode(
        {
            "aud": _AUD, "state": state, "nonce": nonce, "verifier": verifier, "sambung": sambung_ke,
            "exp": datetime.now(UTC) + timedelta(seconds=UMUR_COOKIE),
        },
        kunci_rahasia(), algorithm="HS256",
    )
    return url, cookie


def baca_cookie(cookie: str | None, state: str | None) -> dict:
    """Pastikan jawaban ini kelanjutan dari klik di browser yang sama (cegah login paksa)."""
    try:
        isi = jwt.decode(
            cookie or "", kunci_rahasia(), algorithms=["HS256"], audience=_AUD,
            options={"require": ["exp", "aud", "state", "nonce", "verifier"]},
        )
    except jwt.InvalidTokenError as e:
        raise GoogleGagal("kedaluwarsa") from e
    if not state or not secrets.compare_digest(isi["state"].encode(), state.encode()):
        raise GoogleGagal("kedaluwarsa")
    return isi


def _tukar_kode(code: str, verifier: str) -> str:
    """Tukar kode dengan ID token. Dipisah supaya bisa diganti di tes."""
    s = get_settings()
    try:
        r = requests.post(
            URL_TOKEN,
            data={
                "code": code, "client_id": s.google_client_id, "client_secret": s.google_client_secret,
                "redirect_uri": _redirect_uri(), "grant_type": "authorization_code", "code_verifier": verifier,
            },
            timeout=10, allow_redirects=False,
        )
        r.raise_for_status()
        return r.json()["id_token"]
    except (requests.RequestException, ValueError, KeyError) as e:
        raise GoogleGagal("gagal") from e


def ambil_akun(code: str, isi_cookie: dict) -> AkunGoogle:
    token = _tukar_kode(code, isi_cookie["verifier"])
    try:
        # Tanda tangan tidak perlu dicek: token diterima langsung dari server Google lewat HTTPS,
        # bukan lewat browser (OpenID Connect Core 3.1.3.7 butir 6). Klaim lainnya tetap dicek.
        klaim = jwt.decode(
            token,
            options={
                "verify_signature": False, "verify_exp": True, "verify_aud": True, "verify_iss": True,
                "require": ["sub", "aud", "iss", "exp"],
            },
            audience=get_settings().google_client_id,
            issuer=PENERBIT,
            leeway=30,
        )
    except jwt.InvalidTokenError as e:
        raise GoogleGagal("gagal") from e
    if not secrets.compare_digest(str(klaim.get("nonce", "")).encode(), isi_cookie["nonce"].encode()):
        raise GoogleGagal("gagal")
    email = str(klaim.get("email", "")).strip().lower()
    if not email or len(email) > 255 or klaim.get("email_verified") is not True:
        raise GoogleGagal("email_belum_verifikasi")
    nama = str(klaim.get("name") or "").strip() or email.split("@")[0]
    return AkunGoogle(
        sub=str(klaim["sub"]), email=email, nama=nama[:100],
        email_dikelola_google=email.endswith("@gmail.com") or bool(klaim.get("hd")),
    )
