"""
Konfigurasi backend — dibaca dari environment variable atau file backend/.env.
Salin backend/.env.example menjadi backend/.env lalu isi nilainya.
"""

from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BACKEND_DIR.parent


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
    ollama_model: str = "gymbot"
    # Model embedding untuk pencarian makna (kosongkan untuk pakai kata kunci saja).
    ollama_embed_model: str = "qwen3-embedding:0.6b"
    # Jumlah pesan terakhir dalam satu percakapan yang ikut dikirim ke model.
    chat_history_limit: int = 10

    # Modelfile adalah satu-satunya sumber kepribadian GymBot (blok SYSTEM).
    modelfile_path: Path = ROOT_DIR / "ai" / "Modelfile"
    # Contoh percakapan; baris dengan "fewshot": true ikut dikirim sebagai contoh gaya jawaban.
    training_data_path: Path = ROOT_DIR / "ai" / "training_data.jsonl"

    # --- Auth ---
    # Kunci rahasia untuk menandatangani token login (minimal 32 karakter).
    jwt_secret: str | None = None
    jwt_expire_hours: int = 24 * 7
    # True saat production (HTTPS). False di localhost karena belum HTTPS.
    cookie_secure: bool = False

    # Alamat frontend yang boleh memanggil API (format JSON list di .env).
    cors_origins: list[str] = ["http://localhost:3000"]

    @field_validator("database_url")
    @classmethod
    def _kosong_jadi_none(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return v.strip() or None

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
