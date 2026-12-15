"""Register, login, logout. Token login disimpan di cookie httpOnly (tidak bisa dibaca JavaScript)."""

from fastapi import APIRouter, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.config import get_settings
from app.deps import CurrentUser, DbSession
from app.models import PlayerStats, User
from app.schemas.auth import LoginIn, RegisterIn, UserOut
from app.security import (
    COOKIE_NAME, create_access_token, hash_password, needs_rehash, verify_dummy, verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])


def _user_out(user: User) -> UserOut:
    return UserOut(
        id=user.id, email=user.email, nama=user.nama, created_at=user.created_at,
        sudah_onboarding=user.profile is not None,
        sudah_awakening=user.stats.awakening_at is not None,
        is_admin=user.is_admin,
    )


def _cookie_options() -> dict:
    return {"httponly": True, "secure": get_settings().cookie_secure, "samesite": "lax", "path": "/"}


def _set_session_cookie(response: Response, user: User) -> None:
    response.set_cookie(
        COOKIE_NAME,
        create_access_token(user.id),
        max_age=get_settings().jwt_expire_hours * 3600,
        **_cookie_options(),
    )


@router.post("/register", status_code=status.HTTP_201_CREATED, response_model=UserOut)
def register(body: RegisterIn, response: Response, db: DbSession):
    """Buat akun baru + status awal (Level 1, Rank E), lalu langsung login."""
    user = User(email=body.email, password_hash=hash_password(body.password), nama=body.nama)
    user.stats = PlayerStats()
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Email sudah terdaftar")
    db.refresh(user)
    _set_session_cookie(response, user)
    return _user_out(user)


@router.post("/login", response_model=UserOut)
def login(body: LoginIn, response: Response, db: DbSession):
    user = db.scalar(select(User).where(User.email == body.email))
    if user is None:
        verify_dummy(body.password)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Email atau password salah")
    if not verify_password(user.password_hash, body.password):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Email atau password salah")
    if needs_rehash(user.password_hash):
        user.password_hash = hash_password(body.password)
        db.commit()
    _set_session_cookie(response, user)
    return _user_out(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response):
    response.delete_cookie(COOKIE_NAME, **_cookie_options())


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser):
    return _user_out(user)
