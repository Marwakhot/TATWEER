"""Each event can set its own stamp offers, e.g. 4 stamps for 20% off, 10 stamps for a free ticket.

A list of {"stamps": n, "percent": p} (p = 100 is a free ticket). The visitor gets the best offer their stamps reach.
NULL keeps the old rule: the visitor's level discount.

Revision ID: a8d3e5f1c702
Revises: f2c7a9d4b610
Create Date: 2026-12-18
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision: str = "a8d3e5f1c702"
down_revision: str | None = "f2c7a9d4b610"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("events", sa.Column("stamp_offers", JSONB(), nullable=True))


def downgrade() -> None:
    op.drop_column("events", "stamp_offers")
