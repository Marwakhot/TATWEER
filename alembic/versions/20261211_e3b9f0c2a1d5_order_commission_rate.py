"""Orders keep the creator's commission rate from when they were placed.

A creator's code takes the latest gig's rate; without this, confirming an older order paid it at
the new rate.

Revision ID: e3b9f0c2a1d5
Revises: d7a1f3b6e824
Create Date: 2026-12-11
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "e3b9f0c2a1d5"
down_revision: str | None = "d7a1f3b6e824"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("orders", sa.Column("commission_percent", sa.Numeric(5, 2), nullable=True))
    # Existing orders with a code: record today's rate of their code (the best value available).
    op.execute("UPDATE orders o SET commission_percent = cc.commission_percent "
               "FROM creator_codes cc WHERE cc.id = o.creator_code_id")


def downgrade() -> None:
    op.drop_column("orders", "commission_percent")
