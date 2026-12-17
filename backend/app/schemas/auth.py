import uuid
from datetime import datetime
from typing import Annotated

from pydantic import AfterValidator, BaseModel, EmailStr, Field, StringConstraints, model_validator

Email = Annotated[EmailStr, AfterValidator(str.lower)]
# Batas atas 128 supaya orang tidak bisa mengirim "password" raksasa untuk membebani server.
Password = Annotated[str, Field(min_length=8, max_length=128)]
# Password yang paling sering ditebak lebih dulu oleh peretas (internasional + Indonesia).
PASSWORD_PASARAN = frozenset(
    "12345678 123456789 1234567890 0123456789 87654321 11111111 00000000 88888888 12341234 11223344 "
    "password password1 password123 passw0rd p@ssw0rd qwertyui qwerty123 qwertyuiop 1q2w3e4r 1qaz2wsx "
    "abc12345 abcd1234 abcdefgh iloveyou admin123 admin1234 administrator letmein1 welcome1 "
    "sayang123 sayangku bismillah bismillah123 indonesia indonesia123 rahasia123 anjing123 jakarta123 "
    "gymassistant".split()
)


def _bukan_pasaran(v: str) -> str:
    if v.lower() in PASSWORD_PASARAN or len(set(v)) <= 2:
        raise ValueError("terlalu mudah ditebak, pilih yang lain")
    return v


PasswordBaru = Annotated[Password, AfterValidator(_bukan_pasaran)]
Nama = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]


class RegisterIn(BaseModel):
    email: Email
    password: PasswordBaru
    nama: Nama

    @model_validator(mode="after")
    def _password_bukan_email(self):
        if self.password.lower() == self.email:
            raise ValueError("Password tidak boleh sama dengan email")
        return self


class GantiPasswordIn(BaseModel):
    # Boleh kosong hanya untuk akun Google yang belum punya password.
    password_lama: Annotated[str, Field(max_length=128)] | None = None
    password_baru: PasswordBaru


class LoginIn(BaseModel):
    email: Email
    password: Annotated[str, Field(max_length=128)]


class UserOut(BaseModel):
    id: uuid.UUID
    email: str
    nama: str
    created_at: datetime
    sudah_onboarding: bool     # profil tubuh & program sudah diisi
    sudah_awakening: bool      # tes awal (push-up, plank) sudah dikerjakan
    is_admin: bool = False
    punya_password: bool = True        # False = hanya bisa masuk lewat Google
    google_tersambung: bool = False


class OpsiMasukOut(BaseModel):
    google: bool
