"""
Pot (Tank) Aquifer Model
==========================
The simplest aquifer model — a zero-dimensional material balance on the aquifer.

    We = ct × Wi × (pi - p̄)

where Wi is the initial aquifer water volume (bbl).

Use when the aquifer is small relative to the reservoir or for
quick screening calculations.

References:
  - Dake, "Fundamentals of Reservoir Engineering", Ch. 9
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field

import numpy as np


@dataclass
class AquiferResult:
    """Common result container for all aquifer models."""
    We: list[float]              # Cumulative water influx at each step (bbl)
    qw_rate: list[float]         # Water influx rate at each step (bbl/day)
    p_aquifer: list[float]       # Average aquifer pressure at each step (psia)
    model: str = ""              # Model name


@dataclass
class PotAquiferParams:
    """Parameters for the Pot (tank) aquifer model."""
    ct: float           # Total aquifer compressibility (1/psi)
    Wi: float           # Initial encroachable water volume (bbl)
    pi: float           # Initial aquifer pressure (psia)


class PotAquifer:
    """Zero-dimensional (pot/tank) aquifer model.

    Usage::

        aquifer = PotAquifer(ct=6e-6, Wi=500e6, pi=4000)
        result = aquifer.calculate(
            times_days=[0, 365, 730, ...],
            pressures_psi=[4000, 3900, 3800, ...],
        )
    """

    def __init__(self, ct: float, Wi: float, pi: float) -> None:
        self.ct = ct
        self.Wi = Wi
        self.pi = pi

    @classmethod
    def from_params(cls, params: PotAquiferParams) -> "PotAquifer":
        return cls(ct=params.ct, Wi=params.Wi, pi=params.pi)

    @classmethod
    def from_geometry(
        cls,
        ct: float,
        phi: float,
        ra_ft: float,
        re_ft: float,
        h_ft: float,
        theta_deg: float = 360.0,
        pi: float = 4000.0,
    ) -> "PotAquifer":
        """Construct from aquifer geometry.

        Wi = π × (ra² - re²) × h × φ × (θ/360) / 5.615
        """
        f = theta_deg / 360.0
        vol_ft3 = math.pi * (ra_ft ** 2 - re_ft ** 2) * h_ft * phi * f
        Wi = vol_ft3 / 5.615  # convert to bbl
        return cls(ct=ct, Wi=Wi, pi=pi)

    def calculate(
        self,
        times_days: list[float],
        pressures_psi: list[float],
    ) -> AquiferResult:
        """Calculate cumulative water influx at each time step.

        Args:
            times_days: Time at each step (days from start)
            pressures_psi: Average reservoir-aquifer boundary pressure at each step

        Returns:
            AquiferResult with We, qw_rate, and p_aquifer
        """
        n = len(pressures_psi)
        We = np.zeros(n)
        qw = np.zeros(n)
        p_aq = np.full(n, self.pi)

        for i in range(n):
            dp = self.pi - pressures_psi[i]
            We[i] = self.ct * self.Wi * dp
            p_aq[i] = self.pi - We[i] / (self.ct * self.Wi) if self.ct * self.Wi > 0 else self.pi

        # Rate = dWe/dt
        for i in range(1, n):
            dt = times_days[i] - times_days[i - 1]
            qw[i] = (We[i] - We[i - 1]) / dt if dt > 0 else 0.0

        return AquiferResult(
            We=We.tolist(),
            qw_rate=qw.tolist(),
            p_aquifer=p_aq.tolist(),
            model="pot",
        )
