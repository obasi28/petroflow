"""
Probabilistic Volumetric Estimation (Monte Carlo)
====================================================
Latin Hypercube Sampling with optional Iman-Conover rank correlation.
Uses SPE/PRMS percentile convention: P90 = 10th percentile (conservative),
P10 = 90th percentile (optimistic).

References:
  - Murtha, "Monte Carlo Simulation: Its Status and Future", JPT 1997
  - Iman & Conover, "A distribution-free approach to inducing rank
    correlation among input variables", Commun. Stat. B11(3), 1982
  - SPE PRMS Guidelines, 2018
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Literal

import numpy as np
from scipy import stats
from scipy.stats import qmc

from app.engine.volumetrics.deterministic import (
    BBL_PER_ACRE_FT,
    FT3_PER_ACRE_FT,
    calculate_volumetric,
    VolumetricInputs,
)


DistributionType = Literal["triangular", "normal", "lognormal", "uniform", "beta"]


@dataclass
class ParameterDistribution:
    """Defines the uncertainty distribution for a single input parameter."""
    name: str
    dist_type: DistributionType = "triangular"
    # Triangular / uniform
    min_val: float | None = None
    mode_val: float | None = None
    max_val: float | None = None
    # Normal / lognormal
    mean: float | None = None
    std: float | None = None
    # Beta (shape parameters — useful for porosity, Sw)
    alpha: float | None = None
    beta_param: float | None = None  # 'beta' conflicts with dataclass field naming
    # Bounds for normal/lognormal truncation
    lower_bound: float | None = None
    upper_bound: float | None = None


@dataclass
class MonteCarloConfig:
    """Configuration for Monte Carlo simulation."""
    n_iterations: int = 10_000
    seed: int | None = 42
    fluid_type: str = "oil"
    # Optional fixed values (when not sampling a parameter)
    fvf: float | None = None
    initial_pressure: float | None = None
    temperature: float | None = None
    z_factor: float | None = None


@dataclass
class CorrelationPair:
    """Defines rank correlation between two parameters."""
    param_a: str
    param_b: str
    correlation: float  # Spearman rank correlation, -1 to +1


@dataclass
class MonteCarloResult:
    """Results from probabilistic volumetric estimation."""
    # Percentiles (SPE/PRMS convention)
    p90: float          # 10th percentile — conservative (proved)
    p50: float          # 50th percentile — best estimate (probable)
    p10: float          # 90th percentile — optimistic (possible)
    mean: float
    std: float
    # Full distribution
    all_values: list[float] = field(default_factory=list)
    # Histogram data (for plotting)
    histogram_bins: list[float] = field(default_factory=list)
    histogram_counts: list[int] = field(default_factory=list)
    # CDF data
    cdf_values: list[float] = field(default_factory=list)
    cdf_probabilities: list[float] = field(default_factory=list)
    # Convergence tracking
    convergence_p50: list[float] = field(default_factory=list)
    convergence_iterations: list[int] = field(default_factory=list)
    # Metadata
    n_iterations: int = 0
    fluid_type: str = "oil"
    unit: str = "STB"

    def to_dict(self) -> dict:
        return {
            "p90": self.p90,
            "p50": self.p50,
            "p10": self.p10,
            "mean": self.mean,
            "std": self.std,
            "histogram_bins": self.histogram_bins,
            "histogram_counts": self.histogram_counts,
            "cdf_values": self.cdf_values,
            "cdf_probabilities": self.cdf_probabilities,
            "convergence_p50": self.convergence_p50,
            "convergence_iterations": self.convergence_iterations,
            "n_iterations": self.n_iterations,
            "fluid_type": self.fluid_type,
            "unit": self.unit,
        }


def _build_scipy_dist(
    param: ParameterDistribution,
) -> stats.rv_continuous:
    """Convert a ParameterDistribution to a scipy distribution object."""
    if param.dist_type == "triangular":
        a, b, c = param.min_val, param.mode_val, param.max_val
        if a is None or b is None or c is None:
            raise ValueError(f"{param.name}: triangular requires min, mode, max")
        if a >= c:
            raise ValueError(f"{param.name}: min must be < max")
        # scipy triangular parameterisation: loc=a, scale=c-a, c=(mode-a)/(c-a)
        sc = c - a
        cc = (b - a) / sc
        return stats.triang(cc, loc=a, scale=sc)

    elif param.dist_type == "uniform":
        a, c = param.min_val, param.max_val
        if a is None or c is None:
            raise ValueError(f"{param.name}: uniform requires min, max")
        return stats.uniform(loc=a, scale=c - a)

    elif param.dist_type == "normal":
        mu, sigma = param.mean, param.std
        if mu is None or sigma is None:
            raise ValueError(f"{param.name}: normal requires mean, std")
        lo = param.lower_bound if param.lower_bound is not None else mu - 4 * sigma
        hi = param.upper_bound if param.upper_bound is not None else mu + 4 * sigma
        a_clip = (lo - mu) / sigma
        b_clip = (hi - mu) / sigma
        return stats.truncnorm(a_clip, b_clip, loc=mu, scale=sigma)

    elif param.dist_type == "lognormal":
        mu, sigma = param.mean, param.std
        if mu is None or sigma is None:
            raise ValueError(f"{param.name}: lognormal requires mean, std")
        # Convert arithmetic mean/std to underlying normal params
        variance = sigma ** 2
        mu_ln = math.log(mu ** 2 / math.sqrt(variance + mu ** 2))
        sigma_ln = math.sqrt(math.log(1 + variance / mu ** 2))
        return stats.lognorm(s=sigma_ln, scale=math.exp(mu_ln))

    elif param.dist_type == "beta":
        a, b = param.alpha, param.beta_param
        lo = param.lower_bound if param.lower_bound is not None else 0.0
        hi = param.upper_bound if param.upper_bound is not None else 1.0
        if a is None or b is None:
            raise ValueError(f"{param.name}: beta requires alpha, beta_param")
        return stats.beta(a, b, loc=lo, scale=hi - lo)

    else:
        raise ValueError(f"Unknown distribution type: {param.dist_type}")


def _iman_conover(
    samples: np.ndarray,
    target_corr: np.ndarray,
    rng: np.random.Generator,
) -> np.ndarray:
    """
    Apply Iman-Conover method to induce rank correlation on LHS samples.

    Args:
        samples: (n_iterations, n_params) array of LHS samples
        target_corr: (n_params, n_params) desired rank correlation matrix
        rng: numpy random generator

    Returns:
        Re-ordered samples with target rank correlation structure
    """
    n, p = samples.shape

    # Step 1: Generate independent standard normal scores and
    # compute their correlation
    scores = rng.standard_normal((n, p))

    # Step 2: Cholesky of target correlation
    try:
        L_target = np.linalg.cholesky(target_corr)
    except np.linalg.LinAlgError:
        # If target_corr is not positive definite, find nearest PD matrix
        eigvals, eigvecs = np.linalg.eigh(target_corr)
        eigvals = np.maximum(eigvals, 1e-10)
        target_corr = eigvecs @ np.diag(eigvals) @ eigvecs.T
        np.fill_diagonal(target_corr, 1.0)
        L_target = np.linalg.cholesky(target_corr)

    # Step 3: Induce correlation in the scores
    correlated_scores = scores @ L_target.T

    # Step 4: Get rank ordering from correlated scores
    ranks = np.argsort(np.argsort(correlated_scores, axis=0), axis=0)

    # Step 5: Reorder original samples to match rank structure
    result = np.empty_like(samples)
    for j in range(p):
        sorted_col = np.sort(samples[:, j])
        result[:, j] = sorted_col[ranks[:, j]]

    return result


def run_monte_carlo_volumetrics(
    distributions: list[ParameterDistribution],
    config: MonteCarloConfig,
    correlations: list[CorrelationPair] | None = None,
) -> MonteCarloResult:
    """
    Run Monte Carlo volumetric estimation with Latin Hypercube Sampling.

    Args:
        distributions: List of parameter distributions. Must include:
            area_acres, net_pay_ft, porosity, water_saturation, fvf
            (fvf can be omitted if config.fvf is set for gas z-factor mode)
        config: Monte Carlo configuration (iterations, seed, fluid type)
        correlations: Optional list of rank correlation pairs

    Returns:
        MonteCarloResult with P10/P50/P90, histogram, CDF, convergence

    Expected parameter names in distributions:
        area_acres, net_pay_ft, porosity, water_saturation, fvf
    """
    n = config.n_iterations
    rng = np.random.default_rng(config.seed)

    # Map distribution name → index
    param_names = [d.name for d in distributions]
    n_params = len(distributions)

    # Build scipy distributions
    scipy_dists = [_build_scipy_dist(d) for d in distributions]

    # Latin Hypercube Sampling
    sampler = qmc.LatinHypercube(d=n_params, seed=rng)
    unit_samples = sampler.random(n=n)  # (n, n_params) in [0, 1]

    # Transform to parameter space via inverse CDF (ppf)
    samples = np.empty((n, n_params))
    for j, dist in enumerate(scipy_dists):
        samples[:, j] = dist.ppf(unit_samples[:, j])

    # Apply Iman-Conover correlation if specified
    if correlations:
        corr_matrix = np.eye(n_params)
        name_to_idx = {name: i for i, name in enumerate(param_names)}
        for cp in correlations:
            if cp.param_a in name_to_idx and cp.param_b in name_to_idx:
                i, j = name_to_idx[cp.param_a], name_to_idx[cp.param_b]
                corr_matrix[i, j] = cp.correlation
                corr_matrix[j, i] = cp.correlation
        samples = _iman_conover(samples, corr_matrix, rng)

    # Build parameter lookup for each iteration
    def get_param(iteration: int, name: str, default: float | None = None) -> float:
        if name in param_names:
            return float(samples[iteration, param_names.index(name)])
        if default is not None:
            return default
        raise ValueError(f"Parameter '{name}' not in distributions and no default")

    # Run volumetric calculation for each sample
    hip_values = np.empty(n)
    convergence_p50 = []
    convergence_iters = []
    convergence_step = max(1, n // 50)  # Track ~50 convergence points

    for i in range(n):
        area = get_param(i, "area_acres")
        net_pay = get_param(i, "net_pay_ft")
        porosity = get_param(i, "porosity")
        sw = get_param(i, "water_saturation")

        # Clamp porosity and Sw to physical bounds
        porosity = max(0.001, min(porosity, 0.50))
        sw = max(0.0, min(sw, 0.99))

        fvf_val = get_param(i, "fvf", config.fvf)

        inputs = VolumetricInputs(
            area_acres=max(area, 0.1),
            net_pay_ft=max(net_pay, 0.1),
            porosity=porosity,
            water_saturation=sw,
            fvf=max(fvf_val, 0.001),
            fluid_type=config.fluid_type,
            initial_pressure=config.initial_pressure,
            temperature=config.temperature,
            z_factor=config.z_factor,
        )

        result = calculate_volumetric(inputs)
        hip_values[i] = result.hydrocarbon_in_place

        # Track convergence
        if (i + 1) % convergence_step == 0 or i == n - 1:
            convergence_p50.append(float(np.median(hip_values[: i + 1])))
            convergence_iters.append(i + 1)

    # Compute statistics (SPE/PRMS convention)
    p90 = float(np.percentile(hip_values, 10))   # Conservative (Proved)
    p50 = float(np.percentile(hip_values, 50))   # Best estimate (Probable)
    p10 = float(np.percentile(hip_values, 90))   # Optimistic (Possible)
    mean = float(np.mean(hip_values))
    std = float(np.std(hip_values))

    # Histogram (50 bins)
    n_bins = 50
    counts, bin_edges = np.histogram(hip_values, bins=n_bins)
    # Use bin centers for plotting
    bin_centers = ((bin_edges[:-1] + bin_edges[1:]) / 2).tolist()
    hist_counts = counts.tolist()

    # CDF
    sorted_vals = np.sort(hip_values)
    cdf_probs = np.linspace(0, 1, n).tolist()

    unit = "STB" if config.fluid_type == "oil" else "scf"

    return MonteCarloResult(
        p90=p90,
        p50=p50,
        p10=p10,
        mean=mean,
        std=std,
        all_values=hip_values.tolist(),
        histogram_bins=bin_centers,
        histogram_counts=hist_counts,
        cdf_values=sorted_vals.tolist(),
        cdf_probabilities=cdf_probs,
        convergence_p50=convergence_p50,
        convergence_iterations=convergence_iters,
        n_iterations=n,
        fluid_type=config.fluid_type,
        unit=unit,
    )
