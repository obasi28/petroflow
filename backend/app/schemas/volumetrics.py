from pydantic import BaseModel, Field
from uuid import UUID
from datetime import datetime


# ── Deterministic Calculation ──

class DeterministicRequest(BaseModel):
    """Stateless deterministic volumetric calculation."""
    area_acres: float = Field(..., gt=0, description="Drainage area (acres)")
    net_pay_ft: float = Field(..., gt=0, description="Net pay thickness (ft)")
    porosity: float = Field(..., ge=0.001, le=0.50, description="Porosity (fraction)")
    water_saturation: float = Field(..., ge=0.0, le=0.99, description="Water saturation (fraction)")
    fvf: float = Field(..., gt=0, description="Formation volume factor (Bo RB/STB or Bg ft³/scf)")
    fluid_type: str = Field(default="oil", pattern="^(oil|gas)$")
    # Optional z-factor form for gas
    initial_pressure: float | None = Field(default=None, gt=0, description="Initial pressure (psia)")
    temperature: float | None = Field(default=None, gt=0, description="Temperature (°R)")
    z_factor: float | None = Field(default=None, gt=0, description="Z-factor at initial conditions")
    # Sensitivity
    run_sensitivity: bool = Field(default=True, description="Include tornado sensitivity analysis")
    variation_pct: float = Field(default=0.20, ge=0.05, le=0.50, description="Sensitivity variation (fraction)")


class SensitivityItemResponse(BaseModel):
    """Single parameter sensitivity result."""
    variable: str
    label: str
    base_value: float
    low_value: float
    high_value: float
    hip_at_low: float
    hip_at_base: float
    hip_at_high: float


class DeterministicResponse(BaseModel):
    """Deterministic volumetric result."""
    hydrocarbon_in_place: float
    unit: str
    fluid_type: str
    pore_volume_bbl: float
    hc_pore_volume_bbl: float
    inputs: dict
    sensitivity: list[SensitivityItemResponse] | None = None


# ── Monte Carlo Calculation ──

class ParameterDistributionInput(BaseModel):
    """Distribution definition for a single parameter."""
    name: str = Field(..., description="Parameter name: area_acres, net_pay_ft, porosity, water_saturation, fvf")
    dist_type: str = Field(default="triangular", pattern="^(triangular|normal|lognormal|uniform|beta)$")
    min_val: float | None = None
    mode_val: float | None = None
    max_val: float | None = None
    mean: float | None = None
    std: float | None = None
    alpha: float | None = None
    beta_param: float | None = None
    lower_bound: float | None = None
    upper_bound: float | None = None


class CorrelationPairInput(BaseModel):
    """Rank correlation between two parameters."""
    param_a: str
    param_b: str
    correlation: float = Field(..., ge=-1, le=1)


class MonteCarloRequest(BaseModel):
    """Monte Carlo probabilistic volumetric calculation."""
    distributions: list[ParameterDistributionInput] = Field(
        ..., min_length=3, description="Parameter distributions (at least area, net_pay, porosity)"
    )
    fluid_type: str = Field(default="oil", pattern="^(oil|gas)$")
    n_iterations: int = Field(default=10000, ge=100, le=100000)
    seed: int | None = Field(default=42)
    correlations: list[CorrelationPairInput] | None = None
    # Fixed values for params not in distributions
    fvf: float | None = Field(default=None, gt=0)
    initial_pressure: float | None = None
    temperature: float | None = None
    z_factor: float | None = None


class MonteCarloResponse(BaseModel):
    """Monte Carlo result (SPE/PRMS convention)."""
    p90: float
    p50: float
    p10: float
    mean: float
    std: float
    histogram_bins: list[float]
    histogram_counts: list[int]
    cdf_values: list[float]
    cdf_probabilities: list[float]
    convergence_p50: list[float]
    convergence_iterations: list[int]
    n_iterations: int
    fluid_type: str
    unit: str


# ── Cross-Check ──

class CrossCheckRequest(BaseModel):
    """Compare volumetric estimate against MB or DCA."""
    vol_hip: float = Field(..., gt=0, description="Volumetric OOIP/OGIP")
    mb_hip: float | None = Field(default=None, gt=0, description="Material balance OOIP/OGIP")
    dca_eur: float | None = Field(default=None, gt=0, description="DCA estimated ultimate recovery")
    cumulative_production: float = Field(default=0.0, ge=0)


class CrossCheckItemResponse(BaseModel):
    """Single cross-check result."""
    method_a: str
    method_b: str
    value_a: float
    value_b: float
    difference_pct: float
    status: str  # green, yellow, red
    message: str
    implied_rf: float | None = None


class CrossCheckResponse(BaseModel):
    """Cross-check results."""
    comparisons: list[CrossCheckItemResponse]


# ── Saved Analysis ──

class VolumetricAnalysisCreate(BaseModel):
    """Save a volumetric analysis to a well."""
    name: str = Field(..., min_length=1, max_length=255)
    fluid_type: str = Field(default="oil", pattern="^(oil|gas)$")
    method: str = Field(default="deterministic", pattern="^(deterministic|probabilistic)$")
    inputs: dict
    results: dict
    hip: float | None = None
    p90: float | None = None
    p50: float | None = None
    p10: float | None = None


class VolumetricAnalysisResponse(BaseModel):
    """Saved volumetric analysis response."""
    id: UUID
    well_id: UUID
    team_id: UUID
    name: str
    fluid_type: str
    method: str
    inputs: dict
    results: dict
    hip: float | None
    p90: float | None
    p50: float | None
    p10: float | None
    created_by: UUID
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
