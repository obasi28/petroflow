"""
Inflow Performance Relationship (IPR) Models
=============================================
- Vogel (1968): Solution-gas drive, single-point test
- Fetkovich (1973): Empirical, multi-point test (C, n)
- Jones, Blount, Glaze (1976): Non-Darcy (turbulent) flow
- Composite: Linear above Pb, Vogel below Pb
- Standing (1970): Vogel with flow efficiency correction for skin

References:
  Vogel, J.V. (1968), JPT, Jan 1968
  Fetkovich, M.J. (1973), SPE 4529
  Jones, L.G., Blount, E.M., Glaze, O.H. (1976), SPE 6133
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field

import numpy as np


@dataclass
class IPRCurvePoint:
    """Single point on an IPR curve."""
    q: float    # Flow rate (STB/d)
    pwf: float  # Bottomhole flowing pressure (psia)


@dataclass
class TestPoint:
    """A well test point."""
    q: float    # STB/d
    pwf: float  # psia


@dataclass
class IPRInputs:
    """Input parameters for IPR calculation."""
    model: str                                  # vogel, fetkovich, jones, composite, standing
    pr: float                                   # Average reservoir pressure (psia)
    q_test: float | None = None                 # Test flow rate (STB/d)
    pwf_test: float | None = None               # Test BHP (psia)
    test_points: list[TestPoint] | None = None  # Multi-point tests
    pb: float | None = None                     # Bubble point pressure (psia)
    fe: float | None = None                     # Flow efficiency (0-2)
    skin: float | None = None                   # Skin factor
    n_points: int = 50


@dataclass
class IPRResult:
    """Complete IPR calculation result."""
    model: str
    curve: list[IPRCurvePoint]
    q_max: float            # AOF (STB/d)
    j: float | None         # Productivity Index (STB/d/psi)
    pr: float
    C: float | None = None  # Fetkovich coefficient
    n: float | None = None  # Fetkovich exponent
    a: float | None = None  # Jones laminar coefficient
    b: float | None = None  # Jones turbulent coefficient
    pb: float | None = None
    fe: float | None = None
    summary: dict = field(default_factory=dict)


# ---------------------------------------------------------------------------
# Vogel (1968) — Solution-gas drive
# ---------------------------------------------------------------------------

def vogel_ipr(
    pr: float,
    q_test: float,
    pwf_test: float,
    n_points: int = 50,
) -> IPRResult:
    """Vogel's IPR for solution-gas drive reservoirs.

    q/q_max = 1 - 0.2*(Pwf/PR) - 0.8*(Pwf/PR)^2
    """
    if pr <= 0:
        raise ValueError("Reservoir pressure must be positive")
    if q_test <= 0 or pwf_test < 0:
        raise ValueError("Test rate must be > 0, test BHP must be >= 0")
    if pwf_test >= pr:
        raise ValueError("Test BHP must be less than reservoir pressure")

    ratio = pwf_test / pr
    vogel_factor = 1.0 - 0.2 * ratio - 0.8 * ratio**2
    if vogel_factor <= 0:
        raise ValueError("Invalid test point — Vogel factor is non-positive")

    q_max = q_test / vogel_factor
    j = q_max * 1.8 / pr  # Productivity index at Pwf = PR

    pwf_arr = np.linspace(0, pr, n_points)
    curve = []
    for pwf in pwf_arr:
        r = pwf / pr
        q = q_max * (1.0 - 0.2 * r - 0.8 * r**2)
        curve.append(IPRCurvePoint(q=max(q, 0.0), pwf=float(pwf)))

    return IPRResult(
        model="vogel",
        curve=curve,
        q_max=q_max,
        j=j,
        pr=pr,
        summary={
            "method": "Vogel (1968)",
            "q_max_stbd": round(q_max, 1),
            "j_stbd_psi": round(j, 3),
            "test_q": q_test,
            "test_pwf": pwf_test,
        },
    )


# ---------------------------------------------------------------------------
# Fetkovich (1973) — Empirical multi-point
# ---------------------------------------------------------------------------

def fetkovich_ipr(
    pr: float,
    test_points: list[TestPoint],
    n_points: int = 50,
) -> IPRResult:
    """Fetkovich IPR: q = C * (PR^2 - Pwf^2)^n.

    Requires at least 2 stabilized test points. Solves via log-log regression.
    """
    if pr <= 0:
        raise ValueError("Reservoir pressure must be positive")
    if len(test_points) < 2:
        raise ValueError("Fetkovich requires at least 2 test points")

    pr2 = pr**2
    log_x = []
    log_y = []
    for tp in test_points:
        dp2 = pr2 - tp.pwf**2
        if dp2 <= 0 or tp.q <= 0:
            continue
        log_x.append(math.log(dp2))
        log_y.append(math.log(tp.q))

    if len(log_x) < 2:
        raise ValueError("Not enough valid test points for Fetkovich regression")

    # Linear regression in log-space: log(q) = log(C) + n * log(PR^2 - Pwf^2)
    lx = np.array(log_x)
    ly = np.array(log_y)
    n_exp = float(np.polyfit(lx, ly, 1)[0])
    n_exp = max(0.5, min(n_exp, 1.0))  # Physical bounds

    # Recompute C with constrained n
    log_C = float(np.mean(ly - n_exp * lx))
    C = math.exp(log_C)

    q_max = C * pr2**n_exp
    j = 2.0 * n_exp * C * pr2**(n_exp - 1) * pr if n_exp < 1 else None

    pwf_arr = np.linspace(0, pr, n_points)
    curve = []
    for pwf in pwf_arr:
        dp2 = pr2 - pwf**2
        q = C * max(dp2, 0.0) ** n_exp if dp2 > 0 else 0.0
        curve.append(IPRCurvePoint(q=max(q, 0.0), pwf=float(pwf)))

    return IPRResult(
        model="fetkovich",
        curve=curve,
        q_max=q_max,
        j=j,
        pr=pr,
        C=C,
        n=n_exp,
        summary={
            "method": "Fetkovich (1973)",
            "C": round(C, 6),
            "n": round(n_exp, 3),
            "q_max_stbd": round(q_max, 1),
            "num_test_points": len(test_points),
        },
    )


# ---------------------------------------------------------------------------
# Jones, Blount & Glaze (1976) — Non-Darcy / Turbulent
# ---------------------------------------------------------------------------

def jones_ipr(
    pr: float,
    test_points: list[TestPoint],
    n_points: int = 50,
) -> IPRResult:
    """Jones IPR: (PR - Pwf) = a*q + b*q^2.

    Requires at least 2 test points. Solves via least-squares.
    """
    if pr <= 0:
        raise ValueError("Reservoir pressure must be positive")
    if len(test_points) < 2:
        raise ValueError("Jones requires at least 2 test points")

    # Regression: (PR - Pwf)/q = a + b*q
    x_data = []  # q
    y_data = []  # (PR - Pwf) / q
    for tp in test_points:
        if tp.q <= 0:
            continue
        dp = pr - tp.pwf
        if dp <= 0:
            continue
        x_data.append(tp.q)
        y_data.append(dp / tp.q)

    if len(x_data) < 2:
        raise ValueError("Not enough valid test points for Jones regression")

    # y = a + b*x → polyfit degree 1
    coeffs = np.polyfit(x_data, y_data, 1)
    b_turb = float(coeffs[0])  # slope = turbulence coefficient
    a_lam = float(coeffs[1])   # intercept = laminar coefficient

    # Ensure physical: a > 0, b >= 0
    a_lam = max(a_lam, 1e-6)
    b_turb = max(b_turb, 0.0)

    # AOF: solve a*q + b*q^2 = PR → b*q^2 + a*q - PR = 0
    disc = a_lam**2 + 4.0 * b_turb * pr
    q_max = (-a_lam + math.sqrt(disc)) / (2.0 * b_turb) if b_turb > 0 else pr / a_lam
    j = 1.0 / a_lam  # Productivity index (Darcy component)

    pwf_arr = np.linspace(0, pr, n_points)
    curve = []
    for pwf in pwf_arr:
        dp = pr - pwf
        if dp <= 0:
            curve.append(IPRCurvePoint(q=0.0, pwf=float(pwf)))
            continue
        disc_p = a_lam**2 + 4.0 * b_turb * dp
        q = (-a_lam + math.sqrt(disc_p)) / (2.0 * b_turb) if b_turb > 0 else dp / a_lam
        curve.append(IPRCurvePoint(q=max(q, 0.0), pwf=float(pwf)))

    return IPRResult(
        model="jones",
        curve=curve,
        q_max=q_max,
        j=j,
        pr=pr,
        a=a_lam,
        b=b_turb,
        summary={
            "method": "Jones, Blount & Glaze (1976)",
            "a_laminar": round(a_lam, 6),
            "b_turbulence": round(b_turb, 10),
            "q_max_stbd": round(q_max, 1),
            "j_stbd_psi": round(j, 3),
        },
    )


# ---------------------------------------------------------------------------
# Composite IPR — Linear above Pb, Vogel below Pb
# ---------------------------------------------------------------------------

def composite_ipr(
    pr: float,
    pb: float,
    q_test: float,
    pwf_test: float,
    n_points: int = 50,
) -> IPRResult:
    """Composite IPR for undersaturated reservoirs.

    Above Pb: q = J * (PR - Pwf)  (linear)
    Below Pb: q = qb + (J*Pb/1.8) * [1 - 0.2*(Pwf/Pb) - 0.8*(Pwf/Pb)^2]
    """
    if pr <= 0 or pb <= 0:
        raise ValueError("Pressures must be positive")
    if pb > pr:
        raise ValueError("Bubble point must be <= reservoir pressure")
    if q_test <= 0 or pwf_test < 0:
        raise ValueError("Test rate must be > 0, test BHP must be >= 0")

    # Determine J from test point
    if pwf_test >= pb:
        # Test is above bubble point — simple linear J
        j = q_test / (pr - pwf_test) if pr > pwf_test else 1.0
    else:
        # Test is below bubble point — solve for J iteratively
        # q_test = J*(PR - Pb) + (J*Pb/1.8)*(1 - 0.2*(Pwf/Pb) - 0.8*(Pwf/Pb)^2)
        r = pwf_test / pb
        vogel_part = 1.0 - 0.2 * r - 0.8 * r**2
        j = q_test / ((pr - pb) + (pb / 1.8) * vogel_part)

    qb = j * (pr - pb)  # Rate at bubble point
    q_max_vogel = j * pb / 1.8  # Additional capacity below Pb
    q_max = qb + q_max_vogel  # Total AOF

    pwf_arr = np.linspace(0, pr, n_points)
    curve = []
    for pwf in pwf_arr:
        if pwf >= pb:
            q = j * (pr - pwf)
        else:
            r = pwf / pb
            q = qb + q_max_vogel * (1.0 - 0.2 * r - 0.8 * r**2)
        curve.append(IPRCurvePoint(q=max(q, 0.0), pwf=float(pwf)))

    return IPRResult(
        model="composite",
        curve=curve,
        q_max=q_max,
        j=j,
        pr=pr,
        pb=pb,
        summary={
            "method": "Composite (Linear + Vogel)",
            "j_stbd_psi": round(j, 3),
            "q_max_stbd": round(q_max, 1),
            "qb_stbd": round(qb, 1),
            "pb_psia": pb,
        },
    )


# ---------------------------------------------------------------------------
# Standing Correction — Vogel with Flow Efficiency
# ---------------------------------------------------------------------------

def standing_correction(
    pr: float,
    q_test: float,
    pwf_test: float,
    fe: float,
    n_points: int = 50,
) -> IPRResult:
    """Standing's modification of Vogel IPR for skin / flow efficiency.

    FE = J_actual / J_ideal.  FE < 1 = damaged, FE > 1 = stimulated.
    Effective pressure: Pwf' = PR - (PR - Pwf) * FE
    Then apply Vogel with Pwf'.
    """
    if pr <= 0:
        raise ValueError("Reservoir pressure must be positive")
    if q_test <= 0 or pwf_test < 0:
        raise ValueError("Invalid test data")
    if fe <= 0:
        raise ValueError("Flow efficiency must be positive")

    # Compute effective test pressure
    pwf_eff = pr - (pr - pwf_test) * fe
    pwf_eff = max(pwf_eff, 0.0)

    # Vogel with effective pressure to get q_max_ideal
    ratio = pwf_eff / pr
    vogel_factor = 1.0 - 0.2 * ratio - 0.8 * ratio**2
    if vogel_factor <= 0:
        raise ValueError("Invalid — Vogel factor non-positive with FE correction")

    q_max_ideal = q_test / vogel_factor

    # Build actual IPR curve (using actual Pwf, not effective)
    pwf_arr = np.linspace(0, pr, n_points)
    curve = []
    for pwf in pwf_arr:
        pwf_e = pr - (pr - pwf) * fe
        pwf_e = max(pwf_e, 0.0)
        pwf_e = min(pwf_e, pr)
        r = pwf_e / pr
        q = q_max_ideal * (1.0 - 0.2 * r - 0.8 * r**2)
        curve.append(IPRCurvePoint(q=max(q, 0.0), pwf=float(pwf)))

    # Actual q_max (Pwf = 0 → Pwf' = PR - PR*FE = PR*(1-FE))
    r0 = max(1.0 - fe, 0.0)
    q_max_actual = q_max_ideal * (1.0 - 0.2 * r0 - 0.8 * r0**2)
    j = q_max_ideal * 1.8 / pr

    return IPRResult(
        model="standing",
        curve=curve,
        q_max=q_max_actual,
        j=j,
        pr=pr,
        fe=fe,
        summary={
            "method": "Standing FE Correction",
            "fe": fe,
            "q_max_ideal_stbd": round(q_max_ideal, 1),
            "q_max_actual_stbd": round(q_max_actual, 1),
            "j_stbd_psi": round(j, 3),
        },
    )


# ---------------------------------------------------------------------------
# Dispatcher
# ---------------------------------------------------------------------------

def compute_ipr_curve(inputs: IPRInputs) -> IPRResult:
    """Dispatch to the appropriate IPR model."""
    m = inputs.model.lower()

    if m == "vogel":
        if inputs.q_test is None or inputs.pwf_test is None:
            raise ValueError("Vogel requires q_test and pwf_test")
        return vogel_ipr(inputs.pr, inputs.q_test, inputs.pwf_test, inputs.n_points)

    elif m == "fetkovich":
        if not inputs.test_points or len(inputs.test_points) < 2:
            raise ValueError("Fetkovich requires at least 2 test points")
        return fetkovich_ipr(inputs.pr, inputs.test_points, inputs.n_points)

    elif m == "jones":
        if not inputs.test_points or len(inputs.test_points) < 2:
            raise ValueError("Jones requires at least 2 test points")
        return jones_ipr(inputs.pr, inputs.test_points, inputs.n_points)

    elif m == "composite":
        if inputs.pb is None or inputs.q_test is None or inputs.pwf_test is None:
            raise ValueError("Composite requires pb, q_test, and pwf_test")
        return composite_ipr(inputs.pr, inputs.pb, inputs.q_test, inputs.pwf_test, inputs.n_points)

    elif m == "standing":
        if inputs.q_test is None or inputs.pwf_test is None:
            raise ValueError("Standing requires q_test and pwf_test")
        fe = inputs.fe if inputs.fe is not None else 1.0
        return standing_correction(inputs.pr, inputs.q_test, inputs.pwf_test, fe, inputs.n_points)

    else:
        raise ValueError(f"Unknown IPR model: {m}")
