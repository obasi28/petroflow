import uuid
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.dependencies import get_current_user, CurrentUser
from app.models.volumetrics import VolumetricAnalysis
from app.schemas.volumetrics import (
    DeterministicRequest, DeterministicResponse, SensitivityItemResponse,
    MonteCarloRequest, MonteCarloResponse,
    CrossCheckRequest, CrossCheckResponse, CrossCheckItemResponse,
    VolumetricAnalysisCreate, VolumetricAnalysisResponse,
)
from app.schemas.common import success_response
from app.utils.exceptions import NotFoundException, EngineException
from app.engine.volumetrics.deterministic import (
    VolumetricInputs, calculate_volumetric, sensitivity_tornado,
)
from app.engine.volumetrics.probabilistic import (
    ParameterDistribution, MonteCarloConfig, CorrelationPair,
    run_monte_carlo_volumetrics,
)
from app.engine.volumetrics.crosscheck import (
    compare_volumetric_vs_mb, compare_volumetric_vs_dca,
)

router = APIRouter(tags=["volumetrics"])


@router.post("/wells/{well_id}/volumetrics/calculate")
async def calculate_deterministic(
    well_id: uuid.UUID,
    data: DeterministicRequest,
    current_user: CurrentUser = Depends(get_current_user),
):
    """Stateless deterministic volumetric calculation (OOIP/OGIP)."""
    try:
        inputs = VolumetricInputs(
            area_acres=data.area_acres,
            net_pay_ft=data.net_pay_ft,
            porosity=data.porosity,
            water_saturation=data.water_saturation,
            fvf=data.fvf,
            fluid_type=data.fluid_type,
            initial_pressure=data.initial_pressure,
            temperature=data.temperature,
            z_factor=data.z_factor,
        )
        result = calculate_volumetric(inputs)
    except (ValueError, ZeroDivisionError) as exc:
        raise EngineException(f"Volumetric calculation failed: {str(exc)}")

    sensitivity = None
    if data.run_sensitivity:
        try:
            tornado = sensitivity_tornado(inputs, data.variation_pct)
            sensitivity = [
                SensitivityItemResponse(
                    variable=item.variable,
                    label=item.label,
                    base_value=item.base_value,
                    low_value=item.low_value,
                    high_value=item.high_value,
                    hip_at_low=item.hip_at_low,
                    hip_at_base=item.hip_at_base,
                    hip_at_high=item.hip_at_high,
                )
                for item in tornado
            ]
        except Exception:
            sensitivity = None

    response = DeterministicResponse(
        hydrocarbon_in_place=result.hydrocarbon_in_place,
        unit=result.unit,
        fluid_type=result.fluid_type,
        pore_volume_bbl=result.pore_volume_bbl,
        hc_pore_volume_bbl=result.hc_pore_volume_bbl,
        inputs=result.inputs,
        sensitivity=sensitivity,
    )

    return success_response(response.model_dump())


@router.post("/wells/{well_id}/volumetrics/monte-carlo")
async def calculate_monte_carlo(
    well_id: uuid.UUID,
    data: MonteCarloRequest,
    current_user: CurrentUser = Depends(get_current_user),
):
    """Stateless probabilistic volumetric calculation (Monte Carlo + LHS)."""
    try:
        distributions = [
            ParameterDistribution(
                name=d.name,
                dist_type=d.dist_type,
                min_val=d.min_val,
                mode_val=d.mode_val,
                max_val=d.max_val,
                mean=d.mean,
                std=d.std,
                alpha=d.alpha,
                beta_param=d.beta_param,
                lower_bound=d.lower_bound,
                upper_bound=d.upper_bound,
            )
            for d in data.distributions
        ]

        correlations = None
        if data.correlations:
            correlations = [
                CorrelationPair(
                    param_a=c.param_a,
                    param_b=c.param_b,
                    correlation=c.correlation,
                )
                for c in data.correlations
            ]

        config = MonteCarloConfig(
            n_iterations=data.n_iterations,
            seed=data.seed,
            fluid_type=data.fluid_type,
            fvf=data.fvf,
            initial_pressure=data.initial_pressure,
            temperature=data.temperature,
            z_factor=data.z_factor,
        )

        result = run_monte_carlo_volumetrics(distributions, config, correlations)
    except (ValueError, ZeroDivisionError) as exc:
        raise EngineException(f"Monte Carlo calculation failed: {str(exc)}")

    response = MonteCarloResponse(
        p90=result.p90,
        p50=result.p50,
        p10=result.p10,
        mean=result.mean,
        std=result.std,
        histogram_bins=result.histogram_bins,
        histogram_counts=result.histogram_counts,
        cdf_values=result.cdf_values,
        cdf_probabilities=result.cdf_probabilities,
        convergence_p50=result.convergence_p50,
        convergence_iterations=result.convergence_iterations,
        n_iterations=result.n_iterations,
        fluid_type=result.fluid_type,
        unit=result.unit,
    )

    return success_response(response.model_dump())


