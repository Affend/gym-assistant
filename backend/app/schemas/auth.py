import uuid
from datetime import datetime
from typing import Annotated

from pydantic import AfterValidator, BaseModel, EmailStr, Field, StringConstraints

Email = Annotated[EmailStr, AfterValidator(str.lower)]
# Batas atas 128 supaya orang tidak bisa mengirim "password" raksasa untuk membebani server.
Password = Annotated[str, Field(min_length=8, max_length=128)]
Nama = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]


class RegisterIn(BaseModel):
    email: Email
    password: Password
    nama: Nama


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
