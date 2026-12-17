"""Penghitung percobaan untuk pembatas laju (lihat services/pembatas.py)."""

from datetime import datetime

from sqlalchemy import DateTime, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class BatasPercobaan(Base):
    __tablename__ = "batas_percobaan"

    kunci: Mapped[str] = mapped_column(String(64), primary_key=True)  # HMAC, bukan email/IP asli
    jumlah: Mapped[int] = mapped_column(Integer)
    habis: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
