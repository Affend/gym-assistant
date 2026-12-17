"""login Google, pencabutan sesi, dan pembatas percobaan

- users.password_hash boleh kosong (akun yang hanya masuk lewat Google)
- users.google_sub: ID tetap akun Google (bukan email, karena email bisa berganti)
- users.sesi_versi: dinaikkan untuk membatalkan semua sesi login yang sudah beredar
- batas_percobaan: penghitung percobaan login, chat, dll. (kuncinya HMAC, bukan email/IP asli)

Kode versi lama tetap jalan dengan struktur ini, jadi migrasi aman dijalankan sebelum deploy.

Revision ID: 0009
Revises: 0008
Create Date: 2026-12-18
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = '0009'
down_revision: Union[str, None] = '0008'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column("users", "password_hash", existing_type=sa.Text(), nullable=True)
    op.add_column("users", sa.Column("google_sub", sa.String(length=255), nullable=True))
    op.create_unique_constraint("users_google_sub_key", "users", ["google_sub"])
    op.add_column("users", sa.Column("sesi_versi", sa.Integer(), server_default="0", nullable=False))
    op.create_table(
        "batas_percobaan",
        sa.Column("kunci", sa.String(length=64), nullable=False),
        sa.Column("jumlah", sa.Integer(), nullable=False),
        sa.Column("habis", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("kunci", name="batas_percobaan_pkey"),
    )
    op.create_index("ix_batas_percobaan_habis", "batas_percobaan", ["habis"])
    op.execute("ALTER TABLE batas_percobaan ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("batas_percobaan")
    op.drop_column("users", "sesi_versi")
    op.drop_constraint("users_google_sub_key", "users", type_="unique")
    op.drop_column("users", "google_sub")
    # Gagal kalau sudah ada akun khusus Google (tanpa password) — sengaja, supaya akunnya tidak hilang.
    op.alter_column("users", "password_hash", existing_type=sa.Text(), nullable=False)
