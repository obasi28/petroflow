"""
Batch analysis endpoint — orchestrates DCA, PVT, and production
engines across multiple wells in a single request.
"""

import uuid
from datetime import date, timedelta

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import numpy as np

from app.database import get_db
from app.dependencies import get_current_user, CurrentUser
from app.models.well import Well
from app.models.production import ProductionRecord
from app.schemas.common import success_response
from app.schemas.dca import DCAAutoFitResponse, DCAForecastPointResponse
from app.engine.dca.fitting import DCAFitter
from app.engine.dca.forecasting import generate_forecast
from app.engine.pvt.fluid_model import FluidModel, FluidInputs

router = APIRouter(prefix="/analysis", tags=["analysis"])


# ── Request / Response schemas ───────────────────────────────────

class BatchAnalysisRequest(BaseModel):
    well_ids: list[uuid.UUID] = Field(..., min_length=1, max_length=20)
    analysis_type: str = Field(..., pattern="^(dca|pvt|production)$")
    fluid_type: str = Field(default="oil", pattern="^(oil|gas|water|boe)$")
    forecast_months: int = Field(default=360, ge=12, le=600)
    economic_limit: float = Field(default=5.0, ge=0)


class WellAnalysisResult(BaseModel):
    well_id: uuid.UUID
    well_name: str
    status: str  # "success" | "error" | "no_data"
    error: str | None = None
    dca: list[DCAAutoFitResponse] | None = None
    pvt: dict | None = None
    production: list[dict] | None = None


class BatchAnalysisResponse(BaseModel):
    analysis_type: str
    total_wells: int
    succeeded: int
    failed: int
    results: list[WellAnalysisResult]


# ── Helpers ──────────────────────────────────────────────────────

async def _fetch_production(
    db: AsyncSession,
    well_id: uuid.UUID,
    team_id: uuid.UUID,
    fluid_type: str,
) -> tuple[np.ndarray, np.ndarray, float, date, list[dict]]:
    """Fetch production and return (t, q, cum, start_date, raw_records)."""
    query = (
        select(ProductionRecord)
        .where(
            ProductionRecord.well_id == well_id,
            ProductionRecord.team_id == team_id,
        )
        .order_by(ProductionRecord.production_date.asc())
    )
    result = await db.execute(query)
    records = list(result.scalars().all())

    if len(records) < 1:
        raise ValueError("No production data")

    rate_field = {
        "oil": "oil_rate", "gas": "gas_rate",
        "water": "water_rate", "boe": "boe",
    }.get(fluid_type, "oil_rate")
    cum_field = {
        "oil": "cum_oil", "gas": "cum_gas", "water": "cum_water",
    }.get(fluid_type, "cum_oil")

    base_date = records[0].production_date
    t_list, q_list = [], []
    estimated_cum = 0.0
    raw = []

    for rec in records:
        raw.append({
            "production_date": rec.production_date.isoformat(),
            "oil_rate": rec.oil_rate,
            "gas_rate": rec.gas_rate,
            "water_rate": rec.water_rate,
            "cum_oil": rec.cum_oil,
            "cum_gas": rec.cum_gas,
            "cum_water": rec.cum_water,
        })
        rate = getattr(rec, rate_field)
        if rate is not None and rate > 0:
            months = (rec.production_date - base_date).days / 30.4375
            t_list.append(months)
            q_list.append(rate)
            days_on = rec.days_on if rec.days_on and rec.days_on > 0 else 30.4375
            estimated_cum += float(rate) * float(days_on)

    last_cum = None
    for rec in reversed(records):
        val = getattr(rec, cum_field, None) if cum_field else None
        if val is not None:
            last_cum = val
            break
    cum_to_date = last_cum if last_cum is not None else estimated_cum

    return (
        np.array(t_list),
        np.array(q_list),
        cum_to_date or 0.0,
        base_date,
        raw,
    )


