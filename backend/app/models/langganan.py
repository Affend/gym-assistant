"""Langganan berbayar (Premium / Pro Coach) dan riwayat pembayarannya."""

import uuid
from datetime import datetime

from sqlalchemy import BigInteger, CheckConstraint, DateTime, ForeignKey, Identity, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, CreatedAtMixin

PAKET_BERBAYAR = ("premium", "pro")
PERIODE = ("bulan", "tahun")
STATUS_BAYAR = ("menunggu", "lunas", "gagal", "kedaluwarsa")


def _in(kolom: str, nilai: tuple[str, ...]) -> str:
    return f"{kolom} IN ({', '.join(repr(n) for n in nilai)})"


class Langganan(Base):
    """Satu baris per user yang pernah berlangganan. Aktif selama `berakhir` belum lewat."""

    __tablename__ = "langganan"
    __table_args__ = (CheckConstraint(_in("paket", PAKET_BERBAYAR), name="paket"),)

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    paket: Mapped[str] = mapped_column(String(10))
    berakhir: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class Pembayaran(CreatedAtMixin, Base):
    __tablename__ = "pembayaran"
    __table_args__ = (
        CheckConstraint(_in("paket", PAKET_BERBAYAR), name="paket"),
        CheckConstraint(_in("periode", PERIODE), name="periode"),
        CheckConstraint(_in("status", STATUS_BAYAR), name="status"),
        CheckConstraint("jumlah > 0", name="jumlah"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    # Dikirim ke Midtrans; acak supaya tidak bisa ditebak.
    order_id: Mapped[str] = mapped_column(String(50), unique=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    paket: Mapped[str] = mapped_column(String(10))
    periode: Mapped[str] = mapped_column(String(10))
    jumlah: Mapped[int] = mapped_column(Integer)  # Rupiah
    status: Mapped[str] = mapped_column(String(12), server_default="menunggu")
    metode: Mapped[str | None] = mapped_column(String(40))  # mis. qris, gopay, bank_transfer
    dibayar_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
