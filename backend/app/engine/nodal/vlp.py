"""
Simplified Vertical Lift Performance (VLP)
===========================================
Average-gradient VLP model using:
  - Hydrostatic head from average in-situ fluid density
  - Frictional pressure loss via Moody friction factor (Swamee-Jain)
  - Linear temperature gradient

V1 simplification: Uses average properties over entire wellbore depth.
Future: Hagedorn-Brown, Beggs-Brill multiphase correlations with
        segmented pressure traverse.

Equation:
  Pwf = Pwh + rho_mix * g * TVD / 144  +  f * rho_mix * v^2 * MD / (2 * d * 144)
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field

import numpy as np


# Physical constants
GRAVITY = 32.174          # ft/s^2
WATER_DENSITY = 62.4      # lb/ft^3
STB_TO_FT3 = 5.615        # ft^3/STB
ROUGHNESS = 0.0006        # ft (new steel tubing)


@dataclass
class VLPCurvePoint:
    """Single point on a VLP curve."""
    q: float    # Flow rate (STB/d)
    pwf: float  # Bottomhole flowing pressure (psia)


@dataclass
class VLPInputs:
    """Input parameters for VLP calculation."""
    tubing_id: float = 2.992       # Tubing ID (inches)
    tvd: float = 8000.0            # True vertical depth (ft)
    md: float | None = None        # Measured depth (ft), defaults to TVD
    pwh: float = 200.0             # Wellhead pressure (psia)
    api_gravity: float = 35.0      # API gravity
    gas_gravity: float = 0.65      # Gas SG (air = 1)
    water_cut: float = 0.0         # Water cut (fraction 0-1)
    gor: float = 500.0             # Producing GOR (scf/STB)
    bo: float = 1.2                # Oil FVF (RB/STB)
    t_surface: float = 100.0       # Surface temperature (degF)
    t_bottomhole: float = 200.0    # Bottomhole temperature (degF)
    q_min: float = 10.0            # Min rate for curve (STB/d)
    q_max: float = 5000.0          # Max rate for curve (STB/d)
    n_points: int = 50


@dataclass
class VLPResult:
    """VLP calculation result."""
    curve: list[VLPCurvePoint]
    pwh: float
    method: str = "simplified_gradient"
    summary: dict = field(default_factory=dict)


def _oil_density(api_gravity: float) -> float:
    """Stock-tank oil density (lb/ft^3) from API gravity."""
    sg_oil = 141.5 / (131.5 + api_gravity)
    return sg_oil * WATER_DENSITY


def _mixture_density(
    api_gravity: float,
    gas_gravity: float,
    water_cut: float,
    gor: float,
    bo: float,
    p_avg: float,
    t_avg: float,
) -> float:
    """Average in-situ mixture density (lb/ft^3).

    Accounts for oil + dissolved gas (in Bo), free gas, and water.
    Simplified: uses average P/T to estimate free gas density.
    """
    sg_oil = 141.5 / (131.5 + api_gravity)
    rho_oil_stock = sg_oil * WATER_DENSITY  # lb/ft^3

    # Oil phase density in-situ (includes dissolved gas via Bo)
    # mass = stock_tank_oil_mass + dissolved_gas_mass, volume = Bo * STB_TO_FT3
    # Rs is implicitly captured in Bo for this simplified model
    rho_oil_insitu = rho_oil_stock / bo  # Approximation

    # Water density (slightly > 62.4 for brine, but close enough for V1)
    rho_water = WATER_DENSITY * 1.02  # ~63.6 lb/ft3

    # Free gas density at average conditions
    # rho_g = (28.97 * SG_g * P) / (Z * 10.732 * T_R)
    # Use Z ~ 0.85 as average
    t_rankine = t_avg + 459.67
    z_avg = 0.85
    rho_gas = (28.97 * gas_gravity * p_avg) / (z_avg * 10.732 * t_rankine) if p_avg > 14.7 else 0.05

    # Liquid holdup: simplified — at low GOR mostly liquid, at high GOR gas dominates
    # For V1 we use volumetric averaging without slip
    oil_frac = (1.0 - water_cut)
    water_frac = water_cut

    # In-situ liquid volume per STB: oil(Bo) + water(Bw~1.0)
    vol_oil = oil_frac * bo * STB_TO_FT3       # ft^3/STB
    vol_water = water_frac * 1.0 * STB_TO_FT3  # ft^3/STB
    vol_liquid = vol_oil + vol_water

    # Free gas volume per STB at average conditions
    # Only counts GOR above solution GOR; for simplicity assume 30% is free at avg P
    free_gas_frac = max(0.0, 1.0 - p_avg / max(p_avg + 500, 1.0))
    free_gas_scf = gor * oil_frac * free_gas_frac
    vol_gas = free_gas_scf * (14.7 / max(p_avg, 14.7)) * (t_rankine / 520.0) * z_avg  # ft^3/STB

    total_vol = vol_liquid + vol_gas
    if total_vol <= 0:
        return rho_oil_insitu

    # Mass per STB
    mass_oil = rho_oil_stock * oil_frac * STB_TO_FT3   # lb/STB (stock tank basis)
    mass_water = rho_water * water_frac * STB_TO_FT3
    mass_gas = rho_gas * vol_gas
    total_mass = mass_oil + mass_water + mass_gas

    return total_mass / total_vol  # lb/ft^3


def _swamee_jain_friction(reynolds: float, roughness: float, diameter_ft: float) -> float:
    """Moody friction factor via Swamee-Jain explicit approximation.

    f = 0.25 / [log10(e/3.7d + 5.74/Re^0.9)]^2
    """
    if reynolds < 2100:
        # Laminar
        return 64.0 / max(reynolds, 1.0)

    rel_rough = roughness / diameter_ft
    denom = math.log10(rel_rough / 3.7 + 5.74 / reynolds**0.9)
    return 0.25 / denom**2


def compute_vlp_point(q_liquid: float, inputs: VLPInputs) -> float:
    """Compute bottomhole flowing pressure for a given liquid rate.

    Returns Pwf (psia).
    """
    tvd = inputs.tvd
    md = inputs.md if inputs.md is not None else tvd
    d_in = inputs.tubing_id
    d_ft = d_in / 12.0
    area = math.pi / 4.0 * d_ft**2  # ft^2

    # Average pressure estimate (iterate once)
    p_avg = inputs.pwh + 0.4 * tvd  # Initial guess: ~0.4 psi/ft gradient
    t_avg = (inputs.t_surface + inputs.t_bottomhole) / 2.0

    rho_mix = _mixture_density(
        inputs.api_gravity, inputs.gas_gravity, inputs.water_cut,
        inputs.gor, inputs.bo, p_avg, t_avg,
    )

    # Hydrostatic head: dp = rho * g * TVD / (144 * gc)
    # In oilfield units: dp (psi) = rho (lb/ft3) * TVD (ft) / 144
    dp_hydrostatic = rho_mix * tvd / 144.0

    # Friction loss
    # Convert liquid rate to ft^3/s
    q_total_ft3_s = q_liquid * STB_TO_FT3 / 86400.0 * inputs.bo  # account for FVF
    if q_total_ft3_s > 0 and area > 0:
        velocity = q_total_ft3_s / area  # ft/s

        # Reynolds number: Re = rho * v * d / mu
        # Use mu ~ 1-5 cp for oil-water mix (assume 2 cp avg for V1)
        mu_avg = 2.0  # cp
        mu_lbf = mu_avg * 6.72e-4  # convert cp to lb/(ft·s)
        reynolds = rho_mix * velocity * d_ft / mu_lbf if mu_lbf > 0 else 1e4

        f = _swamee_jain_friction(reynolds, ROUGHNESS, d_ft)

        # Friction loss: dp = f * rho * v^2 * L / (2 * d * 144 * gc)
        dp_friction = f * rho_mix * velocity**2 * md / (2.0 * d_ft * 144.0 * GRAVITY) * GRAVITY
        # Simplifies to: f * rho * v^2 * L / (2 * d * 144)
        dp_friction = f * rho_mix * velocity**2 * md / (2.0 * d_ft * 144.0)
    else:
        dp_friction = 0.0

    pwf = inputs.pwh + dp_hydrostatic + dp_friction

    # Refine: iterate once with better p_avg
    p_avg_new = (inputs.pwh + pwf) / 2.0
    rho_mix_2 = _mixture_density(
        inputs.api_gravity, inputs.gas_gravity, inputs.water_cut,
        inputs.gor, inputs.bo, p_avg_new, t_avg,
    )
    dp_hydro_2 = rho_mix_2 * tvd / 144.0

    if q_total_ft3_s > 0 and area > 0:
        velocity = q_total_ft3_s / area
        mu_lbf = mu_avg * 6.72e-4
        reynolds = rho_mix_2 * velocity * d_ft / mu_lbf if mu_lbf > 0 else 1e4
        f2 = _swamee_jain_friction(reynolds, ROUGHNESS, d_ft)
        dp_fric_2 = f2 * rho_mix_2 * velocity**2 * md / (2.0 * d_ft * 144.0)
    else:
        dp_fric_2 = 0.0

    pwf = inputs.pwh + dp_hydro_2 + dp_fric_2
    return max(pwf, inputs.pwh)


def compute_vlp_curve(inputs: VLPInputs) -> VLPResult:
    """Generate a VLP curve (Pwf vs q) for the given wellbore configuration."""
    if inputs.tvd <= 0:
        raise ValueError("TVD must be positive")
    if inputs.tubing_id <= 0:
        raise ValueError("Tubing ID must be positive")

    q_arr = np.linspace(inputs.q_min, inputs.q_max, inputs.n_points)
    curve = []
    for q in q_arr:
        pwf = compute_vlp_point(float(q), inputs)
        curve.append(VLPCurvePoint(q=float(q), pwf=pwf))

    return VLPResult(
        curve=curve,
        pwh=inputs.pwh,
        method="simplified_gradient",
        summary={
            "method": "Simplified Gradient VLP",
            "tubing_id_in": inputs.tubing_id,
            "tvd_ft": inputs.tvd,
            "pwh_psia": inputs.pwh,
            "api_gravity": inputs.api_gravity,
            "water_cut": inputs.water_cut,
            "gor_scf_stb": inputs.gor,
        },
    )
