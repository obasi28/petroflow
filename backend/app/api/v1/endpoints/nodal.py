import uuid
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.dependencies import get_current_user, CurrentUser
from app.models.nodal import NodalAnalysis
from app.schemas.nodal import (
    NodalAnalyzeRequest, NodalAnalyzeResponse,
    CurvePointResponse, OperatingPointResponse,
    SensitivityCaseResponse, SensitivityFamilyResponse,
    NodalAnalysisCreate, NodalAnalysisResponse,
)
from app.schemas.common import success_response
from app.utils.exceptions import NotFoundException, EngineException
from app.engine.nodal import (
    IPRInputs, VLPInputs, NodalInputs, TestPoint,
    compute_ipr_curve, compute_vlp_curve, run_nodal_analysis,
)
from app.engine.nodal.solver import SensitivityParam

router = APIRouter(tags=["nodal"])


def _build_engine_inputs(data: NodalAnalyzeRequest):
    """Convert Pydantic schemas to engine dataclasses."""
    ipr = data.ipr
    vlp = data.vlp

    test_points = None
    if ipr.test_points:
        test_points = [TestPoint(q=tp.q, pwf=tp.pwf) for tp in ipr.test_points]

    ipr_inputs = IPRInputs(
        model=ipr.model,
        pr=ipr.pr,
        q_test=ipr.q_test,
        pwf_test=ipr.pwf_test,
        test_points=test_points,
        pb=ipr.pb,
        fe=ipr.fe,
        skin=ipr.skin,
    )

    vlp_inputs = VLPInputs(
        tubing_id=vlp.tubing_id,
        tvd=vlp.tvd,
        pwh=vlp.pwh,
        api_gravity=vlp.api_gravity,
        gas_gravity=vlp.gas_gravity,
        water_cut=vlp.water_cut,
        gor=vlp.gor,
        bo=vlp.bo,
        t_surface=vlp.t_surface,
        t_bottomhole=vlp.t_bottomhole,
    )

    sens_params = None
    if data.run_sensitivity and data.sensitivity_params:
        sens_params = [
            SensitivityParam(parameter=sp.parameter, values=sp.values)
            for sp in data.sensitivity_params
        ]

    return ipr_inputs, vlp_inputs, sens_params


@router.post("/wells/{well_id}/nodal/analyze")
async def analyze_nodal(
    well_id: uuid.UUID,
    data: NodalAnalyzeRequest,
    current_user: CurrentUser = Depends(get_current_user),
):
    """Stateless nodal analysis: IPR + VLP + operating point + optional sensitivity."""
    try:
        ipr_inputs, vlp_inputs, sens_params = _build_engine_inputs(data)
        nodal_inputs = NodalInputs(
            ipr=ipr_inputs,
            vlp=vlp_inputs,
            sensitivity_params=sens_params,
        )
        result = run_nodal_analysis(nodal_inputs)
    except (ValueError, ZeroDivisionError, RuntimeError) as exc:
        raise EngineException(f"Nodal analysis failed: {str(exc)}")

    # Convert engine result to response
    ipr_curve = [CurvePointResponse(q=p.q, pwf=p.pwf) for p in result.ipr.curve]
    vlp_curve = [CurvePointResponse(q=p.q, pwf=p.pwf) for p in result.vlp.curve]
    op = OperatingPointResponse(q=result.operating_point.q, pwf=result.operating_point.pwf, found=result.operating_point.found)

    sensitivities = None
    if result.sensitivities:
        sensitivities = []
        for fam in result.sensitivities:
            cases = [
                SensitivityCaseResponse(
                    label=c.label,
                    value=c.value,
                    ipr_curve=[CurvePointResponse(q=p.q, pwf=p.pwf) for p in c.ipr_curve],
                    vlp_curve=[CurvePointResponse(q=p.q, pwf=p.pwf) for p in c.vlp_curve],
                    operating_point=OperatingPointResponse(
                        q=c.operating_point.q,
                        pwf=c.operating_point.pwf,
                        found=c.operating_point.found,
                    ),
                )
                for c in fam.cases
            ]
            sensitivities.append(SensitivityFamilyResponse(parameter=fam.parameter, cases=cases))

    response = NodalAnalyzeResponse(
        ipr_model=result.ipr.model,
        ipr_curve=ipr_curve,
        vlp_curve=vlp_curve,
        operating_point=op,
        aof=result.aof,
        j=result.j,
        sensitivities=sensitivities,
        summary=result.summary,
    )

    return success_response(response.model_dump())


# ── CRUD for saved analyses ──

@router.post("/wells/{well_id}/nodal")
async def save_analysis(
    well_id: uuid.UUID,
    data: NodalAnalysisCreate,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Save a nodal analysis to a well."""
    analysis = NodalAnalysis(
        well_id=well_id,
        team_id=current_user.team_id,
        name=data.name,
        ipr_model=data.ipr_model,
        inputs=data.inputs,
        results=data.results,
        q_op=data.q_op,
        pwf_op=data.pwf_op,
        aof=data.aof,
        j_index=data.j_index,
        created_by=current_user.id,
    )
    db.add(analysis)
    await db.flush()
    await db.refresh(analysis)

    return success_response(NodalAnalysisResponse.model_validate(analysis).model_dump())


@router.get("/wells/{well_id}/nodal")
async def list_analyses(
    well_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """List saved nodal analyses for a well."""
    result = await db.execute(
        select(NodalAnalysis)
        .where(
            NodalAnalysis.well_id == well_id,
            NodalAnalysis.team_id == current_user.team_id,
        )
        .order_by(NodalAnalysis.updated_at.desc())
    )
    analyses = list(result.scalars().all())

    return success_response(
        [NodalAnalysisResponse.model_validate(a).model_dump() for a in analyses]
    )


@router.get("/wells/{well_id}/nodal/{analysis_id}")
async def get_analysis(
    well_id: uuid.UUID,
    analysis_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Get a single nodal analysis."""
    result = await db.execute(
        select(NodalAnalysis).where(
            NodalAnalysis.id == analysis_id,
            NodalAnalysis.well_id == well_id,
            NodalAnalysis.team_id == current_user.team_id,
        )
    )
    analysis = result.scalar_one_or_none()
    if not analysis:
        raise NotFoundException("Nodal analysis not found")

    return success_response(NodalAnalysisResponse.model_validate(analysis).model_dump())


@router.delete("/wells/{well_id}/nodal/{analysis_id}")
async def delete_analysis(
    well_id: uuid.UUID,
    analysis_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Delete a nodal analysis."""
    result = await db.execute(
        select(NodalAnalysis).where(
            NodalAnalysis.id == analysis_id,
            NodalAnalysis.well_id == well_id,
            NodalAnalysis.team_id == current_user.team_id,
        )
    )
    analysis = result.scalar_one_or_none()
    if not analysis:
        raise NotFoundException("Nodal analysis not found")

    await db.delete(analysis)
    await db.flush()
    return success_response({"deleted": True})
