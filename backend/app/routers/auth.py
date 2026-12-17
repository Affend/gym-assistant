"""Register, login (password & Google), logout. Token login disimpan di cookie httpOnly
(tidak bisa dibaca JavaScript)."""

import logging
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Cookie, HTTPException, Request, Response, status
from fastapi.responses import RedirectResponse
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.config import get_settings
from app.deps import CurrentUser, DbSession, SesiLogin, user_dari_sesi
from app.models import PlayerStats, User
from app.schemas.auth import GantiPasswordIn, LoginIn, OpsiMasukOut, RegisterIn, UserOut
from app.security import (
    COOKIE_NAME, create_access_token, hash_password, needs_rehash, umur_sesi, verify_dummy, verify_password,
)
from app.services import google
from app.services.pembatas import (
    DAFTAR_IP, GANTI_PASSWORD, GOOGLE_IP, LOGIN_AKUN, LOGIN_AKUN_IP, LOGIN_IP, batalkan, batasi, hapus, ip_klien,
)

log = logging.getLogger("gym.keamanan")
router = APIRouter(prefix="/auth", tags=["auth"])

# Membuat password di akun Google butuh login yang masih baru, supaya orang yang menemukan HP
# terbuka tidak bisa diam-diam menanam password miliknya.
LOGIN_BARU = timedelta(minutes=10)


def _user_out(user: User) -> UserOut:
    return UserOut(
        id=user.id, email=user.email, nama=user.nama, created_at=user.created_at,
        sudah_onboarding=user.profile is not None,
        sudah_awakening=user.stats.awakening_at is not None,
        is_admin=user.is_admin,
        punya_password=user.password_hash is not None,
        google_tersambung=user.google_sub is not None,
    )


def _cookie_options() -> dict:
    return {"httponly": True, "secure": get_settings().cookie_aman, "samesite": "lax", "path": "/"}


def _set_session_cookie(response: Response, user: User) -> None:
    response.set_cookie(
        COOKIE_NAME,
        create_access_token(user.id, user.sesi_versi, admin=user.is_admin),
        max_age=int(umur_sesi(user.is_admin).total_seconds()),
        **_cookie_options(),
    )


@router.get("/opsi", response_model=OpsiMasukOut)
def opsi_masuk():
    """Cara masuk yang tersedia — tombol Google hanya muncul kalau sudah dikonfigurasi."""
    return OpsiMasukOut(google=get_settings().google_aktif)


@router.post("/register", status_code=status.HTTP_201_CREATED, response_model=UserOut)
def register(body: RegisterIn, request: Request, response: Response, db: DbSession):
    """Buat akun baru + status awal (Level 1, Rank E), lalu langsung login."""
    batasi(db, (DAFTAR_IP, ip_klien(request)), pesan="Terlalu banyak pendaftaran dari jaringan ini")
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
def login(body: LoginIn, request: Request, response: Response, db: DbSession):
    ip = ip_klien(request)
    akun_ip, akun, jaringan = (LOGIN_AKUN_IP, f"{body.email}|{ip}"), (LOGIN_AKUN, body.email), (LOGIN_IP, ip)
    batasi(db, akun_ip, akun, jaringan, pesan="Terlalu banyak percobaan masuk")

    user = db.scalar(select(User).where(User.email == body.email))
    if user is None or user.password_hash is None:
        verify_dummy(body.password)
        cocok = False
    else:
        cocok = verify_password(user.password_hash, body.password)
    if not cocok:
        # Pesan sama untuk semua kasus: tidak membocorkan email mana yang terdaftar / akun Google.
        log.warning("login gagal")
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Email atau password salah")

    if needs_rehash(user.password_hash):
        user.password_hash = hash_password(body.password)
    # Login yang berhasil tidak ikut dihitung; user yang sempat salah ketik mulai dari nol lagi.
    hapus(db, akun_ip)
    batalkan(db, akun, jaringan)
    _set_session_cookie(response, user)
    return _user_out(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response):
    response.delete_cookie(COOKIE_NAME, **_cookie_options())


@router.post("/keluar-semua", status_code=status.HTTP_204_NO_CONTENT)
def keluar_semua(user: CurrentUser, response: Response, db: DbSession):
    """Batalkan semua sesi login akun ini di semua perangkat, termasuk yang ini."""
    user.sesi_versi += 1
    db.commit()
    log.info("user %s keluar dari semua perangkat", user.id)
    response.delete_cookie(COOKIE_NAME, **_cookie_options())


@router.post("/password", response_model=UserOut)
def ganti_password(body: GantiPasswordIn, user: CurrentUser, sesi: SesiLogin, response: Response, db: DbSession):
    """Ganti password (atau buat, untuk akun Google). Perangkat lain otomatis keluar."""
    batasi(db, (GANTI_PASSWORD, str(user.id)))
    if user.password_hash is not None:
        if not verify_password(user.password_hash, body.password_lama or ""):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Password lama salah")
    elif datetime.now(UTC) - sesi.dibuat > LOGIN_BARU:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Demi keamanan, keluar lalu masuk lagi dengan Google sebelum membuat password"
        )
    if body.password_baru.lower() == user.email:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Password tidak boleh sama dengan email")
    user.password_hash = hash_password(body.password_baru)
    user.sesi_versi += 1
    db.commit()
    log.info("user %s mengganti password", user.id)
    _set_session_cookie(response, user)
    return _user_out(user)


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser):
    return _user_out(user)


