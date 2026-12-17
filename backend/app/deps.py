"""Dependency FastAPI: sesi database dan user yang sedang login."""

from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import APIKeyCookie
from sqlalchemy.orm import Session

from app.db import DatabaseNotConfigured, get_sessionmaker
from app.models import User
from app.security import COOKIE_NAME, Sesi, decode_access_token

# auto_error=False supaya kita yang mengatur pesan error 401.
_session_cookie = APIKeyCookie(name=COOKIE_NAME, auto_error=False, description="Diisi otomatis setelah POST /auth/login")


def get_db() -> Iterator[Session]:
    try:
        factory = get_sessionmaker()
    except DatabaseNotConfigured as e:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(e)) from e
    with factory() as session:
        yield session


DbSession = Annotated[Session, Depends(get_db)]


def get_sesi(token: Annotated[str | None, Depends(_session_cookie)]) -> Sesi | None:
    return decode_access_token(token) if token else None


SesiLogin = Annotated[Sesi | None, Depends(get_sesi)]


def user_dari_sesi(db: Session, sesi: Sesi | None) -> User | None:
    user = db.get(User, sesi.user_id) if sesi else None
    # Versi berbeda = sesi sudah dibatalkan (keluar dari semua perangkat / ganti password).
    return user if user is not None and user.sesi_versi == sesi.versi else None


def get_current_user(db: DbSession, sesi: SesiLogin) -> User:
    user = user_dari_sesi(db, sesi)
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Belum login atau sesi sudah habis")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def get_admin(user: CurrentUser) -> User:
    if not user.is_admin:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Halaman ini khusus admin")
    return user


AdminUser = Annotated[User, Depends(get_admin)]


def get_onboarded_user(user: CurrentUser) -> User:
    if user.profile is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Isi profil dulu (PUT /me/profile) sebelum memakai fitur ini")
    return user


# User yang sudah mengisi profil & program (wajib untuk quest dan catat latihan).
OnboardedUser = Annotated[User, Depends(get_onboarded_user)]
