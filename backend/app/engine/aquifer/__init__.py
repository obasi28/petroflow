"""
Aquifer Models Package
=========================
Water influx models for material balance calculations.

Available models:
  - PotAquifer: Zero-dimensional tank model (simplest)
  - Fetkovich: Pseudo-steady-state model
  - CarterTracy: Unsteady-state (O(N), infinite aquifer)
  - VanEverdingenHurst: Superposition (O(N²), finite or infinite aquifer)
"""

from .pot_aquifer import PotAquifer, PotAquiferParams, AquiferResult
from .fetkovich import Fetkovich, FetkovichParams
from .carter_tracy import CarterTracy, CarterTracyParams
from .van_everdingen_hurst import VanEverdingenHurst, VEHParams
from .dimensionless import (
    WeD_infinite,
    WeD_finite,
    pD_infinite,
    pD_derivative,
    compute_tD,
)

__all__ = [
    "AquiferResult",
    "PotAquifer",
    "PotAquiferParams",
    "Fetkovich",
    "FetkovichParams",
    "CarterTracy",
    "CarterTracyParams",
    "VanEverdingenHurst",
    "VEHParams",
    "WeD_infinite",
    "WeD_finite",
    "pD_infinite",
    "pD_derivative",
    "compute_tD",
]
