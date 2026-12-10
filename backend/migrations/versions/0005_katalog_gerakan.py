"""katalog gerakan: alat, perkiraan persen otot, dan penanda gerakan program utama

Gerakan yang sudah ada otomatis utama = true (tetap dipakai jadwal & daily quest).
Variasi baru diisi scripts/init_db.py dengan utama = false.

Revision ID: 0005
Revises: 0004
Create Date: 2026-12-07
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = '0005'
down_revision: Union[str, None] = '0004'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("exercises", sa.Column("alat", sa.String(length=20), nullable=True))
    op.add_column("exercises", sa.Column("otot", postgresql.JSONB(astext_type=sa.Text()), nullable=True))
    op.add_column("exercises", sa.Column("utama", sa.Boolean(), server_default=sa.text("true"), nullable=False))


def downgrade() -> None:
    op.drop_column("exercises", "utama")
    op.drop_column("exercises", "otot")
    op.drop_column("exercises", "alat")
