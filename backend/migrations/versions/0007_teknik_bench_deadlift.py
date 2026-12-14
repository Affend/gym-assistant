"""teknik Bench Press (arch punggung bawah) & Deadlift (punggung bawah netral) diperbarui

scripts/init_db.py hanya mengisi kolom teknik yang masih kosong, jadi teks lama di database
yang sudah berjalan diganti lewat migrasi ini. Sumber teksnya tetap app/data/seed_data.TEKNIK.

Revision ID: 0007
Revises: 0006
Create Date: 2026-12-14
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

from app.data import seed_data

revision: str = '0007'
down_revision: Union[str, None] = '0006'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

GERAKAN = ("Bench Press", "Deadlift")


def upgrade() -> None:
    for nama in GERAKAN:
        op.get_bind().execute(
            sa.text("UPDATE exercises SET teknik = :teknik WHERE nama = :nama"),
            {"teknik": seed_data.TEKNIK[nama], "nama": nama},
        )


def downgrade() -> None:
    # Teks lama tidak disimpan; teknik versi baru tetap dipakai.
    pass
