"""langganan berbayar dan riwayat pembayaran

- langganan: paket aktif per user (premium / pro) dan kapan berakhir
- pembayaran: tiap checkout Midtrans (order_id acak, status, jumlah dalam Rupiah)

Tabel baru saja, tidak mengubah tabel lama — aman dijalankan sebelum deploy.

Revision ID: 0010
Revises: 0009
Create Date: 2026-12-19
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = '0010'
down_revision: Union[str, None] = '0009'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "langganan",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("paket", sa.String(length=10), nullable=False),
        sa.Column("berakhir", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("paket IN ('premium', 'pro')", name="langganan_paket_check"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name="langganan_user_id_fkey", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", name="langganan_pkey"),
    )
    op.create_table(
        "pembayaran",
        sa.Column("id", sa.BigInteger(), sa.Identity(always=False), nullable=False),
        sa.Column("order_id", sa.String(length=50), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("paket", sa.String(length=10), nullable=False),
        sa.Column("periode", sa.String(length=10), nullable=False),
        sa.Column("jumlah", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=12), server_default="menunggu", nullable=False),
        sa.Column("metode", sa.String(length=40), nullable=True),
        sa.Column("dibayar_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("paket IN ('premium', 'pro')", name="pembayaran_paket_check"),
        sa.CheckConstraint("periode IN ('bulan', 'tahun')", name="pembayaran_periode_check"),
        sa.CheckConstraint("status IN ('menunggu', 'lunas', 'gagal', 'kedaluwarsa')", name="pembayaran_status_check"),
        sa.CheckConstraint("jumlah > 0", name="pembayaran_jumlah_check"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name="pembayaran_user_id_fkey", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name="pembayaran_pkey"),
        sa.UniqueConstraint("order_id", name="pembayaran_order_id_key"),
    )
    op.create_index("ix_pembayaran_user_id", "pembayaran", ["user_id"])
    op.execute("ALTER TABLE langganan ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE pembayaran ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("pembayaran")
    op.drop_table("langganan")
