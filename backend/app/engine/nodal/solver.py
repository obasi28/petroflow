"""
Nodal Analysis Solver
======================
Finds the operating point (IPR-VLP intersection) and runs sensitivity
analysis by varying parameters one at a time.

Uses scipy.optimize.brentq for robust root-finding on the
difference function F(q) = Pwf_IPR(q) - Pwf_VLP(q).
"""

from __future__ import annotations

import copy
from dataclasses import dataclass, field
from typing import Any

import numpy as np
from scipy.interpolate import interp1d
from scipy.optimize import brentq

from .ipr import IPRInputs, IPRResult, IPRCurvePoint, compute_ipr_curve
from .vlp import VLPInputs, VLPResult, VLPCurvePoint, compute_vlp_curve


@dataclass
class OperatingPoint:
    """The IPR-VLP intersection point."""
    q: float = 0.0
    pwf: float = 0.0
    found: bool = False


@dataclass
class SensitivityParam:
    """Specification for one sensitivity sweep."""
    parameter: str   # "pr", "skin", "tubing_id", "pwh", "water_cut", "gor"
    values: list[float] = field(default_factory=list)


@dataclass
class SensitivityCase:
    """One case in a sensitivity sweep."""
    label: str
    value: float
    ipr_curve: list   # IPRCurvePoint or dict
    vlp_curve: list
    operating_point: OperatingPoint


@dataclass
class SensitivityFamily:
    """A family of sensitivity cases for one parameter."""
    parameter: str
    cases: list[SensitivityCase]


@dataclass
class NodalInputs:
    """Combined inputs for full nodal analysis."""
    ipr: IPRInputs
    vlp: VLPInputs
    sensitivity_params: list[SensitivityParam] | None = None


@dataclass
class NodalResult:
    """Complete nodal analysis result."""
    ipr: IPRResult
    vlp: VLPResult
    operating_point: OperatingPoint
    aof: float
    j: float | None
    sensitivities: list[SensitivityFamily] = field(default_factory=list)
    summary: dict = field(default_factory=dict)


# Parameter labels for sensitivity display
PARAM_LABELS = {
    "pr": "Reservoir Pressure (psia)",
    "skin": "Skin Factor",
    "tubing_id": "Tubing ID (in)",
    "pwh": "Wellhead Pressure (psia)",
    "water_cut": "Water Cut",
    "gor": "GOR (scf/STB)",
}


def _curve_to_interp(curve: list, q_key: str = "q", pwf_key: str = "pwf"):
    """Build interpolation function from curve points."""
    qs = [getattr(pt, q_key) if hasattr(pt, q_key) else pt[q_key] for pt in curve]
    pwfs = [getattr(pt, pwf_key) if hasattr(pt, pwf_key) else pt[pwf_key] for pt in curve]
    # IPR: q decreasing as pwf increases → sort by q
    sorted_pairs = sorted(zip(qs, pwfs), key=lambda x: x[0])
    qs_sorted = [p[0] for p in sorted_pairs]
    pwfs_sorted = [p[1] for p in sorted_pairs]
    return interp1d(qs_sorted, pwfs_sorted, kind="linear", fill_value="extrapolate")


def _curve_to_dicts(curve: list) -> list[dict]:
    """Convert curve points to list of dicts for JSON serialization."""
    return [{"q": round(pt.q, 2), "pwf": round(pt.pwf, 2)} for pt in curve]


def find_operating_point(ipr_result: IPRResult, vlp_result: VLPResult) -> OperatingPoint:
    """Find the IPR-VLP intersection using Brent's method.

    Defines F(q) = Pwf_IPR(q) - Pwf_VLP(q) and solves for F(q) = 0.
    IPR: Pwf decreases with q (higher rate → lower BHP).
    VLP: Pwf increases with q (higher rate → more friction → higher required BHP).
    """
    ipr_interp = _curve_to_interp(ipr_result.curve)
    vlp_interp = _curve_to_interp(vlp_result.curve)

    # Search range: from small q to q_max
    q_min_search = max(1.0, vlp_result.curve[0].q)
    q_max_search = min(ipr_result.q_max * 0.99, vlp_result.curve[-1].q)

    if q_max_search <= q_min_search:
        return OperatingPoint(found=False)

    def f(q):
        return float(ipr_interp(q)) - float(vlp_interp(q))

    try:
        fa = f(q_min_search)
        fb = f(q_max_search)

        if fa * fb > 0:
            # No sign change — check if curves ever cross
            # Try a finer sweep
            qs = np.linspace(q_min_search, q_max_search, 200)
            diffs = [f(q) for q in qs]
            for i in range(len(diffs) - 1):
                if diffs[i] * diffs[i + 1] <= 0:
                    q_op = float(brentq(f, qs[i], qs[i + 1], xtol=0.1))
                    pwf_op = float(ipr_interp(q_op))
                    return OperatingPoint(q=round(q_op, 1), pwf=round(pwf_op, 1), found=True)
            return OperatingPoint(found=False)

        q_op = float(brentq(f, q_min_search, q_max_search, xtol=0.1))
        pwf_op = float(ipr_interp(q_op))
        return OperatingPoint(q=round(q_op, 1), pwf=round(pwf_op, 1), found=True)

    except (ValueError, RuntimeError):
        return OperatingPoint(found=False)


