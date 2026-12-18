"""Passport holders can add a photo to their passport's data page (the Liwa Passport app's profile).

Kept on the row as a small data URL: visitors have no account, so they cannot use /api/v1/uploads.

Revision ID: f2c7a9d4b610
Revises: e3b9f0c2a1d5
Create Date: 2026-12-18
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "f2c7a9d4b610"
down_revision: str | None = "e3b9f0c2a1d5"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("passport_holders", sa.Column("photo", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("passport_holders", "photo")
