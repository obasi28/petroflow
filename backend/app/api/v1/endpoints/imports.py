import json
import logging
import uuid
from fastapi import APIRouter, Depends, UploadFile, File, Form
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from app.database import get_db
from app.dependencies import get_current_user, CurrentUser
from app.models.project import Project
from app.models.well import Well
from app.schemas.common import success_response
from app.schemas.production import ProductionRecordCreate
from app.services import production_service
from app.services.import_service import (
    parse_csv,
    parse_excel,
    auto_detect_columns,
    auto_detect_well_columns,
    auto_detect_bulk_production_columns,
    transform_production_data,
    transform_well_data,
    transform_bulk_production_data,
)
from app.utils.exceptions import ValidationException

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/imports", tags=["imports"])


def _normalize_column_mapping(mapping: dict) -> dict:
    """
    Accept both backend-style and frontend-style mapping keys.
    """
    normalized: dict[str, str] = {}

    # Backend-native keys
    if isinstance(mapping.get("date_column"), str) and mapping["date_column"].strip():
        normalized["date_column"] = mapping["date_column"]
    if isinstance(mapping.get("oil_column"), str) and mapping["oil_column"].strip():
        normalized["oil_column"] = mapping["oil_column"]
    if isinstance(mapping.get("gas_column"), str) and mapping["gas_column"].strip():
        normalized["gas_column"] = mapping["gas_column"]
    if isinstance(mapping.get("water_column"), str) and mapping["water_column"].strip():
        normalized["water_column"] = mapping["water_column"]

    # Frontend keys from EXPECTED_COLUMNS
    alias_map = {
        "date_column": ["production_date", "date", "prod_date"],
        "oil_column": ["oil_rate", "oil", "oil_prod"],
        "gas_column": ["gas_rate", "gas", "gas_prod"],
        "water_column": ["water_rate", "water", "water_prod"],
    }
    for target_key, aliases in alias_map.items():
        if target_key in normalized:
            continue
        for alias in aliases:
            val = mapping.get(alias)
            if isinstance(val, str) and val.strip():
                # Preserve exact header text to match file columns verbatim.
                normalized[target_key] = val
                break

    return normalized


def _normalize_well_column_mapping(mapping: dict) -> dict:
    """
    Normalize well import mapping keys to backend well fields.
    """
    canonical_map = {
        "well_name": ["well_name", "well", "name"],
        "api_number": ["api_number", "api", "api_num"],
        "uwi": ["uwi"],
        "project_id": ["project_id", "project"],
        "operator": ["operator"],
        "well_type": ["well_type", "type"],
        "well_status": ["well_status", "status"],
        "orientation": ["orientation"],
        "country": ["country"],
        "state_province": ["state_province", "state", "province"],
        "county": ["county"],
        "basin": ["basin"],
        "field_name": ["field_name", "field"],
        "formation": ["formation"],
        "latitude": ["latitude", "lat"],
        "longitude": ["longitude", "lon", "lng"],
        "spud_date": ["spud_date"],
        "completion_date": ["completion_date"],
        "first_prod_date": ["first_prod_date", "first_production_date"],
        "total_depth": ["total_depth", "td"],
        "lateral_length": ["lateral_length"],
        "num_stages": ["num_stages", "stages"],
        "initial_pressure": ["initial_pressure"],
        "reservoir_temp": ["reservoir_temp", "temperature"],
        "porosity": ["porosity"],
        "water_saturation": ["water_saturation", "sw"],
        "net_pay": ["net_pay"],
        "permeability": ["permeability", "perm"],
        "notes": ["notes", "comment"],
    }

    normalized: dict[str, str] = {}
    for target_key, aliases in canonical_map.items():
        if isinstance(mapping.get(target_key), str) and mapping[target_key].strip():
            normalized[target_key] = mapping[target_key]
            continue
        for alias in aliases:
            val = mapping.get(alias)
            if isinstance(val, str) and val.strip():
                normalized[target_key] = val
                break

    return normalized


