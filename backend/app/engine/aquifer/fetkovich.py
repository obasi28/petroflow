"""
Fetkovich Aquifer Model
=========================
Pseudo-steady-state aquifer model using an aquifer productivity index.

The Fetkovich model treats the aquifer as a finite tank that depletes
under pseudo-steady-state conditions:

    dWe/dt = J × (p̄_aq - p)

where J is the aquifer productivity index and p̄_aq is the average
aquifer pressure.

Advantages:
  - Simple, O(N) computation
  - Physical parameters (J, Wei)
  - Good for finite aquifers at late time

Limitations:
  - Ignores transient flow period
  - Underestimates influx at early time

References:
  - Fetkovich, M.J., "A Simplified Approach to Water Influx Calculations —
    Finite Aquifer Systems", JPT, July 1971.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np

from .pot_aquifer import AquiferResult


@dataclass
class FetkovichParams:
    """Parameters for the Fetkovich aquifer model."""
    k: float            # Aquifer permeability (md)
    phi: float          # Aquifer porosity (fraction)
    mu_w: float         # Water viscosity (cp)
    ct: float           # Total compressibility (1/psi)
    re: float           # Reservoir outer radius (ft)
    ra: float           # Aquifer outer radius (ft)
    h: float            # Net aquifer thickness (ft)
    theta: float = 360.0  # Encroachment angle (degrees)
    pi: float = 4000.0  # Initial aquifer pressure (psia)


class Fetkovich:
    """Fetkovich pseudo-steady-state aquifer model.

    Usage::

        aq = Fetkovich(k=100, phi=0.2, mu_w=0.5, ct=6e-6,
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

        # Encroachment angle fraction
        self.f = theta / 360.0

        # Productivity index: J = 0.00708 × k × h × f / (μw × ln(ra/re))
        self.J = 0.00708 * k * h * self.f / (mu_w * math.log(ra / re))

        # Maximum encroachable water:
        # Wei = π × (ra² - re²) × h × φ × ct × f × pi / 5.615
        vol_ft3 = math.pi * (ra ** 2 - re ** 2) * h * phi * self.f
        self.Wei = ct * vol_ft3 * pi / 5.615

    @classmethod
    def from_params(cls, params: FetkovichParams) -> "Fetkovich":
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
        """Calculate cumulative water influx using Fetkovich method.

        At each step n:
            p̄_aq,n = pi × (1 - We_n / Wei)
            ΔWe = Wei/pi × (p̄_aq,n-1 - p_n) × [1 - exp(-J×pi×Δt / Wei)]
            We_n = We_{n-1} + ΔWe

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

        for i in range(1, n):
            dt = times_days[i] - times_days[i - 1]
            if dt <= 0:
                We[i] = We[i - 1]
                p_aq[i] = p_aq[i - 1]
                continue

            # Current aquifer pressure
            p_aq_prev = self.pi * (1.0 - We[i - 1] / self.Wei) if self.Wei > 0 else self.pi

            # Pressure difference
            dp = p_aq_prev - pressures_psi[i]
            if dp <= 0:
                We[i] = We[i - 1]
                p_aq[i] = p_aq_prev
                continue

            # Fetkovich equation
            exponent = -self.J * self.pi * dt / self.Wei if self.Wei > 0 else -100.0
            dWe = (self.Wei / self.pi) * dp * (1.0 - math.exp(exponent))

            We[i] = We[i - 1] + dWe
            p_aq[i] = self.pi * (1.0 - We[i] / self.Wei) if self.Wei > 0 else self.pi
            qw[i] = dWe / dt if dt > 0 else 0.0

        return AquiferResult(
            We=We.tolist(),
            qw_rate=qw.tolist(),
            p_aquifer=p_aq.tolist(),
            model="fetkovich",
        )
