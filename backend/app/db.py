"""Koneksi database (SQLAlchemy 2 + psycopg 3)."""

from functools import lru_cache

from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.config import get_settings


class DatabaseNotConfigured(RuntimeError):
    pass


@lru_cache
def get_engine() -> Engine:
    url = get_settings().sqlalchemy_url
    if not url:
        raise DatabaseNotConfigured(
            "DATABASE_URL belum diisi. Salin backend/.env.example menjadi backend/.env "
            "lalu isi dengan connection string Supabase (Session pooler)."
        )
    return create_engine(
        url,
        pool_pre_ping=True,                  # cek koneksi sebelum dipakai (pooler bisa memutus koneksi idle)
        connect_args={"connect_timeout": 10},
    )


@lru_cache
def get_sessionmaker() -> sessionmaker[Session]:
    return sessionmaker(bind=get_engine(), expire_on_commit=False)
