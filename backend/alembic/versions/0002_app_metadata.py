"""Add app_metadata table for one-time seed tracking and persistent state

Revision ID: 0002_app_metadata
Revises: 0001_initial
Create Date: 2026-11-30
"""
from alembic import op
import sqlalchemy as sa


revision = "0002_app_metadata"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "app_metadata",
        sa.Column("key", sa.String(length=80), nullable=False),
        sa.Column("value", sa.String(length=255), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("key"),
    )


def downgrade() -> None:
    op.drop_table("app_metadata")