def _apply_param(ipr_inputs: IPRInputs, vlp_inputs: VLPInputs, param: str, value: float):
    """Apply a sensitivity parameter to the appropriate input object."""
    ipr = copy.deepcopy(ipr_inputs)
    vlp = copy.deepcopy(vlp_inputs)

    if param == "pr":
        ipr.pr = value
    elif param == "skin":
        ipr.fe = 1.0 / (1.0 + value) if value > -1 else 2.0
        ipr.model = "standing"
    elif param == "tubing_id":
        vlp.tubing_id = value
    elif param == "pwh":
        vlp.pwh = value
    elif param == "water_cut":
        vlp.water_cut = value
    elif param == "gor":
        vlp.gor = value
    else:
        raise ValueError(f"Unknown sensitivity parameter: {param}")

    return ipr, vlp


def run_sensitivity(
    base_ipr: IPRInputs,
    base_vlp: VLPInputs,
    sensitivity_params: list[SensitivityParam],
) -> list[SensitivityFamily]:
    """Run sensitivity analysis by varying parameters one at a time."""
    families: list[SensitivityFamily] = []

    for sp in sensitivity_params:
        param = sp.parameter
        values = sp.values
        label = PARAM_LABELS.get(param, param)

        cases: list[SensitivityCase] = []
        for val in values:
            ipr_mod, vlp_mod = _apply_param(base_ipr, base_vlp, param, val)

            try:
                ipr_result = compute_ipr_curve(ipr_mod)
                vlp_result = compute_vlp_curve(vlp_mod)
                op = find_operating_point(ipr_result, vlp_result)
            except (ValueError, ZeroDivisionError):
                ipr_result = compute_ipr_curve(base_ipr)
                vlp_result = compute_vlp_curve(base_vlp)
                op = OperatingPoint(found=False)

            cases.append(SensitivityCase(
                label=f"{label} = {val}",
                value=val,
                ipr_curve=ipr_result.curve,
                vlp_curve=vlp_result.curve,
                operating_point=op,
            ))

        families.append(SensitivityFamily(
            parameter=param,
            cases=cases,
        ))

    return families


def run_nodal_analysis(inputs: NodalInputs) -> NodalResult:
    """Full nodal analysis: IPR + VLP + operating point + optional sensitivity."""
    ipr_result = compute_ipr_curve(inputs.ipr)
    vlp_result = compute_vlp_curve(inputs.vlp)
    operating_point = find_operating_point(ipr_result, vlp_result)

    sensitivities: list[SensitivityFamily] = []
    if inputs.sensitivity_params:
        sensitivities = run_sensitivity(inputs.ipr, inputs.vlp, inputs.sensitivity_params)

    summary = {
        "ipr_model": ipr_result.model,
        "vlp_method": vlp_result.method,
        "aof_stbd": round(ipr_result.q_max, 1),
        "j_stbd_psi": round(ipr_result.j, 3) if ipr_result.j else None,
        "operating_q_stbd": round(operating_point.q, 1) if operating_point.found else None,
        "operating_pwf_psia": round(operating_point.pwf, 1) if operating_point.found else None,
        "intersection_found": operating_point.found,
    }

    return NodalResult(
        ipr=ipr_result,
        vlp=vlp_result,
        operating_point=operating_point,
        aof=ipr_result.q_max,
        j=ipr_result.j,
        sensitivities=sensitivities,
        summary=summary,
    )
