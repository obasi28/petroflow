"""
Van Everdingen-Hurst Aquifer Model
=====================================
The most rigorous analytical aquifer model, using the principle of
superposition to compute cumulative water influx.

At each time step n:

    We(t_n) = B × Σ_{j=1}^{n} Δp_j × WeD(tD_n - tD_j)

where WeD is the dimensionless cumulative influx function and Δp_j is
the pressure drop at step j.

Advantages:
  - Most accurate analytical solution
  - Supports both finite and infinite aquifers
  - Captures full transient behavior

Limitations:
  - O(N²) computation due to superposition
  - Requires tabulated WeD for finite aquifers

References:
  - Van Everdingen, A.F. and Hurst, W., "The Application of the Laplace
    Transformation to Flow Problems in Reservoirs", Trans. AIME, 1949.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np

from .dimensionless import compute_tD, WeD_infinite, WeD_finite
from .pot_aquifer import AquiferResult


@dataclass
class VEHParams:
    """Parameters for the Van Everdingen-Hurst aquifer model."""
    k: float            # Aquifer permeability (md)
    phi: float          # Aquifer porosity (fraction)
    mu_w: float         # Water viscosity (cp)
    ct: float           # Total compressibility (1/psi)
    re: float           # Reservoir outer radius (ft)
    ra: float           # Aquifer outer radius (ft)
    h: float            # Net aquifer thickness (ft)
    theta: float = 360.0  # Encroachment angle (degrees)
    pi: float = 4000.0  # Initial aquifer pressure (psia)
    infinite: bool = True  # True = infinite aquifer, False = finite


class VanEverdingenHurst:
    """Van Everdingen-Hurst superposition aquifer model.

    Usage::

        aq = VanEverdingenHurst(k=100, phi=0.2, mu_w=0.5, ct=6e-6,
                                re=5000, ra=50000, h=100, pi=4000)
        result = aq.calculate(
            times_days=[0, 365, 730, ...],
            pressures_psi=[4000, 3900, 3800, ...],
        )
    """

    def __init__(
        self,
        k: float,
        phi: float,
        mu_w: float,
        ct: float,
        re: float,
        ra: float,
        h: float,
        theta: float = 360.0,
        pi: float = 4000.0,
        infinite: bool = True,
    ) -> None:
        self.k = k
        self.phi = phi
        self.mu_w = mu_w
        self.ct = ct
        self.re = re
        self.ra = ra
        self.h = h
        self.theta = theta
        self.pi = pi
        self.infinite = infinite

        self.f = theta / 360.0
        self.reD = ra / re

        # Aquifer constant: B = 1.119 × φ × ct × re² × h × f  (bbl/psi)
        self.B = 1.119 * phi * ct * re ** 2 * h * self.f

    @classmethod
    def from_params(cls, params: VEHParams) -> "VanEverdingenHurst":
        return cls(
            k=params.k, phi=params.phi, mu_w=params.mu_w, ct=params.ct,
            re=params.re, ra=params.ra, h=params.h,
            theta=params.theta, pi=params.pi, infinite=params.infinite,
        )

    def _WeD(self, tD: float) -> float:
        """Select appropriate WeD function based on aquifer type."""
        if self.infinite:
            return WeD_infinite(tD)
        return WeD_finite(tD, self.reD)

    def calculate(
        self,
        times_days: list[float],
        pressures_psi: list[float],
    ) -> AquiferResult:
        """Calculate cumulative water influx using VEH superposition.

        Uses the pressure-averaging approach:
            Δp_j = 0.5 × (p_{j-1} - p_{j+1}) for interior steps
            Δp_1 = pi - p_1

        Then:
            We(t_n) = B × Σ_{j=1}^{n} Δp_j × WeD(tD_n - tD_j)

        This is O(N²) but gives the most accurate analytical result.

        Args:
            times_days: Time at each pressure step (days)
            pressures_psi: Reservoir pressure at each step (psia)

        Returns:
            AquiferResult
        """
        n = len(pressures_psi)
        We = np.zeros(n)
        qw = np.zeros(n)
        p_aq = np.full(n, self.pi)

        # Pre-compute dimensionless times (uses re, not ra)
        tD = np.array([
            compute_tD(t, self.k, self.phi, self.mu_w, self.ct, self.re)
            for t in times_days
        ])

        # Compute pressure drops (staircase/midpoint approach)
        dp = np.zeros(n)
        for j in range(1, n):
            if j == 1:
                dp[j] = self.pi - pressures_psi[j]
            elif j < n - 1:
                dp[j] = 0.5 * (pressures_psi[j - 1] - pressures_psi[j + 1])
            else:
                dp[j] = 0.5 * (pressures_psi[j - 1] - pressures_psi[j])

        # Superposition: We(t_n) = B × Σ Δp_j × WeD(tD_n - tD_j)
        for i in range(1, n):
            we_sum = 0.0
            for j in range(1, i + 1):
                dt_D = tD[i] - tD[j - 1]
                if dt_D > 0 and dp[j] > 0:
                    we_sum += dp[j] * self._WeD(dt_D)

            We[i] = self.B * we_sum

            # Rate from finite difference
            dt = times_days[i] - times_days[i - 1]
            qw[i] = (We[i] - We[i - 1]) / dt if dt > 0 else 0.0

            # Aquifer pressure estimate
            if self.B > 0 and self.ct > 0:
                p_aq[i] = self.pi - We[i] / (self.B / self.ct)
            else:
                p_aq[i] = self.pi

        return AquiferResult(
            We=We.tolist(),
            qw_rate=qw.tolist(),
            p_aquifer=p_aq.tolist(),
            model="van_everdingen_hurst",
        )
