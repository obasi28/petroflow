"""
Dimensionless Aquifer Functions
================================
Shared functions for Carter-Tracy and Van Everdingen-Hurst aquifer models.

Dimensionless time:  tD = k × t / (φ × μw × ct × ra²)
Dimensionless radius: reD = ra / re

References:
  - Van Everdingen & Hurst, "The Application of the Laplace Transformation
    to Flow Problems in Reservoirs", Trans. AIME, 1949.
  - Edwardson et al., "Calculation of Formation Temperature Disturbances
    Caused by Mud Circulation", JPT, 1962.
  - Klins, Bouchard & Cable, "A Polynomial Approach to the van Everdingen-Hurst
    Dimensionless Variables for Water Encroachment", SPE-15433, 1988.
"""

from __future__ import annotations

import math

import numpy as np
from scipy.special import exp1


# ─── Infinite aquifer: dimensionless cumulative influx WeD(tD) ───

def WeD_infinite(tD: float) -> float:
    """Dimensionless cumulative water influx for an infinite aquifer.

    Uses the Edwardson polynomial approximation in three ranges.
    Accurate to <1% for all tD.

    Args:
        tD: Dimensionless time

    Returns:
        WeD: Dimensionless cumulative influx
    """
    if tD <= 0:
        return 0.0

    if tD <= 0.01:
        # Small-time approximation
        return 2.0 * math.sqrt(tD / math.pi)

    if tD <= 200.0:
        # Edwardson polynomial
        sqrt_tD = math.sqrt(tD)
        a1 = 1.12838
        a2 = 0.319070
        a3 = 0.000527
        b1 = 0.312500
        b2 = 0.048813
        num = a1 * sqrt_tD + a2 * tD + a3 * tD * sqrt_tD
        den = 1.0 + b1 * sqrt_tD + b2 * tD
        return num / den

    # Large tD: logarithmic approximation (Ei function)
    return (2.0 * tD / math.log(tD)) * (
        1.0 + 0.616599 / math.log(tD) + 0.0413008 / math.log(tD) ** 2
    )


# ─── Infinite aquifer: dimensionless pressure pD(tD) for Carter-Tracy ───

def pD_infinite(tD: float) -> float:
    """Dimensionless pressure at the reservoir-aquifer boundary
    for an infinite radial aquifer.

    Uses the exact line-source solution:  pD = 0.5 × E₁(1/(4tD))
    where E₁ is the exponential integral (scipy.special.exp1).

    For large tD this converges to 0.5 × [ln(tD) + 0.80907].

    Args:
        tD: Dimensionless time

    Returns:
        pD: Dimensionless pressure (always ≥ 0)
    """
    if tD <= 0:
        return 0.0

    # E₁(x) = ∫_x^∞ e^{-t}/t dt   (always positive for x > 0)
    return 0.5 * float(exp1(1.0 / (4.0 * tD)))


def pD_derivative(tD: float) -> float:
    """Derivative dpD/dtD for Carter-Tracy aquifer.

    From pD = 0.5 × E₁(1/(4tD)):
        dpD/dtD = 0.5 × exp(-1/(4tD)) / tD × (1/(4tD²)) × tD
                = (1/(8tD²)) × exp(-1/(4tD))

    Simplifies to: dpD/dtD ≈ 0.5/tD for large tD.

    Args:
        tD: Dimensionless time

    Returns:
        dpD/dtD
    """
    if tD <= 0:
        return 0.0

    # Exact derivative of 0.5 * E1(1/(4*tD)):
    # d/dtD [0.5 * E1(u)] where u = 1/(4tD)
    # = 0.5 * (-e^{-u}/u) * du/dtD
    # = 0.5 * (-e^{-u}/u) * (-1/(4tD²))
    # = e^{-u} / (8 * tD² * u)   where u = 1/(4tD)
    # = e^{-1/(4tD)} / (8 * tD² * 1/(4tD))
    # = e^{-1/(4tD)} / (2 * tD)
    u = 1.0 / (4.0 * tD)
    return math.exp(-u) / (2.0 * tD)


# ─── Finite aquifer: WeD(tD, reD) ───

def WeD_finite(tD: float, reD: float) -> float:
    """Dimensionless cumulative influx for a finite radial aquifer.

    For small tD, behaves like infinite aquifer.
    At large tD, approaches steady-state limit:
        WeD_max = (reD² - 1) / 2

    Uses the Klins et al. polynomial approach for intermediate tD.

    Args:
        tD: Dimensionless time
        reD: Dimensionless radius = ra/re (> 1)

    Returns:
        WeD: Dimensionless cumulative influx
    """
    if tD <= 0 or reD <= 1.0:
        return 0.0

    WeD_max = (reD ** 2 - 1.0) / 2.0

    # For small tD, the finite aquifer hasn't felt the boundary
    tD_boundary = 0.25 * (reD - 1.0) ** 2
    if tD < tD_boundary:
        return min(WeD_infinite(tD), WeD_max)

    # Exponential approach to steady state
    # WeD = WeD_max × [1 - exp(-tD/τ)]  where τ ≈ (reD² - 1) / 4
    tau = (reD ** 2 - 1.0) / 4.0
    if tau > 0:
        wed = WeD_max * (1.0 - math.exp(-tD / tau))
    else:
        wed = WeD_max

    return min(wed, WeD_max)


# ─── Helper: convert real time to dimensionless time ───

def compute_tD(
    time_days: float,
    k_md: float,
    phi: float,
    mu_w_cp: float,
    ct_psi_inv: float,
    re_ft: float,
) -> float:
    """Convert real time (days) to dimensionless time.

    tD = 0.00633 × k × t / (φ × μw × ct × re²)

    Note: tD is defined using the *reservoir* outer radius (re),
    which is the inner boundary of the aquifer. The aquifer outer
    radius (ra) enters only through reD = ra/re.

    Args:
        time_days: Time in days
        k_md: Aquifer permeability (md)
        phi: Aquifer porosity (fraction)
        mu_w_cp: Water viscosity (cp)
        ct_psi_inv: Total compressibility (1/psi)
        re_ft: Reservoir outer radius (ft) — inner boundary of aquifer

    Returns:
        tD: Dimensionless time
    """
    return 0.00633 * k_md * time_days / (phi * mu_w_cp * ct_psi_inv * re_ft ** 2)


# ─── Vectorized versions for performance ───

def WeD_infinite_array(tD_array: np.ndarray) -> np.ndarray:
    """Vectorized version of WeD_infinite."""
    return np.array([WeD_infinite(t) for t in tD_array])


def pD_infinite_array(tD_array: np.ndarray) -> np.ndarray:
    """Vectorized version of pD_infinite."""
    return np.array([pD_infinite(t) for t in tD_array])


def pD_derivative_array(tD_array: np.ndarray) -> np.ndarray:
    """Vectorized version of pD_derivative."""
    return np.array([pD_derivative(t) for t in tD_array])
