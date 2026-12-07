"""teknik gerakan: cara melakukan tiap latihan dengan benar (bahan jawaban Buddy)

Isinya diisi oleh scripts/init_db.py dari seed_data.TEKNIK (hanya baris yang masih kosong).

Revision ID: 0004
Revises: 0003
Create Date: 2026-12-07
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = '0004'
down_revision: Union[str, None] = '0003'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("exercises", sa.Column("teknik", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("exercises", "teknik")
