"""tanggal mulai program di profil (untuk menilai progres sebelum ganti fokus)

User lama: diisi tanggal profilnya dibuat (zona waktu user).

Revision ID: 0006
Revises: 0005
Create Date: 2026-12-10
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = '0006'
down_revision: Union[str, None] = '0005'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("user_profiles", sa.Column("program_mulai", sa.Date(), nullable=True))
    op.execute("UPDATE user_profiles SET program_mulai = (created_at AT TIME ZONE zona_waktu)::date")
    op.alter_column(
        "user_profiles", "program_mulai", nullable=False, server_default=sa.text("CURRENT_DATE")
    )


def downgrade() -> None:
    op.drop_column("user_profiles", "program_mulai")
