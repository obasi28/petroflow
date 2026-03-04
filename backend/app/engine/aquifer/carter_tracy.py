"""
Carter-Tracy Aquifer Model
============================
Unsteady-state aquifer model that approximates the Van Everdingen-Hurst
superposition integral using a direct (non-superposition) formulation.

At each time step n:

    ΔWe_n = [B × Δp_n - We_{n-1} × pD'(tDn)] / [pD(tDn) - tD_{n-1} × pD'(tDn)]

where B = 1.119 × φ × ct × re² × h × θ/360 (aquifer constant in bbl/psi).

Advantages:
  - O(N) computation (no superposition sum)
  - Captures transient flow from early time
  - Converges to VEH solution for smooth pressure changes

Limitations:
  - Assumes infinite aquifer (no finite boundary option)
  - Less accurate than VEH for large, sudden pressure changes

References:
  - Carter, R.D. and Tracy, G.W., "An Improved Method for Calculating
    Water Influx", Trans. AIME, 1960.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np

from .dimensionless import compute_tD, pD_infinite, pD_derivative
from .pot_aquifer import AquiferResult


@dataclass
class CarterTracyParams:
    """Parameters for the Carter-Tracy aquifer model."""
    k: float            # Aquifer permeability (md)
    phi: float          # Aquifer porosity (fraction)
    mu_w: float         # Water viscosity (cp)
    ct: float           # Total compressibility (1/psi)
    re: float           # Reservoir outer radius (ft)
    ra: float           # Aquifer outer radius (ft)
    h: float            # Net aquifer thickness (ft)
    theta: float = 360.0  # Encroachment angle (degrees)
    pi: float = 4000.0  # Initial aquifer pressure (psia)


class CarterTracy:
    """Carter-Tracy unsteady-state aquifer model.

    Usage::

        aq = CarterTracy(k=100, phi=0.2, mu_w=0.5, ct=6e-6,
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

        self.f = theta / 360.0

        # Aquifer constant: B = 1.119 × φ × ct × re² × h × f  (bbl/psi)
        self.B = 1.119 * phi * ct * re ** 2 * h * self.f

    @classmethod
    def from_params(cls, params: CarterTracyParams) -> "CarterTracy":
        return cls(
            k=params.k, phi=params.phi, mu_w=params.mu_w, ct=params.ct,
            re=params.re, ra=params.ra, h=params.h,
            theta=params.theta, pi=params.pi,
        )

    def calculate(
        self,
        times_days: list[float],
        pressures_psi: list[float],
    ) -> AquiferResult:
        """Calculate cumulative water influx using Carter-Tracy method.

        At each step n:
            tD_n  = compute_tD(t_n, k, phi, mu_w, ct, ra)
            Δp_n  = pi - p_n  (total pressure drop from initial)
            ΔWe_n = [B × Δp_n - We_{n-1} × pD'(tD_n)] / [pD(tD_n) - tD_{n-1} × pD'(tD_n)]
            We_n  = We_{n-1} + ΔWe_n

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

        # Physical upper bound: total aquifer water volume (same as Pot model)
        f = self.theta / 360.0
        vol_ft3 = math.pi * (self.ra ** 2 - self.re ** 2) * self.h * self.phi * f
        Wi_bbl = vol_ft3 / 5.615
        We_max = self.ct * Wi_bbl * self.pi  # Max encroachable water

        tD_prev = 0.0

        for i in range(1, n):
            dt = times_days[i] - times_days[i - 1]
            if dt <= 0:
                We[i] = We[i - 1]
                p_aq[i] = p_aq[i - 1]
                continue

            # Dimensionless time at current step (uses re, not ra)
            tD_n = compute_tD(
                times_days[i], self.k, self.phi, self.mu_w, self.ct, self.re,
            )

            if tD_n <= 0:
                We[i] = We[i - 1]
                p_aq[i] = p_aq[i - 1]
                continue

            # Total pressure drop from initial
            dp_n = self.pi - pressures_psi[i]

            # Dimensionless pressure and derivative at current tD
            pD_n = pD_infinite(tD_n)
            pDp_n = pD_derivative(tD_n)

            # Carter-Tracy formula
            denominator = pD_n - tD_prev * pDp_n
            if denominator < 1e-10:
                # Denominator too small — use incremental pot approximation
                dWe = self.B * (pressures_psi[i - 1] - pressures_psi[i])
            else:
                dWe = (self.B * dp_n - We[i - 1] * pDp_n) / denominator

            # Non-negative, non-decreasing, physically bounded
            dWe = max(dWe, 0.0)
            We[i] = min(We[i - 1] + dWe, We_max)

            qw[i] = (We[i] - We[i - 1]) / dt if dt > 0 else 0.0

            # Aquifer pressure from material balance
            p_aq[i] = self.pi * (1.0 - We[i] / We_max) if We_max > 0 else self.pi

            tD_prev = tD_n

        return AquiferResult(
            We=We.tolist(),
            qw_rate=qw.tolist(),
            p_aquifer=p_aq.tolist(),
            model="carter_tracy",
        )