async def _run_dca(
    db: AsyncSession,
    well: Well,
    team_id: uuid.UUID,
    fluid_type: str,
    forecast_months: int,
    economic_limit: float,
) -> WellAnalysisResult:
    """Auto-fit all 6 DCA models for a well."""
    try:
        t, q, cum_to_date, start_date, _ = await _fetch_production(
            db, well.id, team_id, fluid_type
        )
        if len(t) < 3:
            return WellAnalysisResult(
                well_id=well.id, well_name=well.well_name,
                status="no_data", error="Fewer than 3 valid production points",
            )

        fitter = DCAFitter()
        fit_results = fitter.auto_fit(t, q)

        dca_models = []
        for r in fit_results:
            forecast = generate_forecast(
                model_type=r.model_type,
                parameters=r.parameters,
                forecast_months=forecast_months,
                economic_limit=economic_limit,
            )
            eur = (
                forecast["cumulative"][-1] + cum_to_date
                if len(forecast["cumulative"]) > 0
                else None
            )
            points = [
                DCAForecastPointResponse(
                    forecast_date=start_date + timedelta(
                        days=int(forecast["time"][i] * 30.4375)
                    ),
                    time_months=float(forecast["time"][i]),
                    rate=float(forecast["rate"][i]),
                    cumulative=float(forecast["cumulative"][i]),
                )
                for i in range(len(forecast["time"]))
            ]
            dca_models.append(DCAAutoFitResponse(
                model_type=r.model_type,
                parameters=r.parameters,
                r_squared=r.r_squared,
                rmse=r.rmse,
                aic=r.aic,
                bic=r.bic,
                eur=eur,
                forecast_points=points,
            ))

        return WellAnalysisResult(
            well_id=well.id, well_name=well.well_name,
            status="success", dca=[m.model_dump() for m in dca_models],
        )
    except Exception as exc:
        return WellAnalysisResult(
            well_id=well.id, well_name=well.well_name,
            status="error", error=str(exc),
        )


async def _run_pvt(well: Well) -> WellAnalysisResult:
    """Auto-calculate PVT using well's reservoir properties."""
    try:
        api_gravity = 35.0
        gas_gravity = 0.75
        temp = well.reservoir_temp or 200.0
        max_pressure = (well.initial_pressure or 3000.0) * 1.5

        inputs = FluidInputs(
            api_gravity=api_gravity,
            gas_gravity=gas_gravity,
            temperature=temp,
            separator_pressure=100.0,
            separator_temperature=60.0,
        )
        model = FluidModel(inputs)
        result = model.generate_pvt_table(
            max_pressure=max_pressure,
            num_points=50,
        )

        table = [
            {
                "pressure": pt.pressure,
                "rs": pt.rs,
                "bo": pt.bo,
                "bg": pt.bg,
                "mu_o": pt.mu_o,
                "mu_g": pt.mu_g,
                "z_factor": pt.z_factor,
                "co": pt.co,
            }
            for pt in result.points
        ]
        return WellAnalysisResult(
            well_id=well.id, well_name=well.well_name,
            status="success",
            pvt={
                "bubble_point": result.bubble_point,
                "rs_at_pb": result.rs_at_pb,
                "bo_at_pb": result.bo_at_pb,
                "mu_o_at_pb": result.mu_o_at_pb,
                "inputs": {
                    "api_gravity": api_gravity,
                    "gas_gravity": gas_gravity,
                    "temperature": temp,
                },
                "table": table,
            },
        )
    except Exception as exc:
        return WellAnalysisResult(
            well_id=well.id, well_name=well.well_name,
            status="error", error=str(exc),
        )


async def _run_production(
    db: AsyncSession,
    well: Well,
    team_id: uuid.UUID,
    fluid_type: str,
) -> WellAnalysisResult:
    """Fetch raw production records for overlay charting."""
    try:
        _, _, _, _, raw = await _fetch_production(db, well.id, team_id, fluid_type)
        if not raw:
            return WellAnalysisResult(
                well_id=well.id, well_name=well.well_name,
                status="no_data", error="No production records",
            )
        return WellAnalysisResult(
            well_id=well.id, well_name=well.well_name,
            status="success", production=raw,
        )
    except Exception as exc:
        return WellAnalysisResult(
            well_id=well.id, well_name=well.well_name,
            status="error", error=str(exc),
        )


# ── Main endpoint ───────────────────────────────────────────────

@router.post("/batch")
async def batch_analysis(
    data: BatchAnalysisRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Run analysis across multiple wells in one request."""
    # Fetch all requested wells
    result = await db.execute(
        select(Well).where(
            Well.id.in_(data.well_ids),
            Well.team_id == current_user.team_id,
            Well.is_deleted == False,
        )
    )
    wells = {w.id: w for w in result.scalars().all()}

    results: list[WellAnalysisResult] = []
    for wid in data.well_ids:
        well = wells.get(wid)
        if not well:
            results.append(WellAnalysisResult(
                well_id=wid, well_name="Unknown",
                status="error", error="Well not found",
            ))
            continue

        if data.analysis_type == "dca":
            r = await _run_dca(
                db, well, current_user.team_id,
                data.fluid_type, data.forecast_months, data.economic_limit,
            )
        elif data.analysis_type == "pvt":
            r = await _run_pvt(well)
        else:  # production
            r = await _run_production(
                db, well, current_user.team_id, data.fluid_type,
            )
        results.append(r)

    succeeded = sum(1 for r in results if r.status == "success")
    return success_response(
        BatchAnalysisResponse(
            analysis_type=data.analysis_type,
            total_wells=len(data.well_ids),
            succeeded=succeeded,
            failed=len(data.well_ids) - succeeded,
            results=results,
        ).model_dump()
    )
