"""
Aktivitas user: latihan, makan, XP, dan quest.
Logikanya ada di app/services (workouts, quests, xp, sistem). meal_logs dipakai di Fase 6 (nutrisi).
"""

import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    BigInteger, Boolean, CheckConstraint, Date, DateTime, ForeignKey, Identity, Index, Integer,
    Numeric, SmallInteger, String, Text, func, text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.constants import QUEST_STATUS, QUEST_TIPE, RANKS, XP_SUMBER, sql_in
from app.models.base import Base, CreatedAtMixin


class WorkoutSession(Base):
    __tablename__ = "workout_sessions"
    __table_args__ = (Index("ix_workout_sessions_user_mulai", "user_id", "mulai"),)

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    mulai: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    selesai: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    split_hari: Mapped[str | None] = mapped_column(String(30))  # kategori latihan hari itu, mis. "kaki"
    catatan: Mapped[str | None] = mapped_column(Text)


class WorkoutSet(CreatedAtMixin, Base):
    __tablename__ = "workout_sets"
    __table_args__ = (
        Index("ix_workout_sets_session_id", "session_id"),
        CheckConstraint("set_ke >= 1", name="set_ke"),
        CheckConstraint("rep >= 0", name="rep"),
        CheckConstraint("beban_kg >= 0", name="beban_kg"),
        CheckConstraint("durasi_detik >= 0", name="durasi_detik"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("workout_sessions.id", ondelete="CASCADE"))
    exercise_id: Mapped[int] = mapped_column(ForeignKey("exercises.id"))
    set_ke: Mapped[int] = mapped_column(SmallInteger)
    rep: Mapped[int | None] = mapped_column(SmallInteger)
    beban_kg: Mapped[Decimal | None] = mapped_column(Numeric(6, 2))
    durasi_detik: Mapped[int | None] = mapped_column(Integer)  # untuk plank, kardio, dll.


class MealLog(CreatedAtMixin, Base):
    __tablename__ = "meal_logs"
    __table_args__ = (
        Index("ix_meal_logs_user_tanggal", "user_id", "tanggal"),
        CheckConstraint("porsi > 0", name="porsi"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    tanggal: Mapped[date] = mapped_column(Date)
    food_id: Mapped[int] = mapped_column(ForeignKey("foods.id"))
    porsi: Mapped[Decimal] = mapped_column(Numeric(6, 2))  # kelipatan unit makanan (mis. 1.5 x 100g)
    waktu_makan: Mapped[str | None] = mapped_column(String(30))


class XpEvent(CreatedAtMixin, Base):
    """
    Buku besar XP: setiap XP yang didapat dicatat di sini.
    player_stats.total_xp = SUM(jumlah), jadi bisa diaudit & dihitung ulang.
    """

    __tablename__ = "xp_events"
    __table_args__ = (
        CheckConstraint(sql_in("sumber", XP_SUMBER), name="sumber"),
        Index("ix_xp_events_user_created", "user_id", "created_at"),
        # Satu kejadian (mis. set id 42) hanya boleh memberi XP sekali.
        Index(
            "uq_xp_events_sumber_once", "user_id", "sumber", "sumber_id",
            unique=True, postgresql_where=text("sumber_id IS NOT NULL"),
        ),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    sumber: Mapped[str] = mapped_column(String(20))
    sumber_id: Mapped[int | None] = mapped_column(BigInteger)
    jumlah: Mapped[int] = mapped_column(Integer)
    keterangan: Mapped[str | None] = mapped_column(Text)


class Quest(Base):
    """Template quest (dibuat manual). Quest buatan AI tidak perlu template."""

    __tablename__ = "quests"
    __table_args__ = (
        CheckConstraint(sql_in("tipe", QUEST_TIPE), name="tipe"),
        CheckConstraint(sql_in("min_rank", RANKS), name="min_rank"),
        CheckConstraint("xp_reward >= 0", name="xp_reward"),
    )

    id: Mapped[int] = mapped_column(Integer, Identity(), primary_key=True)
    kode: Mapped[str] = mapped_column(String(50), unique=True)
    tipe: Mapped[str] = mapped_column(String(20))
    judul: Mapped[str] = mapped_column(String(150))
    deskripsi: Mapped[str | None] = mapped_column(Text)
    syarat: Mapped[dict] = mapped_column(JSONB)
    xp_reward: Mapped[int] = mapped_column(Integer)
    min_rank: Mapped[str] = mapped_column(String(1), server_default="E")
    aktif: Mapped[bool] = mapped_column(Boolean, server_default=text("true"))


class UserQuest(CreatedAtMixin, Base):
    """Quest yang sedang/pernah dijalani user (daily, penalti, dungeon, ujian rank)."""

    __tablename__ = "user_quests"
    __table_args__ = (
        CheckConstraint(sql_in("tipe", QUEST_TIPE), name="tipe"),
        CheckConstraint(sql_in("status", QUEST_STATUS), name="status"),
        CheckConstraint("xp_reward >= 0", name="xp_reward"),
        Index("ix_user_quests_user_tanggal", "user_id", "tanggal"),
        # Daily quest hanya boleh satu per user per hari (cegah scheduler jalan dobel).
        Index(
            "uq_user_quests_daily", "user_id", "tanggal",
            unique=True, postgresql_where=text("tipe = 'daily'"),
        ),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    quest_id: Mapped[int | None] = mapped_column(ForeignKey("quests.id", ondelete="SET NULL"))
    tipe: Mapped[str] = mapped_column(String(20))
    judul: Mapped[str] = mapped_column(String(150))
    deskripsi: Mapped[str | None] = mapped_column(Text)
    syarat: Mapped[dict] = mapped_column(JSONB)
    progres: Mapped[dict] = mapped_column(JSONB, server_default=text("'{}'::jsonb"))
    xp_reward: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(20), server_default="aktif")
    dibuat_ai: Mapped[bool] = mapped_column(Boolean, server_default=text("false"))
    tanggal: Mapped[date] = mapped_column(Date)  # hari quest diberikan (zona waktu user)
    berakhir_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    selesai_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
