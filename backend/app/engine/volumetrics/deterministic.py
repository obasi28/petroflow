"""
Deterministic Volumetric Estimation
=====================================
OOIP and OGIP calculations using the standard volumetric equation.
All units are oilfield (acres, ft, fraction, RB/STB, ft³/scf, psia, °R).

References:
  - Craft, Hawkins & Terry, "Applied Petroleum Reservoir Engineering"
  - Dake, "Fundamentals of Reservoir Engineering"
"""

from dataclasses import dataclass, asdict


# Conversion constant: bbl per acre-ft = 43560 ft²/acre / 5.615 ft³/bbl
BBL_PER_ACRE_FT = 7758.0

# Conversion constant: ft³ per acre-ft
FT3_PER_ACRE_FT = 43560.0


@dataclass
class VolumetricInputs:
    """Input parameters for volumetric calculation."""
    area_acres: float           # Drainage area (acres)
    net_pay_ft: float           # Net pay thickness (ft)
    porosity: float             # Porosity (fraction, 0-1)
    water_saturation: float     # Initial water saturation (fraction, 0-1)
    fvf: float                  # Formation volume factor (Bo in RB/STB for oil, Bg in ft³/scf for gas)
    fluid_type: str = "oil"     # "oil" or "gas"
    # Optional gas-specific inputs (Z-factor form)
    initial_pressure: float | None = None   # psia
    temperature: float | None = None         # °R (Rankine)
    z_factor: float | None = None


@dataclass
class VolumetricResult:
    """Output from deterministic volumetric calculation."""
    hydrocarbon_in_place: float     # OOIP (STB) or OGIP (scf)
    unit: str                       # "STB" or "scf"
    fluid_type: str
    pore_volume_bbl: float          # Pore volume (bbl)
    hc_pore_volume_bbl: float       # Hydrocarbon pore volume (bbl)
    inputs: dict

    def to_dict(self) -> dict:
        return asdict(self)


@dataclass
class SensitivityItem:
    """Single parameter sensitivity result for tornado chart."""
    variable: str
    label: str
    base_value: float
    low_value: float
    high_value: float
    hip_at_low: float       # HIP when parameter is at -variation
    hip_at_base: float      # HIP at base case
    hip_at_high: float      # HIP when parameter is at +variation


def calculate_ooip(
    area_acres: float,
    net_pay_ft: float,
    porosity: float,
    water_saturation: float,
    bo: float,
) -> float:
    """
    Calculate Original Oil In Place (OOIP) using volumetric method.

    OOIP = 7758 × A × h × φ × (1 - Sw) / Bo

    Args:
        area_acres: Drainage area in acres
        net_pay_ft: Net pay thickness in feet
        porosity: Porosity as fraction (0-1)
        water_saturation: Water saturation as fraction (0-1)
        bo: Oil formation volume factor (RB/STB)

    Returns:
        OOIP in stock tank barrels (STB)
    """
    if bo <= 0:
        raise ValueError("Formation volume factor (Bo) must be positive")
    if not (0 <= porosity <= 1):
        raise ValueError("Porosity must be between 0 and 1")
    if not (0 <= water_saturation <= 1):
        raise ValueError("Water saturation must be between 0 and 1")

    return BBL_PER_ACRE_FT * area_acres * net_pay_ft * porosity * (1 - water_saturation) / bo


def calculate_ogip(
    area_acres: float,
    net_pay_ft: float,
    porosity: float,
    water_saturation: float,
    bg: float,
) -> float:
    """
    Calculate Original Gas In Place (OGIP) using volumetric method.

    OGIP = 43560 × A × h × φ × (1 - Sw) / Bg

    Args:
        area_acres: Drainage area in acres
        net_pay_ft: Net pay thickness in feet
        porosity: Porosity as fraction (0-1)
        water_saturation: Water saturation as fraction (0-1)
        bg: Gas formation volume factor (ft³/scf)

    Returns:
        OGIP in standard cubic feet (scf)
    """
    if bg <= 0:
        raise ValueError("Gas formation volume factor (Bg) must be positive")

    return FT3_PER_ACRE_FT * area_acres * net_pay_ft * porosity * (1 - water_saturation) / bg


def calculate_ogip_zfactor(
    area_acres: float,
    net_pay_ft: float,
    porosity: float,
    water_saturation: float,
    initial_pressure: float,
    temperature_rankine: float,
    z_factor: float,
) -> float:
    """
    Calculate OGIP using Z-factor form (no Bg needed).

    OGIP = 43560 × A × h × φ × (1 - Sw) × (pi / (Zi × T)) × (1 / 0.02829)

    Equivalent to OGIP = 43560 × A × h × φ × (1 - Sw) / Bg
    where Bg = 0.02829 × Z × T / p

    Args:
        initial_pressure: Initial reservoir pressure (psia)
        temperature_rankine: Reservoir temperature (°R = °F + 459.67)
        z_factor: Gas compressibility factor at initial conditions

    Returns:
        OGIP in standard cubic feet (scf)
    """
    bg = 0.02829 * z_factor * temperature_rankine / initial_pressure
    return calculate_ogip(area_acres, net_pay_ft, porosity, water_saturation, bg)