def _is_non_empty_value(value: object) -> bool:
    if value is None:
        return False
    if isinstance(value, str) and _is_placeholder_text(value):
        return False
    return True


WELL_STRING_MAX_LENGTHS: dict[str, int] = {
    "well_name": 255,
    "api_number": 14,
    "uwi": 20,
    "county": 100,
    "state_province": 100,
    "country": 100,
    "basin": 100,
    "field_name": 255,
    "formation": 255,
    "operator": 255,
    "well_type": 20,
    "well_status": 20,
    "orientation": 20,
}

WELL_ENUM_VALUES: dict[str, set[str]] = {
    "well_type": {"oil", "gas", "oil_gas", "injection"},
    "well_status": {"active", "shut_in", "plugged", "drilling", "completing"},
    "orientation": {"vertical", "horizontal", "deviated"},
}

WELL_ENUM_ALIASES: dict[str, dict[str, str]] = {
    "well_type": {
        "oil": "oil",
        "gas": "gas",
        "oil_gas": "oil_gas",
        "oil_and_gas": "oil_gas",
        "oilgas": "oil_gas",
        "water_injector": "injection",
        "gas_injector": "injection",
        "water_injection": "injection",
        "gas_injection": "injection",
        "injector": "injection",
        "injection": "injection",
    },
    "well_status": {
        "active": "active",
        "producing": "active",
        "inactive": "shut_in",
        "shut_in": "shut_in",
        "shutin": "shut_in",
        "plugged": "plugged",
        "abandoned": "plugged",
        "drilling": "drilling",
        "completing": "completing",
    },
    "orientation": {
        "vertical": "vertical",
        "horizontal": "horizontal",
        "deviated": "deviated",
    },
}


def _is_placeholder_text(value: str) -> bool:
    token = value.strip().lower()
    return token in {"", "--", "-", "n/a", "na", "none", "null", "unassigned"}


def _normalize_enum_token(value: str) -> str:
    normalized = value.strip().lower()
    normalized = normalized.replace("&", " and ")
    normalized = normalized.replace("/", " ")
    normalized = normalized.replace("-", " ")
    normalized = normalized.replace("_", " ")
    return "_".join(normalized.split())


def _normalize_well_payload(payload: dict) -> None:
    for field, value in list(payload.items()):
        if isinstance(value, str) and _is_placeholder_text(value):
            payload.pop(field, None)

    for field, aliases in WELL_ENUM_ALIASES.items():
        value = payload.get(field)
        if isinstance(value, str):
            token = _normalize_enum_token(value)
            if not token:
                payload.pop(field, None)
                continue
            payload[field] = aliases.get(token, token)

    country = payload.get("country")
    if isinstance(country, str):
        payload["country"] = country.strip().upper()


def _validate_well_payload(payload: dict) -> None:
    for field, max_length in WELL_STRING_MAX_LENGTHS.items():
        value = payload.get(field)
        if isinstance(value, str) and len(value) > max_length:
            raise ValueError(f"Field '{field}' exceeds max length {max_length}")

    for field, allowed in WELL_ENUM_VALUES.items():
        value = payload.get(field)
        if isinstance(value, str) and value not in allowed:
            raise ValueError(f"Field '{field}' has invalid value '{value}'")

    lat = payload.get("latitude")
    lon = payload.get("longitude")
    if lat is not None and (lat < -90 or lat > 90):
        raise ValueError("Field 'latitude' must be between -90 and 90")
    if lon is not None and (lon < -180 or lon > 180):
        raise ValueError("Field 'longitude' must be between -180 and 180")