@router.post("/wells/{well_id}/volumetrics/crosscheck")
async def run_crosscheck(
    well_id: uuid.UUID,
    data: CrossCheckRequest,
    current_user: CurrentUser = Depends(get_current_user),
):
    """Compare volumetric estimate against material balance and/or DCA EUR."""
    comparisons = []

    if data.mb_hip is not None:
        result = compare_volumetric_vs_mb(data.vol_hip, data.mb_hip)
        comparisons.append(CrossCheckItemResponse(**result.to_dict()))

    if data.dca_eur is not None:
        result = compare_volumetric_vs_dca(
            data.vol_hip, data.dca_eur, data.cumulative_production,
        )
        comparisons.append(CrossCheckItemResponse(**result.to_dict()))

    if not comparisons:
        raise EngineException("Provide at least one of mb_hip or dca_eur for comparison")

    return success_response(CrossCheckResponse(comparisons=comparisons).model_dump())


# ── CRUD for saved analyses ──

@router.post("/wells/{well_id}/volumetrics")
async def save_analysis(
    well_id: uuid.UUID,
    data: VolumetricAnalysisCreate,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Save a volumetric analysis to a well."""
    analysis = VolumetricAnalysis(
        well_id=well_id,
        team_id=current_user.team_id,
        name=data.name,
        fluid_type=data.fluid_type,
        method=data.method,
        inputs=data.inputs,
        results=data.results,
        hip=data.hip,
        p90=data.p90,
        p50=data.p50,
        p10=data.p10,
        created_by=current_user.id,
    )
    db.add(analysis)
    await db.flush()
    await db.refresh(analysis)

    return success_response(VolumetricAnalysisResponse.model_validate(analysis).model_dump())


@router.get("/wells/{well_id}/volumetrics")
async def list_analyses(
    well_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """List saved volumetric analyses for a well."""
    result = await db.execute(
        select(VolumetricAnalysis)
        .where(
            VolumetricAnalysis.well_id == well_id,
            VolumetricAnalysis.team_id == current_user.team_id,
        )
        .order_by(VolumetricAnalysis.updated_at.desc())
    )
    analyses = list(result.scalars().all())

    return success_response(
        [VolumetricAnalysisResponse.model_validate(a).model_dump() for a in analyses]
    )


@router.get("/wells/{well_id}/volumetrics/{analysis_id}")
async def get_analysis(
    well_id: uuid.UUID,
    analysis_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Get a single volumetric analysis."""
    result = await db.execute(
        select(VolumetricAnalysis).where(
            VolumetricAnalysis.id == analysis_id,
            VolumetricAnalysis.well_id == well_id,
            VolumetricAnalysis.team_id == current_user.team_id,
        )
    )
    analysis = result.scalar_one_or_none()
    if not analysis:
        raise NotFoundException("Volumetric analysis not found")

    return success_response(VolumetricAnalysisResponse.model_validate(analysis).model_dump())


@router.delete("/wells/{well_id}/volumetrics/{analysis_id}")
async def delete_analysis(
    well_id: uuid.UUID,
    analysis_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Delete a volumetric analysis."""
    result = await db.execute(
        select(VolumetricAnalysis).where(
            VolumetricAnalysis.id == analysis_id,
            VolumetricAnalysis.well_id == well_id,
            VolumetricAnalysis.team_id == current_user.team_id,
        )
    )
    analysis = result.scalar_one_or_none()
    if not analysis:
        raise NotFoundException("Volumetric analysis not found")

    await db.delete(analysis)
    await db.flush()
    return success_response({"deleted": True})
