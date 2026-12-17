"""Hash password (argon2) dan token login (JWT)."""

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from functools import cache

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

from app.config import get_settings

COOKIE_NAME = "gym_session"
MIN_SECRET_LENGTH = 32

_hasher = PasswordHasher()


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except (VerificationError, InvalidHashError):
        return False


def needs_rehash(password_hash: str) -> bool:
    return _hasher.check_needs_rehash(password_hash)


@cache
def _dummy_hash() -> str:
    return _hasher.hash("dummy-password-untuk-menyamakan-waktu")


def verify_dummy(password: str) -> None:
    """Dipanggil saat email tidak terdaftar, supaya waktu respons sama dengan email yang terdaftar."""
    verify_password(_dummy_hash(), password)


def kunci_rahasia() -> str:
    secret = get_settings().jwt_secret
    if not secret or len(secret) < MIN_SECRET_LENGTH:
        raise RuntimeError(
            f"JWT_SECRET di backend/.env belum diisi atau kurang dari {MIN_SECRET_LENGTH} karakter. "
            'Buat dengan: python -c "import secrets; print(secrets.token_urlsafe(48))"'
        )
    return secret


def check_auth_config() -> None:
    kunci_rahasia()


@dataclass(frozen=True)
class Sesi:
    user_id: uuid.UUID
    versi: int
    dibuat: datetime  # waktu login


def umur_sesi(admin: bool) -> timedelta:
    s = get_settings()
    return timedelta(hours=s.jwt_expire_hours_admin if admin else s.jwt_expire_hours)


def create_access_token(user_id: uuid.UUID, versi: int = 0, *, admin: bool = False) -> str:
    now = datetime.now(UTC)
    payload = {"sub": str(user_id), "ver": versi, "iat": now, "exp": now + umur_sesi(admin)}
    return jwt.encode(payload, kunci_rahasia(), algorithm="HS256")


def decode_access_token(token: str) -> Sesi | None:
    """Isi token kalau valid & belum kedaluwarsa, None kalau tidak. Versi sesi dicek di deps.py."""
    try:
        p = jwt.decode(token, kunci_rahasia(), algorithms=["HS256"], options={"require": ["exp", "iat", "sub"]})
        # Token yang dibuat sebelum ada "ver" dianggap versi 0, jadi user lama tidak perlu login ulang.
        return Sesi(uuid.UUID(p["sub"]), int(p.get("ver", 0)), datetime.fromtimestamp(p["iat"], UTC))
    except (jwt.InvalidTokenError, ValueError, TypeError):
        return None