def calculate_volumetric(inputs: VolumetricInputs) -> VolumetricResult:
    """
    Unified volumetric calculation for oil or gas.

    Args:
        inputs: VolumetricInputs dataclass

    Returns:
        VolumetricResult with HIP and intermediate values
    """
    pv_bbl = BBL_PER_ACRE_FT * inputs.area_acres * inputs.net_pay_ft * inputs.porosity
    hcpv_bbl = pv_bbl * (1 - inputs.water_saturation)

    if inputs.fluid_type == "oil":
        hip = calculate_ooip(
            inputs.area_acres, inputs.net_pay_ft,
            inputs.porosity, inputs.water_saturation, inputs.fvf,
        )
        unit = "STB"
    elif inputs.fluid_type == "gas":
        if inputs.initial_pressure and inputs.temperature and inputs.z_factor:
            hip = calculate_ogip_zfactor(
                inputs.area_acres, inputs.net_pay_ft,
                inputs.porosity, inputs.water_saturation,
                inputs.initial_pressure, inputs.temperature, inputs.z_factor,
            )
        else:
            hip = calculate_ogip(
                inputs.area_acres, inputs.net_pay_ft,
                inputs.porosity, inputs.water_saturation, inputs.fvf,
            )
        unit = "scf"
    else:
        raise ValueError(f"Unknown fluid type: {inputs.fluid_type}")

    return VolumetricResult(
        hydrocarbon_in_place=hip,
        unit=unit,
        fluid_type=inputs.fluid_type,
        pore_volume_bbl=pv_bbl,
        hc_pore_volume_bbl=hcpv_bbl,
        inputs=asdict(inputs),
    )


# Recovery factor estimates by drive mechanism (fraction)
RECOVERY_FACTORS: dict[str, dict] = {
    "solution_gas": {"min": 0.05, "typical": 0.15, "max": 0.30},
    "gas_cap": {"min": 0.20, "typical": 0.30, "max": 0.40},
    "water_drive": {"min": 0.35, "typical": 0.50, "max": 0.75},
    "gravity_drainage": {"min": 0.40, "typical": 0.55, "max": 0.80},
    "gas_expansion": {"min": 0.50, "typical": 0.70, "max": 0.80},
    "combination": {"min": 0.15, "typical": 0.30, "max": 0.50},
}


def estimate_recovery_factor(
    drive_mechanism: str,
    api_gravity: float | None = None,
) -> dict:
    """
    Estimate recovery factor range by drive mechanism.

    Args:
        drive_mechanism: One of the RECOVERY_FACTORS keys
        api_gravity: Optional API gravity for refinement

    Returns:
        Dict with min, typical, max recovery factors
    """
    rf = RECOVERY_FACTORS.get(drive_mechanism, RECOVERY_FACTORS["combination"]).copy()

    # Light oil (high API) tends toward higher recovery
    if api_gravity is not None and drive_mechanism in ("solution_gas", "water_drive"):
        if api_gravity > 35:
            rf["typical"] = min(rf["typical"] * 1.15, rf["max"])
        elif api_gravity < 20:
            rf["typical"] = max(rf["typical"] * 0.80, rf["min"])

    return rf


def calculate_reserves(hip: float, recovery_factor: float) -> float:
    """Calculate recoverable reserves = HIP × RF."""
    return hip * recovery_factor


def sensitivity_tornado(
    inputs: VolumetricInputs,
    variation_pct: float = 0.20,
) -> list[SensitivityItem]:
    """
    Generate tornado chart data by varying each parameter ±variation_pct.

    Args:
        inputs: Base case volumetric inputs
        variation_pct: Fractional variation (0.20 = ±20%)

    Returns:
        List of SensitivityItem sorted by impact (highest first)
    """
    base_result = calculate_volumetric(inputs)
    base_hip = base_result.hydrocarbon_in_place

    # Parameters to vary with their labels
    params = [
        ("area_acres", "Area (acres)"),
        ("net_pay_ft", "Net Pay (ft)"),
        ("porosity", "Porosity"),
        ("water_saturation", "Water Saturation"),
        ("fvf", "Formation Volume Factor"),
    ]

    results = []
    for param_name, label in params:
        base_val = getattr(inputs, param_name)
        if base_val == 0:
            continue

        low_val = base_val * (1 - variation_pct)
        high_val = base_val * (1 + variation_pct)

        # Clamp fractions to [0, 1]
        if param_name in ("porosity", "water_saturation"):
            low_val = max(0, low_val)
            high_val = min(1, high_val)

        # Calculate HIP at low and high
        low_inputs = VolumetricInputs(**{**asdict(inputs), param_name: low_val})
        high_inputs = VolumetricInputs(**{**asdict(inputs), param_name: high_val})

        hip_low = calculate_volumetric(low_inputs).hydrocarbon_in_place
        hip_high = calculate_volumetric(high_inputs).hydrocarbon_in_place

        results.append(SensitivityItem(
            variable=param_name,
            label=label,
            base_value=base_val,
            low_value=low_val,
            high_value=high_val,
            hip_at_low=hip_low,
            hip_at_base=base_hip,
            hip_at_high=hip_high,
        ))

    # Sort by absolute impact (descending)
    results.sort(key=lambda x: abs(x.hip_at_high - x.hip_at_low), reverse=True)
    return results
