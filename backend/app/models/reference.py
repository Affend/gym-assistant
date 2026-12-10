"""Tabel data referensi gym (dulu database/schema.sql). Strukturnya sengaja tidak diubah."""

from decimal import Decimal

from sqlalchemy import Boolean, ForeignKey, Index, Integer, Numeric, String, Text, text
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class Food(Base):
    __tablename__ = "foods"
    __table_args__ = (Index("idx_foods_kategori", "kategori"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    key_name: Mapped[str] = mapped_column(String(50), unique=True)
    kategori: Mapped[str] = mapped_column(String(20))
    protein: Mapped[Decimal] = mapped_column(Numeric(5, 2))
    karbo: Mapped[Decimal] = mapped_column(Numeric(5, 2))
    lemak: Mapped[Decimal] = mapped_column(Numeric(5, 2))
    kalori: Mapped[int] = mapped_column(Integer)
    unit: Mapped[str] = mapped_column(String(30))


class Exercise(Base):
    __tablename__ = "exercises"
    __table_args__ = (Index("idx_exercises_kategori", "kategori"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    kategori: Mapped[str] = mapped_column(String(30))
    nama: Mapped[str] = mapped_column(String(100))
    jml_set: Mapped[int] = mapped_column(Integer)
    rep: Mapped[str] = mapped_column(String(30))
    # Cara melakukan gerakan dengan benar — bahan jawaban Buddy soal form.
    teknik: Mapped[str | None] = mapped_column(Text)
    # Alat utama (barbell, dumbbell, mesin, kabel, ...) — kunci ilustrasi di frontend.
    alat: Mapped[str | None] = mapped_column(String(20))
    # Perkiraan kontribusi otot: [{"otot": "dada", "persen": 55}, ...], jumlah 100, terbesar dulu.
    otot: Mapped[list | None] = mapped_column(JSONB)
    # True = bagian program default (jadwal & daily quest). False = variasi tambahan di katalog.
    utama: Mapped[bool] = mapped_column(Boolean, server_default=text("true"))


class Program(Base):
    __tablename__ = "programs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    key_name: Mapped[str] = mapped_column(String(50), unique=True)
    deskripsi: Mapped[str] = mapped_column(Text)
    kalori_multiplier: Mapped[Decimal] = mapped_column(Numeric(4, 2))
    protein_per_kg: Mapped[Decimal] = mapped_column(Numeric(4, 2))
    karbo_persen: Mapped[Decimal] = mapped_column(Numeric(4, 2))
    lemak_persen: Mapped[Decimal] = mapped_column(Numeric(4, 2))
    meals_per_day: Mapped[int] = mapped_column(Integer)
    split_latihan: Mapped[list[str | None]] = mapped_column(ARRAY(String(20)))


class ProgramAlias(Base):
    __tablename__ = "program_aliases"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    program_id: Mapped[int | None] = mapped_column(ForeignKey("programs.id", ondelete="CASCADE"))
    alias: Mapped[str] = mapped_column(String(100))


class Faq(Base):
    __tablename__ = "faq_data"
    __table_args__ = (Index("idx_faq_tags_gin", "tags", postgresql_using="gin"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    jawaban: Mapped[str] = mapped_column(Text)
    tags: Mapped[list[str]] = mapped_column(ARRAY(Text))
