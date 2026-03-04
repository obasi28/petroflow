"""
Volumetric Cross-Check Module
================================
Compare volumetric estimates against material balance and DCA EUR
to validate consistency and identify data quality issues.

Traffic light system:
  - GREEN:  Estimates within 20% — high confidence
  - YELLOW: 20-40% difference — review assumptions
  - RED:    >40% difference — investigate data or model

References:
  - SPE Guidelines for Application of the Petroleum Resources
    Management System, 2011
  - Craft, Hawkins & Terry, Chapter 10 (Reserve Estimation)
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal


TrafficLight = Literal["green", "yellow", "red"]


@dataclass
class CrossCheckResult:
    """Result of comparing two independent estimates."""
    method_a: str
    method_b: str
    value_a: float
    value_b: float
    difference_pct: float      # |(A-B)/avg| × 100
    status: TrafficLight
    message: str
    implied_rf: float | None = None  # Recovery factor if comparing HIP vs EUR

    def to_dict(self) -> dict:
        return {
            "method_a": self.method_a,
            "method_b": self.method_b,
            "value_a": self.value_a,
            "value_b": self.value_b,
            "difference_pct": round(self.difference_pct, 1),
            "status": self.status,
            "message": self.message,
            "implied_rf": round(self.implied_rf, 4) if self.implied_rf is not None else None,
        }


def _traffic_light(diff_pct: float) -> TrafficLight:
    """Assign traffic light based on percentage difference."""
    if diff_pct <= 20:
        return "green"
    elif diff_pct <= 40:
        return "yellow"
    else:
        return "red"


def _pct_difference(a: float, b: float) -> float:
    """Symmetric percentage difference: |A-B| / avg(A,B) × 100."""
    avg = (abs(a) + abs(b)) / 2
    if avg == 0:
        return 0.0
    return abs(a - b) / avg * 100


def compare_volumetric_vs_mb(
    vol_hip: float,
    mb_hip: float,
    vol_label: str = "Volumetric",
    mb_label: str = "Material Balance",
) -> CrossCheckResult:
    """
    Compare volumetric OOIP/OGIP against material balance estimate.

    Both methods estimate hydrocarbons in place (HIP), so they should
    agree within ~20% for a well-characterized reservoir.

    Large discrepancies may indicate:
      - Volumetric: incorrect area, net pay, or porosity
      - MB: insufficient pressure history or unknown aquifer support
      - Compartmentalization or heterogeneity not captured

    Args:
        vol_hip: Volumetric OOIP or OGIP
        mb_hip: Material balance OOIP or OGIP
        vol_label: Display label for volumetric method
        mb_label: Display label for material balance method

    Returns:
        CrossCheckResult with traffic light status
    """
    diff = _pct_difference(vol_hip, mb_hip)
    status = _traffic_light(diff)

    if status == "green":
        message = (
            f"Good agreement ({diff:.0f}% difference). "
            "Both methods support the same HIP estimate."
        )
    elif status == "yellow":
        message = (
            f"Moderate discrepancy ({diff:.0f}% difference). "
            "Review reservoir boundaries, aquifer support, and pressure data quality."
        )
    else:
        higher = vol_label if vol_hip > mb_hip else mb_label
        lower = mb_label if vol_hip > mb_hip else vol_label
        message = (
            f"Significant discrepancy ({diff:.0f}% difference). "
            f"{higher} estimate is substantially higher than {lower}. "
            "Investigate: compartmentalization, aquifer influx, "
            "net pay interpretation, or pressure history gaps."
        )

    return CrossCheckResult(
        method_a=vol_label,
        method_b=mb_label,
        value_a=vol_hip,
        value_b=mb_hip,
        difference_pct=diff,
        status=status,
        message=message,
    )


def compare_volumetric_vs_dca(
    vol_hip: float,
    dca_eur: float,
    cumulative_production: float = 0.0,
    vol_label: str = "Volumetric",
    dca_label: str = "DCA EUR",
) -> CrossCheckResult:
    """
    Compare volumetric HIP against DCA-estimated EUR.

    EUR = cumulative production + remaining reserves from DCA forecast.
    The implied recovery factor (RF = EUR / HIP) should be physically
    reasonable for the drive mechanism:
      - Solution gas: 5-30%
      - Gas cap: 20-40%
      - Water drive: 35-75%
      - Gas expansion: 50-80%

    If RF > 80% or < 2%, something is likely wrong.

    Args:
        vol_hip: Volumetric OOIP or OGIP
        dca_eur: Estimated ultimate recovery from DCA
        cumulative_production: Current cumulative production
        vol_label: Display label for volumetric method
        dca_label: Display label for DCA method

    Returns:
        CrossCheckResult with implied recovery factor
    """
    if vol_hip <= 0:
        return CrossCheckResult(
            method_a=vol_label,
            method_b=dca_label,
            value_a=vol_hip,
            value_b=dca_eur,
            difference_pct=0.0,
            status="red",
            message="Volumetric HIP must be positive.",
        )

    implied_rf = dca_eur / vol_hip

    if implied_rf < 0.02:
        status: TrafficLight = "red"
        message = (
            f"Implied recovery factor ({implied_rf:.1%}) is unrealistically low. "
            "Volumetric estimate may be too high (check area or net pay) "
            "or DCA EUR is underestimated (insufficient production history)."
        )
    elif implied_rf > 0.80:
        status = "red"
        message = (
            f"Implied recovery factor ({implied_rf:.1%}) exceeds physical limits. "
            "Volumetric estimate may be too low (check porosity/Sw) "
            "or DCA EUR is overestimated (extrapolation beyond BDF)."
        )
    elif 0.02 <= implied_rf < 0.10:
        status = "yellow"
        message = (
            f"Implied recovery factor ({implied_rf:.1%}) is low. "
            "Typical for tight/unconventional or heavy oil. "
            "Verify drive mechanism assumptions."
        )
    elif 0.60 < implied_rf <= 0.80:
        status = "yellow"
        message = (
            f"Implied recovery factor ({implied_rf:.1%}) is high. "
            "Typical only for strong water drive or gas expansion. "
            "Verify volumetric inputs are not underestimating HIP."
        )
    else:
        status = "green"
        message = (
            f"Implied recovery factor ({implied_rf:.1%}) is within "
            "expected range. Volumetric and DCA estimates are consistent."
        )

    return CrossCheckResult(
        method_a=vol_label,
        method_b=dca_label,
        value_a=vol_hip,
        value_b=dca_eur,
        difference_pct=_pct_difference(vol_hip, dca_eur),
        status=status,
        message=message,
        implied_rf=implied_rf,
    )
