import uuid
from sqlalchemy import String, Float, ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.dialects.postgresql import UUID, JSONB
from app.database import Base
from app.models.base import TimestampMixin, generate_uuid


class NodalAnalysis(Base, TimestampMixin):
    __tablename__ = "nodal_analyses"
    __table_args__ = (
        Index("idx_nodal_well", "well_id"),
        Index("idx_nodal_team", "team_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=generate_uuid)
    well_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("wells.id", ondelete="CASCADE"))
    team_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("teams.id", ondelete="CASCADE"))

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    ipr_model: Mapped[str] = mapped_column(String(20), default="vogel")

    # Inputs (JSONB) — IPR + VLP parameters
    inputs: Mapped[dict] = mapped_column(JSONB, default=dict)

    # Results (JSONB) — full curves, operating point, sensitivity
    results: Mapped[dict] = mapped_column(JSONB, default=dict)

    # Key scalar results for querying
    q_op: Mapped[float | None] = mapped_column(Float)       # Operating rate (STB/d)
    pwf_op: Mapped[float | None] = mapped_column(Float)     # Operating BHP (psia)
    aof: Mapped[float | None] = mapped_column(Float)        # Absolute open flow (STB/d)
    j_index: Mapped[float | None] = mapped_column(Float)    # Productivity index (STB/d/psi)

    created_by: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