@router.post("/upload")
async def upload_file(
    file: UploadFile = File(...),
    well_id: str | None = Form(None),
    replace_existing: bool = Form(False),
    column_mapping: str | None = Form(None),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    content = await file.read()
    filename = (file.filename or "unknown").lower()

    if filename.endswith(".csv"):
        file_type = "csv"
        columns, preview = parse_csv(content)
    elif filename.endswith((".xlsx", ".xls")):
        file_type = "xlsx"
        columns, preview = parse_excel(content)
    else:
        raise ValidationException("Unsupported file type. Use CSV or Excel.", field="file")

    suggested_mapping = auto_detect_columns(columns)

    # Preview mode (Step 1): just return metadata + sample rows.
    if not well_id and not column_mapping:
        return success_response({
            "file_name": filename,
            "file_type": file_type,
            "file_size": len(content),
            "columns": columns,
            "preview": preview,
            "suggested_mapping": suggested_mapping,
        })

    # Import mode (Step 2): frontend provides well_id + explicit mapping.
    if not well_id or not column_mapping:
        raise ValidationException(
            "Both well_id and column_mapping are required for import execution"
        )

    try:
        well_uuid = uuid.UUID(well_id)
    except ValueError:
        raise ValidationException("Invalid well_id format", field="well_id")

    try:
        mapping = json.loads(column_mapping)
        if not isinstance(mapping, dict):
            raise ValueError("column_mapping must be a JSON object")
    except (json.JSONDecodeError, ValueError):
        raise ValidationException("Invalid column_mapping JSON", field="column_mapping")

    normalized_mapping = _normalize_column_mapping(mapping)

    well_result = await db.execute(
        select(Well.id).where(
            Well.id == well_uuid,
            Well.team_id == current_user.team_id,
            Well.is_deleted == False,
        )
    )
    if well_result.scalar_one_or_none() is None:
        raise ValidationException("Well not found for your account", field="well_id")

    try:
        transformed = transform_production_data(content, file_type, normalized_mapping)
    except ValueError as exc:
        raise ValidationException(str(exc), field="column_mapping")

    records = [ProductionRecordCreate.model_validate(record) for record in transformed]

    if not records:
        raise ValidationException("No valid production rows found in uploaded file")

    deleted_count = 0
    if replace_existing:
        deleted_count = await production_service.delete_production(
            db, well_uuid, current_user.team_id
        )
    imported_count = await production_service.upsert_production(
        db, well_uuid, current_user.team_id, records
    )

    return success_response({
        "file_name": filename,
        "file_type": file_type,
        "records_detected": len(records),
        "records_imported": imported_count,
        "replace_existing": replace_existing,
        "records_deleted": deleted_count,
    })


@router.post("/wells/upload")
async def upload_wells_file(
    file: UploadFile = File(...),
    execute: bool = Form(False),
    column_mapping: str | None = Form(None),
    project_id: str | None = Form(None),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    content = await file.read()
    filename = (file.filename or "unknown").lower()

    # Validate project_id if provided
    resolved_project_id: uuid.UUID | None = None
    if project_id:
        try:
            resolved_project_id = uuid.UUID(project_id)
        except ValueError:
            raise ValidationException("Invalid project_id format", field="project_id")
        proj_result = await db.execute(
            select(Project.id).where(
                Project.id == resolved_project_id,
                Project.team_id == current_user.team_id,
            )
        )
        if not proj_result.scalar_one_or_none():
            raise ValidationException("Project not found", field="project_id")

    if filename.endswith(".csv"):
        file_type = "csv"
        columns, preview = parse_csv(content)
    elif filename.endswith((".xlsx", ".xls")):
        file_type = "xlsx"
        columns, preview = parse_excel(content)
    else:
        raise ValidationException("Unsupported file type. Use CSV or Excel.", field="file")

    suggested_mapping = auto_detect_well_columns(columns)

    if not execute:
        return success_response({
            "file_name": filename,
            "file_type": file_type,
            "file_size": len(content),
            "columns": columns,
            "preview": preview,
            "suggested_mapping": suggested_mapping,
        })

    if column_mapping:
        try:
            raw_mapping = json.loads(column_mapping)
            if not isinstance(raw_mapping, dict):
                raise ValueError("column_mapping must be a JSON object")
        except (json.JSONDecodeError, ValueError):
            raise ValidationException("Invalid column_mapping JSON", field="column_mapping")
        mapping = _normalize_well_column_mapping(raw_mapping)
    else:
        mapping = suggested_mapping

    if not mapping:
        raise ValidationException("No valid well column mapping found", field="column_mapping")

    try:
        transformed = transform_well_data(content, file_type, mapping)
    except ValueError as exc:
        raise ValidationException(str(exc), field="column_mapping")

    if not transformed:
        raise ValidationException(
            "No valid well rows found. Ensure at least one row has well_name/API/UWI mapped.",
            field="column_mapping",
        )

    created_count = 0
    updated_count = 0
    skipped_count = 0
    errors: list[dict] = []

    for row_idx, row_data in enumerate(transformed, start=1):
        try:
            payload = {
                key: value for key, value in row_data.items() if _is_non_empty_value(value)
            }
            if not payload.get("well_name"):
                skipped_count += 1
                errors.append({"row": row_idx, "message": "Missing well_name"})
                continue

            # Inject project_id from form param (overrides CSV column)
            if resolved_project_id:
                payload["project_id"] = resolved_project_id
            elif payload.get("project_id"):
                payload["project_id"] = uuid.UUID(payload["project_id"])

            _normalize_well_payload(payload)
            _validate_well_payload(payload)

            existing_well = None
            if payload.get("api_number"):
                existing_result = await db.execute(
                    select(Well).where(
                        Well.team_id == current_user.team_id,
                        Well.is_deleted == False,
                        Well.api_number == payload["api_number"],
                    )
                )
                existing_well = existing_result.scalar_one_or_none()

            if existing_well is None and payload.get("uwi"):
                existing_result = await db.execute(
                    select(Well).where(
                        Well.team_id == current_user.team_id,
                        Well.is_deleted == False,
                        Well.uwi == payload["uwi"],
                    )
                )
                existing_well = existing_result.scalar_one_or_none()

            if existing_well:
                for field, value in payload.items():
                    if _is_non_empty_value(value):
                        setattr(existing_well, field, value)
                updated_count += 1
            else:
                db.add(
                    Well(
                        team_id=current_user.team_id,
                        created_by=current_user.id,
                        **payload,
                    )
                )
                created_count += 1
        except Exception as exc:
            logger.warning("Well import row %d skipped: %s", row_idx, exc, exc_info=True)
            skipped_count += 1
            errors.append({
                "row": row_idx,
                "message": str(exc),
            })

    try:
        await db.flush()
    except SQLAlchemyError as exc:
        raise ValidationException(
            f"Well import failed during database write: {str(exc)}"
        )

    return success_response({
        "file_name": filename,
        "file_type": file_type,
        "rows_detected": len(transformed),
        "created_count": created_count,
        "updated_count": updated_count,
        "skipped_count": skipped_count,
        "errors": errors[:20],
    })


# ---------------------------------------------------------------------------
# Bulk production upload (multi-well)
# ---------------------------------------------------------------------------

async def _resolve_well(
    db: AsyncSession,
    team_id: uuid.UUID,
    identifier: str,
    project_id: uuid.UUID | None = None,
) -> Well | None:
    """Try to match a string identifier to a Well by name, API number, or UWI."""
    from sqlalchemy import func

    for field in [Well.well_name, Well.api_number, Well.uwi]:
        query = select(Well).where(
            func.lower(field) == identifier.lower(),
            Well.team_id == team_id,
            Well.is_deleted == False,
        )
        if project_id:
            query = query.where(Well.project_id == project_id)
        result = await db.execute(query)
        well = result.scalar_one_or_none()
        if well:
            return well
    return None


@router.post("/production/bulk")
async def upload_bulk_production(
    file: UploadFile = File(...),
    execute: bool = Form(False),
    column_mapping: str | None = Form(None),
    project_id: str | None = Form(None),
    replace_existing: bool = Form(False),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Upload production data for multiple wells in a single file."""
    content = await file.read()
    filename = (file.filename or "unknown").lower()

    if filename.endswith(".csv"):
        file_type = "csv"
        columns, preview = parse_csv(content)
    elif filename.endswith((".xlsx", ".xls")):
        file_type = "xlsx"
        columns, preview = parse_excel(content)
    else:
        raise ValidationException("Unsupported file type. Use CSV or Excel.", field="file")

    suggested_mapping = auto_detect_bulk_production_columns(columns)

    # Resolve project_id
    resolved_project_id: uuid.UUID | None = None
    if project_id:
        try:
            resolved_project_id = uuid.UUID(project_id)
        except ValueError:
            raise ValidationException("Invalid project_id format", field="project_id")

    # Preview mode
    if not execute:
        return success_response({
            "file_name": filename,
            "file_type": file_type,
            "file_size": len(content),
            "columns": columns,
            "preview": preview,
            "suggested_mapping": suggested_mapping,
        })

    # Execute mode
    if column_mapping:
        try:
            raw_mapping = json.loads(column_mapping)
            if not isinstance(raw_mapping, dict):
                raise ValueError("column_mapping must be a JSON object")
        except (json.JSONDecodeError, ValueError):
            raise ValidationException("Invalid column_mapping JSON", field="column_mapping")

        # Normalize: accept both backend-style and frontend-style keys
        mapping: dict[str, str] = {}
        for key in ("well_identifier_column", "date_column", "oil_column", "gas_column", "water_column"):
            if isinstance(raw_mapping.get(key), str) and raw_mapping[key].strip():
                mapping[key] = raw_mapping[key]

        # Frontend-style aliases
        frontend_aliases = {
            "well_identifier_column": ["well_identifier", "well_name", "well"],
            "date_column": ["production_date", "date", "prod_date"],
            "oil_column": ["oil_rate", "oil"],
            "gas_column": ["gas_rate", "gas"],
            "water_column": ["water_rate", "water"],
        }
        for target_key, aliases in frontend_aliases.items():
            if target_key in mapping:
                continue
            for alias in aliases:
                val = raw_mapping.get(alias)
                if isinstance(val, str) and val.strip():
                    mapping[target_key] = val
                    break
    else:
        mapping = suggested_mapping

    if not mapping.get("well_identifier_column"):
        raise ValidationException(
            "A well identifier column (well_name, api_number, or uwi) is required",
            field="column_mapping",
        )

    try:
        grouped = transform_bulk_production_data(content, file_type, mapping)
    except ValueError as exc:
        raise ValidationException(str(exc), field="column_mapping")

    if not grouped:
        raise ValidationException("No valid production rows found in uploaded file")

    total_imported = 0
    per_well_summary: list[dict] = []
    errors: list[dict] = []

    for identifier, raw_records in grouped.items():
        well = await _resolve_well(db, current_user.team_id, identifier, resolved_project_id)
        if not well:
            per_well_summary.append({
                "well_identifier": identifier,
                "well_name": None,
                "records_imported": 0,
                "status": "not_found",
                "error": f"No well matched '{identifier}'",
            })
            errors.append({"well_identifier": identifier, "message": f"No well matched '{identifier}'"})
            continue

        try:
            records = [ProductionRecordCreate.model_validate(r) for r in raw_records]
            if not records:
                per_well_summary.append({
                    "well_identifier": identifier,
                    "well_name": well.well_name,
                    "records_imported": 0,
                    "status": "error",
                    "error": "No valid records after parsing",
                })
                continue

            deleted_count = 0
            if replace_existing:
                deleted_count = await production_service.delete_production(
                    db, well.id, current_user.team_id
                )
            imported_count = await production_service.upsert_production(
                db, well.id, current_user.team_id, records
            )
            total_imported += imported_count

            per_well_summary.append({
                "well_identifier": identifier,
                "well_name": well.well_name,
                "records_imported": imported_count,
                "records_deleted": deleted_count,
                "status": "success",
            })
        except Exception as exc:
            logger.warning("Bulk import for '%s' failed: %s", identifier, exc, exc_info=True)
            per_well_summary.append({
                "well_identifier": identifier,
                "well_name": well.well_name,
                "records_imported": 0,
                "status": "error",
                "error": str(exc),
            })
            errors.append({"well_identifier": identifier, "message": str(exc)})

    try:
        await db.flush()
    except SQLAlchemyError as exc:
        raise ValidationException(
            f"Bulk production import failed during database write: {str(exc)}"
        )

    matched = sum(1 for s in per_well_summary if s["status"] == "success")
    unmatched = sum(1 for s in per_well_summary if s["status"] == "not_found")

    return success_response({
        "file_name": filename,
        "file_type": file_type,
        "total_wells_detected": len(grouped),
        "matched_wells": matched,
        "unmatched_wells": unmatched,
        "total_records_imported": total_imported,
        "per_well_summary": per_well_summary,
        "errors": errors[:20],
    })


# ---------------------------------------------------------------------------
# Reservoir / field properties import (project-level)
# ---------------------------------------------------------------------------

RESERVOIR_PROP_ALIASES: dict[str, list[str]] = {
    "reservoir_type": ["reservoir_type", "reservoir type", "res_type", "rock_type", "lithology"],
    "drive_mechanism": ["drive_mechanism", "drive mechanism", "drive", "recovery_mechanism"],
    "formation_name": ["formation_name", "formation", "zone", "reservoir_name", "reservoir"],
    "area_acres": ["area_acres", "area", "acreage", "field_area"],
    "discovery_date": ["discovery_date", "discovery date", "discovered"],
    "porosity": ["porosity", "phi", "por"],
    "permeability": ["permeability", "perm", "k"],
    "net_pay": ["net_pay", "net pay", "h", "thickness", "net_thickness"],
    "net_to_gross": ["net_to_gross", "net to gross", "ntg", "n/g"],
    "rock_compressibility": ["rock_compressibility", "rock compressibility", "cf", "cr", "rock_comp"],
    "initial_pressure": ["initial_pressure", "initial pressure", "pi", "p_initial", "reservoir_pressure"],
    "bubble_point_pressure": ["bubble_point_pressure", "bubble point", "pb", "bubble_point", "bp"],
    "reservoir_temp": ["reservoir_temp", "reservoir temperature", "temperature", "temp", "t_res", "tres"],
    "oil_gravity_api": ["oil_gravity_api", "api gravity", "api_gravity", "oil_api", "oil gravity"],
    "gas_gravity": ["gas_gravity", "gas gravity", "gamma_g", "sg_gas", "gas_sg"],
    "water_salinity": ["water_salinity", "salinity", "tds", "water_tds"],
    "initial_water_saturation": ["initial_water_saturation", "water saturation", "sw", "swi", "s_wi"],
    "oil_fvf": ["oil_fvf", "bo", "fvf", "oil_formation_volume_factor", "formation volume factor"],
    "solution_gor": ["solution_gor", "rs", "rsi", "solution gor", "gor_initial", "gas_oil_ratio"],
    "oil_viscosity": ["oil_viscosity", "oil viscosity", "mu_o", "muo", "viscosity_oil"],
    "water_viscosity": ["water_viscosity", "water viscosity", "mu_w", "muw", "viscosity_water"],
    "ooip_mmstb": ["ooip_mmstb", "ooip", "oil_in_place", "stoiip"],
    "ogip_bcf": ["ogip_bcf", "ogip", "gas_in_place", "giip"],
}

RESERVOIR_FLOAT_FIELDS = {
    "area_acres", "porosity", "permeability", "net_pay", "net_to_gross",
    "rock_compressibility", "initial_pressure", "bubble_point_pressure",
    "reservoir_temp", "oil_gravity_api", "gas_gravity", "water_salinity",
    "initial_water_saturation", "oil_fvf", "solution_gor", "oil_viscosity",
    "water_viscosity", "ooip_mmstb", "ogip_bcf",
}

RESERVOIR_STRING_FIELDS = {"reservoir_type", "drive_mechanism", "formation_name"}
RESERVOIR_DATE_FIELDS = {"discovery_date"}


def _auto_detect_reservoir_columns(columns: list[str]) -> dict[str, str]:
    """Map CSV column headers to reservoir property names."""
    mapping: dict[str, str] = {}
    lower_cols = {c.strip().lower(): c for c in columns}

    for prop, aliases in RESERVOIR_PROP_ALIASES.items():
        for alias in aliases:
            if alias.lower() in lower_cols:
                mapping[prop] = lower_cols[alias.lower()]
                break
    return mapping


@router.post("/reservoir-properties/upload")
async def upload_reservoir_properties(
    file: UploadFile = File(...),
    project_id: str = Form(...),
    execute: bool = Form(False),
    column_mapping: str | None = Form(None),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Import reservoir / field properties from CSV into a project."""
    import pandas as pd

    # Validate project
    try:
        project_uuid = uuid.UUID(project_id)
    except ValueError:
        raise ValidationException("Invalid project_id format", field="project_id")

    proj_result = await db.execute(
        select(Project).where(
            Project.id == project_uuid,
            Project.team_id == current_user.team_id,
        )
    )
    project = proj_result.scalar_one_or_none()
    if not project:
        raise ValidationException("Project not found", field="project_id")

    # Parse file
    content = await file.read()
    filename = (file.filename or "unknown").lower()

    if filename.endswith(".csv"):
        file_type = "csv"
        columns, preview = parse_csv(content)
    elif filename.endswith((".xlsx", ".xls")):
        file_type = "xlsx"
        columns, preview = parse_excel(content)
    else:
        raise ValidationException("Unsupported file type. Use CSV or Excel.", field="file")

    suggested_mapping = _auto_detect_reservoir_columns(columns)

    # Preview mode
    if not execute:
        return success_response({
            "file_name": filename,
            "file_type": file_type,
            "file_size": len(content),
            "columns": columns,
            "preview": preview,
            "suggested_mapping": suggested_mapping,
        })

    # Execute mode — parse mapping
    if column_mapping:
        try:
            raw_mapping = json.loads(column_mapping)
            if not isinstance(raw_mapping, dict):
                raise ValueError("column_mapping must be a JSON object")
        except (json.JSONDecodeError, ValueError):
            raise ValidationException("Invalid column_mapping JSON", field="column_mapping")

        # Normalise: resolve aliases to canonical property names
        mapping: dict[str, str] = {}
        for prop, aliases in RESERVOIR_PROP_ALIASES.items():
            for key in [prop] + aliases:
                val = raw_mapping.get(key)
                if isinstance(val, str) and val.strip():
                    mapping[prop] = val
                    break
    else:
        mapping = suggested_mapping

    if not mapping:
        raise ValidationException("No reservoir property columns could be mapped", field="column_mapping")

    # Read first data row
    from io import BytesIO
    if file_type == "csv":
        df = pd.read_csv(BytesIO(content), nrows=5)
    else:
        df = pd.read_excel(BytesIO(content), nrows=5)

    if df.empty:
        raise ValidationException("File contains no data rows")

    row = df.iloc[0]
    updated_fields: dict[str, object] = {}
    errors: list[str] = []

    for prop, csv_col in mapping.items():
        if csv_col not in df.columns:
            errors.append(f"Column '{csv_col}' not found in file")
            continue

        raw_value = row[csv_col]
        if pd.isna(raw_value):
            continue

        raw_str = str(raw_value).strip()
        if _is_placeholder_text(raw_str):
            continue

        try:
            if prop in RESERVOIR_FLOAT_FIELDS:
                updated_fields[prop] = float(raw_str)
            elif prop in RESERVOIR_DATE_FIELDS:
                updated_fields[prop] = pd.to_datetime(raw_str).date()
            else:
                updated_fields[prop] = raw_str
        except (ValueError, TypeError) as exc:
            errors.append(f"Could not parse '{csv_col}' value '{raw_str}': {exc}")

    if not updated_fields:
        raise ValidationException(
            "No valid reservoir properties could be extracted from the file"
        )

    # Apply to project
    for field, value in updated_fields.items():
        setattr(project, field, value)

    try:
        await db.flush()
        await db.refresh(project)
    except SQLAlchemyError as exc:
        raise ValidationException(f"Database error: {exc}")

    return success_response({
        "file_name": filename,
        "project_id": str(project.id),
        "project_name": project.name,
        "properties_updated": len(updated_fields),
        "fields": list(updated_fields.keys()),
        "errors": errors,
    })
