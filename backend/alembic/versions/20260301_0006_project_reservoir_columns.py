"""add reservoir property columns to projects

Revision ID: 20260301_0006
Revises: 20260226_0005
Create Date: 2026-03-01 00:00:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "20260301_0006"
down_revision: Union[str, Sequence[str], None] = "20260226_0005"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Field / Reservoir Classification
    op.add_column("projects", sa.Column("reservoir_type", sa.String(50), nullable=True))
    op.add_column("projects", sa.Column("drive_mechanism", sa.String(50), nullable=True))
    op.add_column("projects", sa.Column("formation_name", sa.String(255), nullable=True))
    op.add_column("projects", sa.Column("area_acres", sa.Float(), nullable=True))
    op.add_column("projects", sa.Column("discovery_date", sa.Date(), nullable=True))

    # Rock Properties
    op.add_column("projects", sa.Column("porosity", sa.Float(), nullable=True))
    op.add_column("projects", sa.Column("permeability", sa.Float(), nullable=True))
    op.add_column("projects", sa.Column("net_pay", sa.Float(), nullable=True))
    op.add_column("projects", sa.Column("net_to_gross", sa.Float(), nullable=True))
    op.add_column("projects", sa.Column("rock_compressibility", sa.Float(), nullable=True))

    # Fluid Properties / Initial Conditions
    op.add_column("projects", sa.Column("initial_pressure", sa.Float(), nullable=True))
    op.add_column("projects", sa.Column("bubble_point_pressure", sa.Float(), nullable=True))
    op.add_column("projects", sa.Column("reservoir_temp", sa.Float(), nullable=True))
    op.add_column("projects", sa.Column("oil_gravity_api", sa.Float(), nullable=True))
    op.add_column("projects", sa.Column("gas_gravity", sa.Float(), nullable=True))
    op.add_column("projects", sa.Column("water_salinity", sa.Float(), nullable=True))
    op.add_column("projects", sa.Column("initial_water_saturation", sa.Float(), nullable=True))
    op.add_column("projects", sa.Column("oil_fvf", sa.Float(), nullable=True))
    op.add_column("projects", sa.Column("solution_gor", sa.Float(), nullable=True))
    op.add_column("projects", sa.Column("oil_viscosity", sa.Float(), nullable=True))
    op.add_column("projects", sa.Column("water_viscosity", sa.Float(), nullable=True))

    # Volumetric Estimates
    op.add_column("projects", sa.Column("ooip_mmstb", sa.Float(), nullable=True))
    op.add_column("projects", sa.Column("ogip_bcf", sa.Float(), nullable=True))


def downgrade() -> None:
    op.drop_column("projects", "ogip_bcf")
    op.drop_column("projects", "ooip_mmstb")
    op.drop_column("projects", "water_viscosity")
    op.drop_column("projects", "oil_viscosity")
    op.drop_column("projects", "solution_gor")
    op.drop_column("projects", "oil_fvf")
    op.drop_column("projects", "initial_water_saturation")
    op.drop_column("projects", "water_salinity")
    op.drop_column("projects", "gas_gravity")
    op.drop_column("projects", "oil_gravity_api")
    op.drop_column("projects", "reservoir_temp")
    op.drop_column("projects", "bubble_point_pressure")
    op.drop_column("projects", "initial_pressure")
    op.drop_column("projects", "rock_compressibility")
    op.drop_column("projects", "net_to_gross")
    op.drop_column("projects", "net_pay")
    op.drop_column("projects", "permeability")
    op.drop_column("projects", "porosity")
    op.drop_column("projects", "discovery_date")
    op.drop_column("projects", "area_acres")
    op.drop_column("projects", "formation_name")
    op.drop_column("projects", "drive_mechanism")
    op.drop_column("projects", "reservoir_type")
