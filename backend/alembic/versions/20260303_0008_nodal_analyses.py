"""create nodal_analyses table

Revision ID: 20260303_0008
Revises: 20260303_0007
Create Date: 2026-03-03 00:00:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSONB

# revision identifiers, used by Alembic.
revision: str = "20260303_0008"
down_revision: Union[str, Sequence[str], None] = "20260303_0007"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "nodal_analyses",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("well_id", UUID(as_uuid=True), sa.ForeignKey("wells.id", ondelete="CASCADE"), nullable=False),
        sa.Column("team_id", UUID(as_uuid=True), sa.ForeignKey("teams.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("ipr_model", sa.String(20), server_default="vogel"),
        sa.Column("inputs", JSONB, server_default="{}"),
        sa.Column("results", JSONB, server_default="{}"),
        sa.Column("q_op", sa.Float, nullable=True),
        sa.Column("pwf_op", sa.Float, nullable=True),
        sa.Column("aof", sa.Float, nullable=True),
        sa.Column("j_index", sa.Float, nullable=True),
        sa.Column("created_by", UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("idx_nodal_well", "nodal_analyses", ["well_id"])
    op.create_index("idx_nodal_team", "nodal_analyses", ["team_id"])


def downgrade() -> None:
    op.drop_index("idx_nodal_team", table_name="nodal_analyses")
    op.drop_index("idx_nodal_well", table_name="nodal_analyses")
    op.drop_table("nodal_analyses")
