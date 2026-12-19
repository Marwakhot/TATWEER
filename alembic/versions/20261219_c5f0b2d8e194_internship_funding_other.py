"""Who funds an internship stipend when it is neither the committee nor the business (free text).

Revision ID: c5f0b2d8e194
Revises: b6e1f4a9c3d8
Create Date: 2026-12-19
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "c5f0b2d8e194"
down_revision: str | None = "b6e1f4a9c3d8"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("internships", sa.Column("funding_other", sa.String(200), nullable=True))


def downgrade() -> None:
    op.drop_column("internships", "funding_other")
