import uuid
from datetime import date as date_type

from sqlalchemy import String, Float, Date, ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.dialects.postgresql import UUID
from app.database import Base
from app.models.base import TimestampMixin, generate_uuid


class Project(Base, TimestampMixin):
    __tablename__ = "projects"
    __table_args__ = (Index("idx_projects_team", "team_id"),)

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=generate_uuid)
    team_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("teams.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(String)
    created_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))

    # ── Field / Reservoir Classification ──
    reservoir_type: Mapped[str | None] = mapped_column(String(50))       # sandstone, carbonate, shale, tight_sand, coalbed
    drive_mechanism: Mapped[str | None] = mapped_column(String(50))      # water_drive, gas_cap, solution_gas, combination, gravity_drainage
    formation_name: Mapped[str | None] = mapped_column(String(255))
    area_acres: Mapped[float | None] = mapped_column(Float)
    discovery_date: Mapped[date_type | None] = mapped_column(Date)

    # ── Rock Properties ──
    porosity: Mapped[float | None] = mapped_column(Float)                # fraction (0-1)
    permeability: Mapped[float | None] = mapped_column(Float)            # mD
    net_pay: Mapped[float | None] = mapped_column(Float)                 # ft
    net_to_gross: Mapped[float | None] = mapped_column(Float)            # fraction (0-1)
    rock_compressibility: Mapped[float | None] = mapped_column(Float)    # 1/psi

    # ── Fluid Properties (Initial Conditions) ──
    initial_pressure: Mapped[float | None] = mapped_column(Float)        # psi
    bubble_point_pressure: Mapped[float | None] = mapped_column(Float)   # psi
    reservoir_temp: Mapped[float | None] = mapped_column(Float)          # deg F
    oil_gravity_api: Mapped[float | None] = mapped_column(Float)         # deg API
    gas_gravity: Mapped[float | None] = mapped_column(Float)             # specific gravity (air=1)
    water_salinity: Mapped[float | None] = mapped_column(Float)          # ppm
    initial_water_saturation: Mapped[float | None] = mapped_column(Float)  # fraction (0-1)
    oil_fvf: Mapped[float | None] = mapped_column(Float)                 # rb/stb
    solution_gor: Mapped[float | None] = mapped_column(Float)            # scf/stb
    oil_viscosity: Mapped[float | None] = mapped_column(Float)           # cp
    water_viscosity: Mapped[float | None] = mapped_column(Float)         # cp

    # ── Volumetric Estimates ──
    ooip_mmstb: Mapped[float | None] = mapped_column(Float)              # MMSTB
    ogip_bcf: Mapped[float | None] = mapped_column(Float)                # Bcf
