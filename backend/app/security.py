"""Hash password (argon2) dan token login (JWT)."""

import uuid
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


def _secret() -> str:
    secret = get_settings().jwt_secret
    if not secret or len(secret) < MIN_SECRET_LENGTH:
        raise RuntimeError(
            f"JWT_SECRET di backend/.env belum diisi atau kurang dari {MIN_SECRET_LENGTH} karakter. "
            'Buat dengan: python -c "import secrets; print(secrets.token_urlsafe(48))"'
        )
    return secret


def check_auth_config() -> None:
    _secret()


def create_access_token(user_id: uuid.UUID) -> str:
    now = datetime.now(UTC)
    payload = {
        "sub": str(user_id),
        "iat": now,
        "exp": now + timedelta(hours=get_settings().jwt_expire_hours),
    }
    return jwt.encode(payload, _secret(), algorithm="HS256")


def decode_access_token(token: str) -> uuid.UUID | None:
    """Return user id kalau token valid & belum kedaluwarsa, None kalau tidak."""
    try:
        payload = jwt.decode(token, _secret(), algorithms=["HS256"], options={"require": ["exp", "sub"]})
        return uuid.UUID(payload["sub"])
    except (jwt.InvalidTokenError, ValueError):
        return None
