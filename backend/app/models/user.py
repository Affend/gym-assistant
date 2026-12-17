"""User, profil tubuh, riwayat berat badan, dan status leveling."""

import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    BigInteger, Boolean, CheckConstraint, Date, DateTime, ForeignKey, Identity, Integer, Numeric,
    String, Text, UniqueConstraint, Uuid, func, text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.constants import AKTIVITAS, JENIS_KELAMIN, RANKS, sql_in
from app.models.base import Base, CreatedAtMixin
from app.models.reference import Program


class User(CreatedAtMixin, Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, server_default=text("gen_random_uuid()"))
    email: Mapped[str] = mapped_column(String(255), unique=True)  # selalu disimpan huruf kecil
    password_hash: Mapped[str | None] = mapped_column(Text)  # None = hanya bisa masuk lewat Google
    google_sub: Mapped[str | None] = mapped_column(String(255), unique=True)  # ID tetap akun Google
    # Ikut ditulis di token login; dinaikkan = semua sesi yang sudah beredar langsung tidak berlaku.
    sesi_versi: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    nama: Mapped[str] = mapped_column(String(100))
    # Hanya bisa diubah lewat scripts/buat_admin.py — tidak ada endpoint yang menaikkan hak akses.
    is_admin: Mapped[bool] = mapped_column(Boolean, default=False, server_default=text("false"))

    profile: Mapped["UserProfile | None"] = relationship(back_populates="user", cascade="all, delete-orphan")
    stats: Mapped["PlayerStats"] = relationship(back_populates="user", cascade="all, delete-orphan")


class UserProfile(CreatedAtMixin, Base):
    """Diisi saat onboarding. Profil ada = user sudah onboarding."""

    __tablename__ = "user_profiles"
    __table_args__ = (
        CheckConstraint(sql_in("jenis_kelamin", JENIS_KELAMIN), name="jenis_kelamin"),
        CheckConstraint(sql_in("aktivitas", tuple(AKTIVITAS)), name="aktivitas"),
        CheckConstraint("tinggi_cm BETWEEN 100 AND 250", name="tinggi_cm"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    jenis_kelamin: Mapped[str] = mapped_column(String(10))
    tanggal_lahir: Mapped[date] = mapped_column(Date)
    tinggi_cm: Mapped[Decimal] = mapped_column(Numeric(5, 1))
    aktivitas: Mapped[str] = mapped_column(String(20))
    program_id: Mapped[int] = mapped_column(ForeignKey("programs.id"))
    # Tanggal (zona waktu user) program saat ini mulai dipakai — patokan menilai progres sebelum ganti fokus.
    program_mulai: Mapped[date] = mapped_column(Date, server_default=text("CURRENT_DATE"))
    zona_waktu: Mapped[str] = mapped_column(String(50), server_default="Asia/Jakarta")
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    user: Mapped[User] = relationship(back_populates="profile")
    program: Mapped[Program] = relationship()


class BodyMeasurement(CreatedAtMixin, Base):
    """Riwayat berat badan. Berat terbaru = baris dengan tanggal paling akhir."""

    __tablename__ = "body_measurements"
    __table_args__ = (
        UniqueConstraint("user_id", "tanggal"),
        CheckConstraint("berat_kg BETWEEN 20 AND 400", name="berat_kg"),
        CheckConstraint("lemak_persen BETWEEN 2 AND 70", name="lemak_persen"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    tanggal: Mapped[date] = mapped_column(Date)
    berat_kg: Mapped[Decimal] = mapped_column(Numeric(5, 2))
    lemak_persen: Mapped[Decimal | None] = mapped_column(Numeric(4, 1))


class PlayerStats(Base):
    """Status leveling. Dibuat otomatis saat register (Level 1, Rank E)."""

    __tablename__ = "player_stats"
    __table_args__ = (
        CheckConstraint(sql_in("rank", RANKS), name="rank"),
        CheckConstraint("level >= 1", name="level"),
        CheckConstraint("total_xp >= 0", name="total_xp"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    level: Mapped[int] = mapped_column(Integer, default=1, server_default="1")
    total_xp: Mapped[int] = mapped_column(BigInteger, default=0, server_default="0")
    rank: Mapped[str] = mapped_column(String(1), default="E", server_default="E")
    stat_str: Mapped[int] = mapped_column(Integer, default=0, server_default="0")    # kekuatan
    stat_end: Mapped[int] = mapped_column(Integer, default=0, server_default="0")    # stamina
    stat_vit: Mapped[int] = mapped_column(Integer, default=0, server_default="0")    # nutrisi & pemulihan
    stat_disc: Mapped[int] = mapped_column(Integer, default=0, server_default="0")   # disiplin
    streak_hari: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    streak_terpanjang: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    terakhir_aktif: Mapped[date | None] = mapped_column(Date)
    awakening_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))  # tes awal selesai
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    user: Mapped[User] = relationship(back_populates="stats")
