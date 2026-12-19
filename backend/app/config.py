"""
Konfigurasi backend — dibaca dari environment variable atau file backend/.env.
Salin backend/.env.example menjadi backend/.env lalu isi nilainya.
"""

import os
from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BACKEND_DIR.parent


def _folder_ai() -> Path:
    """Folder ai/ (Modelfile & contoh percakapan). Saat deploy ke Vercel hanya isi folder backend
    yang ikut, jadi skrip build (scripts/salin_ai.py) menyalinnya ke backend/ai."""
    asli = ROOT_DIR / "ai"
    return asli if (asli / "Modelfile").exists() else BACKEND_DIR / "ai"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Connection string Postgres (Supabase: pakai "Session pooler").
    # Kosongkan untuk mode offline — data diambil dari app/data/seed_data.py.
    database_url: str | None = None

    ollama_url: str = "http://127.0.0.1:11434"
    # Opsional: dikirim sebagai "Authorization: Bearer ..." — untuk Ollama di server lain yang
    # dilindungi kunci (reverse proxy / tunnel), mis. saat backend jalan di Vercel.
    ollama_api_key: str | None = None
    ollama_model: str = "gymbot"
    # Model embedding untuk pencarian makna (kosongkan untuk pakai kata kunci saja).
    ollama_embed_model: str = "qwen3-embedding:0.6b"
    # Jumlah pesan terakhir dalam satu percakapan yang ikut dikirim ke model.
    chat_history_limit: int = 10

    # Modelfile adalah satu-satunya sumber kepribadian Buddy (blok SYSTEM).
    modelfile_path: Path = _folder_ai() / "Modelfile"
    # Contoh percakapan; baris dengan "fewshot": true ikut dikirim sebagai contoh gaya jawaban.
    training_data_path: Path = _folder_ai() / "training_data.jsonl"

    # --- Auth ---
    # Kunci rahasia untuk menandatangani token login (minimal 32 karakter).
    jwt_secret: str | None = None
    jwt_expire_hours: int = 24 * 7
    # Sesi admin dibuat lebih pendek karena bisa melihat data semua orang.
    jwt_expire_hours_admin: int = 12
    # True saat production (HTTPS). Di Vercel selalu dianggap True (lihat cookie_aman).
    cookie_secure: bool = False

    # --- Masuk dengan Google (opsional) --- kosong = tombolnya tidak muncul.
    google_client_id: str | None = None
    google_client_secret: str | None = None
    # Alamat yang dibuka user, mis. https://gymku.com. Kosong = otomatis domain production Vercel
    # (atau http://localhost:3000 di komputer sendiri).
    public_url: str | None = None

    # --- Langganan berbayar (opsional) --- kosong = semua fitur terbuka gratis seperti biasa.
    # Server key Midtrans (dashboard Midtrans → Settings → Access Keys). Rahasia: hanya di backend.
    midtrans_server_key: str | None = None
    # False = sandbox (uang bohongan, untuk uji coba). True = transaksi sungguhan.
    midtrans_produksi: bool = False
    # Pembayaran pura-pura untuk uji di komputer sendiri (tombol "bayar" tanpa Midtrans).
    # Tidak pernah aktif di Vercel walau diisi true.
    pembayaran_uji: bool = False

    # Alamat frontend yang boleh memanggil API (format JSON list di .env).
    cors_origins: list[str] = ["http://localhost:3000"]

    @field_validator("database_url", "google_client_id", "google_client_secret", "public_url", "midtrans_server_key")
    @classmethod
    def _kosong_jadi_none(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return v.strip() or None

    @property
    def di_vercel(self) -> bool:
        return bool(os.environ.get("VERCEL"))

    @property
    def cookie_aman(self) -> bool:
        """Cookie hanya lewat HTTPS. Di Vercel dipaksa aktif supaya tidak bisa lupa diatur."""
        return self.cookie_secure or self.di_vercel

    @property
    def google_aktif(self) -> bool:
        return bool(self.google_client_id and self.google_client_secret)

    @property
    def uji_bayar(self) -> bool:
        return self.pembayaran_uji and not self.di_vercel

    @property
    def berbayar_aktif(self) -> bool:
        """Fitur berbayar baru dikunci kalau user memang bisa membayar."""
        return bool(self.midtrans_server_key) or self.uji_bayar

    @property
    def midtrans_snap_url(self) -> str:
        return ("https://app.midtrans.com" if self.midtrans_produksi else "https://app.sandbox.midtrans.com") + "/snap/v1/transactions"

    @property
    def alamat_publik(self) -> str:
        if self.public_url:
            return self.public_url.rstrip("/")
        if domain := os.environ.get("VERCEL_PROJECT_PRODUCTION_URL"):
            return f"https://{domain}"
        return "http://localhost:3000"

    @property
    def asal_tepercaya(self) -> set[str]:
        """Origin yang boleh mengirim perubahan data (selain domain API itu sendiri)."""
        return {*(a.rstrip("/") for a in self.cors_origins), self.alamat_publik}

    @property
    def ollama_headers(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {self.ollama_api_key}"} if self.ollama_api_key else {}

    @property
    def sqlalchemy_url(self) -> str | None:
        """URL Supabase/Postgres biasa → URL SQLAlchemy dengan driver psycopg 3."""
        url = self.database_url
        if not url:
            return None
        for prefix in ("postgresql://", "postgres://"):
            if url.startswith(prefix):
                return "postgresql+psycopg://" + url[len(prefix):]
        return url


@lru_cache
def get_settings() -> Settings:
    return Settings()
