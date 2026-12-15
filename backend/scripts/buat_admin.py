"""
Buat akun admin, atau jadikan akun yang sudah ada sebagai admin.

CARA PAKAI (dari folder backend, database mengikuti DATABASE_URL di .env):
    python -m scripts.buat_admin            # buat / naikkan jadi admin
    python -m scripts.buat_admin --cabut    # cabut hak admin

Email dan password ditanyakan di terminal; password tidak tampil dan tidak disimpan di mana pun
selain sebagai hash di database. Akun yang sudah ada: password lamanya tidak diubah.
"""

import sys
from getpass import getpass
from urllib.parse import urlparse

from pydantic import ValidationError
from sqlalchemy import select

from app.config import get_settings
from app.db import DatabaseNotConfigured, get_sessionmaker
from app.models import PlayerStats, User
from app.schemas.auth import RegisterIn
from app.security import hash_password


def jadikan_admin(db, email: str, *, nama: str | None = None, password: str | None = None) -> str:
    """Return "dibuat" atau "dinaikkan". Akun baru butuh nama & password."""
    user = db.scalar(select(User).where(User.email == email.strip().lower()))
    if user:
        user.is_admin = True
        db.commit()
        return "dinaikkan"
    data = RegisterIn(email=email.strip(), password=password or "", nama=nama or "")
    user = User(email=data.email, password_hash=hash_password(data.password), nama=data.nama, is_admin=True)
    user.stats = PlayerStats()
    db.add(user)
    db.commit()
    return "dibuat"


def main() -> int:
    try:
        sesi = get_sessionmaker()
    except DatabaseNotConfigured as e:
        print(f"ERROR: {e}")
        return 1
    print(f"Database: {urlparse(get_settings().database_url).hostname}")
    email = input("Email admin: ").strip().lower()
    with sesi() as db:
        user = db.scalar(select(User).where(User.email == email))
        if "--cabut" in sys.argv:
            if not user:
                print("ERROR: akun tidak ditemukan.")
                return 1
            user.is_admin = False
            db.commit()
            print("Hak admin dicabut.")
            return 0
        if user:
            jadikan_admin(db, email)
            print(f"Akun {user.nama} sekarang admin (password tidak berubah).")
            return 0
        nama = input("Nama: ").strip()
        password = getpass("Password (minimal 8 karakter, tidak tampil): ")
        if password != getpass("Ulangi password: "):
            print("ERROR: password tidak sama.")
            return 1
        try:
            jadikan_admin(db, email, nama=nama, password=password)
        except ValidationError as e:
            for g in e.errors():
                print(f"ERROR: {g['loc'][0]} — {g['msg']}")
            return 1
    print("Akun admin dibuat. Masuk lewat halaman login biasa, lalu buka menu Admin.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
