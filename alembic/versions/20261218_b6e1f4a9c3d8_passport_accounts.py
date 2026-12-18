"""Visitors can turn their passport into an account (email and password) in the Liwa Passport app.

Both columns stay empty for anonymous passports (the cookie alone), which work as before.

Revision ID: b6e1f4a9c3d8
Revises: a8d3e5f1c702
Create Date: 2026-12-18
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "b6e1f4a9c3d8"
down_revision: str | None = "a8d3e5f1c702"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("passport_holders", sa.Column("email", sa.String(254), nullable=True))
    op.add_column("passport_holders", sa.Column("password_hash", sa.String(255), nullable=True))
    op.create_index("uq_passport_holders_email", "passport_holders", ["email"], unique=True)


def downgrade() -> None:
    op.drop_index("uq_passport_holders_email", table_name="passport_holders")
    op.drop_column("passport_holders", "password_hash")
    op.drop_column("passport_holders", "email")
