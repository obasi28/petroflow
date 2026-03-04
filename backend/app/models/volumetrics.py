import uuid
from sqlalchemy import String, Float, ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.dialects.postgresql import UUID, JSONB
from app.database import Base
from app.models.base import TimestampMixin, generate_uuid


class VolumetricAnalysis(Base, TimestampMixin):
    __tablename__ = "volumetric_analyses"
    __table_args__ = (
        Index("idx_vol_well", "well_id"),
        Index("idx_vol_team", "team_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=generate_uuid)
    well_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("wells.id", ondelete="CASCADE"))
    team_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("teams.id", ondelete="CASCADE"))

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    fluid_type: Mapped[str] = mapped_column(String(10), default="oil")  # oil, gas
    method: Mapped[str] = mapped_column(String(20), default="deterministic")  # deterministic, probabilistic

    # Inputs (JSONB) — deterministic params or distribution definitions
    inputs: Mapped[dict] = mapped_column(JSONB, default=dict)

    # Results (JSONB) — full calculation output
    results: Mapped[dict] = mapped_column(JSONB, default=dict)

    # Key scalar results for querying (nullable for deterministic-only)
    hip: Mapped[float | None] = mapped_column(Float)          # Deterministic HIP
    p90: Mapped[float | None] = mapped_column(Float)          # Monte Carlo P90
    p50: Mapped[float | None] = mapped_column(Float)          # Monte Carlo P50
    p10: Mapped[float | None] = mapped_column(Float)          # Monte Carlo P10

    created_by: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