# --- Masuk dengan Google ----------------------------------------------------
# Keduanya dibuka sebagai halaman (bukan fetch), jadi hasilnya selalu redirect ke halaman frontend.

def _alihkan(tujuan: str) -> RedirectResponse:
    r = RedirectResponse(tujuan, status.HTTP_303_SEE_OTHER)
    r.delete_cookie(google.COOKIE_GOOGLE, **_cookie_options())
    return r


@router.get("/google", include_in_schema=False)
def google_mulai(request: Request, db: DbSession, sesi: SesiLogin, sambung: bool = False):
    """`?sambung=true` = hubungkan Google ke akun yang sedang login (tombol di Profil)."""
    if not get_settings().google_aktif:
        return _alihkan("/login?google=nonaktif")
    user = user_dari_sesi(db, sesi) if sambung else None
    if sambung and user is None:
        return _alihkan("/login")
    try:
        batasi(db, (GOOGLE_IP, ip_klien(request)))
    except HTTPException:
        return _alihkan("/login?google=terlalu_sering")
    url, cookie = google.mulai(str(user.id) if user else None)
    r = RedirectResponse(url, status.HTTP_303_SEE_OTHER)
    r.set_cookie(google.COOKIE_GOOGLE, cookie, max_age=google.UMUR_COOKIE, **_cookie_options())
    return r


@router.get("/google/callback", include_in_schema=False)
def google_selesai(
    db: DbSession,
    sesi: SesiLogin,
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
    gym_google: Annotated[str | None, Cookie()] = None,
):
    halaman_galat = "/login"
    try:
        if not get_settings().google_aktif:
            raise google.GoogleGagal("nonaktif")
        isi = google.baca_cookie(gym_google, state)
        if isi["sambung"]:
            halaman_galat = "/profil"
        if error or not code:
            raise google.GoogleGagal("dibatalkan")
        akun = google.ambil_akun(code, isi)
        if isi["sambung"]:
            user = user_dari_sesi(db, sesi)
            if user is None or str(user.id) != isi["sambung"]:
                raise google.GoogleGagal("kedaluwarsa")
            return _sambungkan(db, user, akun)
        return _masuk_google(db, akun)
    except google.GoogleGagal as e:
        log.warning("login Google gagal: %s", e.kode)
        return _alihkan(f"{halaman_galat}?google={e.kode}")


def _sambungkan(db: DbSession, user: User, akun: google.AkunGoogle) -> RedirectResponse:
    # Email wajib sama, supaya sesi yang dicuri tidak bisa dipakai menanam akun Google milik pencuri.
    if user.email != akun.email:
        raise google.GoogleGagal("email_beda")
    if user.google_sub not in (None, akun.sub):
        raise google.GoogleGagal("sudah_dipakai")
    user.google_sub = akun.sub
    _simpan(db)
    log.info("user %s menyambungkan Google", user.id)
    return _alihkan("/profil?google=tersambung")


def _masuk_google(db: DbSession, akun: google.AkunGoogle) -> RedirectResponse:
    catatan = ""
    user = db.scalar(select(User).where(User.google_sub == akun.sub))
    if user is None:
        user = db.scalar(select(User).where(User.email == akun.email))
        if user is None:
            user = User(email=akun.email, nama=akun.nama, google_sub=akun.sub)
            user.stats = PlayerStats()
            db.add(user)
            _simpan(db)
            db.refresh(user)
        else:
            # Email ini sudah didaftarkan dengan password, tapi pendaftaran kita tidak pernah
            # membuktikan kepemilikan email — bisa saja orang lain yang mendaftarkannya. Google
            # membuktikannya, jadi akun diserahkan ke pemilik email dan password lama dihapus.
            # Akun admin dan email di luar Gmail/Workspace wajib masuk dengan password dulu.
            if user.google_sub is not None:
                raise google.GoogleGagal("sudah_dipakai")
            if user.is_admin or not akun.email_dikelola_google:
                raise google.GoogleGagal("pakai_password")
            user.google_sub = akun.sub
            user.password_hash = None
            user.sesi_versi += 1
            _simpan(db)
            log.info("user %s beralih ke login Google", user.id)
            catatan = "?google=password_dihapus"
    tujuan = f"/profil{catatan}" if catatan and user.stats.awakening_at else (
        "/" if user.stats.awakening_at or user.is_admin else "/awakening"
    )
    r = _alihkan(tujuan)
    _set_session_cookie(r, user)
    return r


def _simpan(db: DbSession) -> None:
    try:
        db.commit()
    except IntegrityError as e:  # dua klik bersamaan, atau akun Google itu sudah dipakai akun lain
        db.rollback()
        raise google.GoogleGagal("sudah_dipakai") from e
