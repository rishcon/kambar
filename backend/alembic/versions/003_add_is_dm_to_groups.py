"""Add is_dm column to groups table

Revision ID: 003_add_is_dm
Revises: 002_friendships
Create Date: 2026-03-11

"""
from typing import Sequence, Union
import sqlalchemy as sa
from alembic import op

revision: str = "003_add_is_dm"
down_revision: Union[str, None] = "002_friendships"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "groups",
        sa.Column("is_dm", sa.Boolean(), nullable=False, server_default=sa.text("false")),
    )


def downgrade() -> None:
    op.drop_column("groups", "is_dm")
