from pydantic import BaseModel, Field
from uuid import UUID
from datetime import datetime


# ── IPR Input ──

class TestPointInput(BaseModel):
    """Single flow-rate / pressure test point."""
    q: float = Field(..., ge=0, description="Flow rate (STB/d)")
    pwf: float = Field(..., ge=0, description="Flowing bottom-hole pressure (psia)")


class IPRInput(BaseModel):
    """IPR model specification."""
    model: str = Field(default="vogel", pattern="^(vogel|fetkovich|jones|composite|standing)$")
    pr: float = Field(..., gt=0, description="Reservoir pressure (psia)")
    q_test: float | None = Field(default=None, gt=0, description="Test flow rate (STB/d)")
    pwf_test: float | None = Field(default=None, gt=0, description="Test flowing BHP (psia)")
    test_points: list[TestPointInput] | None = Field(default=None, description="Multi-point test data")
    pb: float | None = Field(default=None, gt=0, description="Bubble point pressure (psia)")
    fe: float | None = Field(default=None, gt=0, le=2.0, description="Flow efficiency")
    skin: float | None = Field(default=None, description="Skin factor")


# ── VLP Input ──

class VLPInput(BaseModel):
    """VLP (simplified gradient) specification."""
    tubing_id: float = Field(default=2.992, gt=0, description="Tubing ID (inches)")
    tvd: float = Field(default=8000, gt=0, description="True vertical depth (ft)")
    pwh: float = Field(default=200, gt=0, description="Wellhead pressure (psia)")
    api_gravity: float = Field(default=35, gt=0, le=80, description="Oil API gravity")
    gas_gravity: float = Field(default=0.75, gt=0, le=2.0, description="Gas specific gravity")
    water_cut: float = Field(default=0.0, ge=0, le=1.0, description="Water cut (fraction)")
    gor: float = Field(default=500, ge=0, description="Gas-oil ratio (scf/STB)")
    bo: float = Field(default=1.2, gt=0, description="Oil FVF (RB/STB)")
    t_surface: float = Field(default=100, gt=0, description="Surface temperature (°F)")
    t_bottomhole: float = Field(default=200, gt=0, description="Bottomhole temperature (°F)")


# ── Sensitivity ──

class SensitivityParamInput(BaseModel):
    """Sensitivity parameter to sweep."""
    parameter: str = Field(
        ...,
        pattern="^(pr|skin|tubing_id|pwh|water_cut|gor)$",
        description="Parameter to vary",
    )
    values: list[float] = Field(..., min_length=2, max_length=10, description="Values to evaluate")


# ── Analyze Request ──

class NodalAnalyzeRequest(BaseModel):
    """Stateless nodal analysis request."""
    ipr: IPRInput
    vlp: VLPInput = Field(default_factory=VLPInput)
    run_sensitivity: bool = Field(default=False)
    sensitivity_params: list[SensitivityParamInput] | None = None


# ── Response Types ──

class CurvePointResponse(BaseModel):
    q: float
    pwf: float


class OperatingPointResponse(BaseModel):
    q: float
    pwf: float
    found: bool


class SensitivityCaseResponse(BaseModel):
    label: str
    value: float
    ipr_curve: list[CurvePointResponse]
    vlp_curve: list[CurvePointResponse]
    operating_point: OperatingPointResponse


class SensitivityFamilyResponse(BaseModel):
    parameter: str
    cases: list[SensitivityCaseResponse]


class NodalAnalyzeResponse(BaseModel):
    """Full nodal analysis result."""
    ipr_model: str
    ipr_curve: list[CurvePointResponse]
    vlp_curve: list[CurvePointResponse]
    operating_point: OperatingPointResponse
    aof: float
    j: float | None
    sensitivities: list[SensitivityFamilyResponse] | None = None
    summary: dict


# ── CRUD (saved analyses) ──

class NodalAnalysisCreate(BaseModel):
    """Save a nodal analysis."""
    name: str = Field(..., min_length=1, max_length=255)
    ipr_model: str = Field(default="vogel", pattern="^(vogel|fetkovich|jones|composite|standing)$")
    inputs: dict
    results: dict
    q_op: float | None = None
    pwf_op: float | None = None
    aof: float | None = None
    j_index: float | None = None


class NodalAnalysisResponse(BaseModel):
    """Saved nodal analysis row."""
    id: UUID
    well_id: UUID
    team_id: UUID
    name: str
    ipr_model: str
    inputs: dict
    results: dict
    q_op: float | None
    pwf_op: float | None
    aof: float | None
    j_index: float | None
    created_by: UUID
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
