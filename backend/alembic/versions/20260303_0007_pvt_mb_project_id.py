"""add project_id to pvt_studies and material_balance_analyses

Revision ID: 20260303_0007
Revises: 20260301_0006
Create Date: 2026-03-03 00:00:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

# revision identifiers, used by Alembic.
revision: str = "20260303_0007"
down_revision: Union[str, Sequence[str], None] = "20260301_0006"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # PVT studies: add project_id (nullable FK)
    op.add_column(
        "pvt_studies",
        sa.Column("project_id", UUID(as_uuid=True), nullable=True),
    )
    op.create_foreign_key(
        "fk_pvt_studies_project_id",
        "pvt_studies",
        "projects",
        ["project_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index("idx_pvt_project", "pvt_studies", ["project_id"])

    # Material balance analyses: add project_id (nullable FK)
    op.add_column(
        "material_balance_analyses",
        sa.Column("project_id", UUID(as_uuid=True), nullable=True),
    )
    op.create_foreign_key(
        "fk_mb_analyses_project_id",
        "material_balance_analyses",
        "projects",
        ["project_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index("idx_mb_project", "material_balance_analyses", ["project_id"])


def downgrade() -> None:
    op.drop_index("idx_mb_project", table_name="material_balance_analyses")
    op.drop_constraint("fk_mb_analyses_project_id", "material_balance_analyses", type_="foreignkey")
    op.drop_column("material_balance_analyses", "project_id")

    op.drop_index("idx_pvt_project", table_name="pvt_studies")
    op.drop_constraint("fk_pvt_studies_project_id", "pvt_studies", type_="foreignkey")
    op.drop_column("pvt_studies", "project_id")
