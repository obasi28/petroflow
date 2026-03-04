# PetroFlow Development Scratchpad

> Source of truth for what has been built, current state, and where to resume.
> Read this file at the start of every session.

---

## Current State (Last Updated: 2026-03-03)

**Status**: Phase 3C (IPR + Nodal Analysis) COMPLETE. Bug fixes in progress. Moving to Phase 3D: Type Curves.
**Branch**: `feat/phase4-forecasting-economics` (uncommitted changes for Phase 3A-3C + bug fixes)
**Last Commit on main**: `03a5923 feat: project reservoir properties, analysis workspace, and test data`
**GitHub**: https://github.com/obasi28/petroflow
**Local Path**: `C:\Users\eobasi.2NCJQ13\Desktop\Reservoir engineer app`

---

## What's Built (Complete)

### Phase 1: Foundation + DCA MVP
- **Auth**: JWT with team/org, register/login/me/preferences
- **Well Management**: Full CRUD, 30+ fields, pagination, filtering, soft delete
- **Production**: Batch import (CSV/Excel), time-series, statistics, analytics (WOR/GOR/decline), export
- **DCA Engine**: 6 models (Exponential, Hyperbolic, Harmonic, Modified Hyperbolic, SEDM, Duong), auto-fit (all 6 ranked by AIC), Monte Carlo EUR (10K iterations, P10/P50/P90), diagnostics (R2, RMSE, AIC, BIC, DW)
- **Projects**: Full CRUD with reservoir properties (22 fields), CSV import, batch summaries
- **Dashboard**: KPI cards, basin/status distributions, production summary chart
- **Import System**: Single-well production, multi-well metadata, bulk production, reservoir properties

### Phase 2: Core Reservoir Engineering
- **PVT Engine**: Standing, Vasquez-Beggs, Lee-Gonzalez correlations. FluidModel generates tables at multiple pressures. Bo, Rs, Bg, viscosity, Z-factor, compressibility
- **Material Balance**: Schilthuis MBE, Havlena-Odeh straight-line, TankModel orchestrator. Drive mechanism identification (water drive, gas cap, depletion, combination)
- **Well Test**: Drawdown + buildup analysis, pressure derivative, Horner plot. Permeability, skin factor, flow capacity, radius of investigation
- **Batch DCA**: Project-level batch auto-fit across all wells
- **Dashboard KPIs**: Client-side computed, secondary row (projects, basins, horizontal, type)

### Additional Build (Workspace + Reservoir Properties)
- **Analysis Workspace**: Multi-well drag-and-drop canvas (@dnd-kit), auto-debounced batch analysis, Plotly overlays (DCA/PVT/Production), comparison table, Zustand store
- **Reservoir Properties**: 22-column project model (rock, fluid, volumetrics), 5-section creation form, CSV import wizard
- **Test Data**: 7 Permian Basin wells, 534 monthly production records, reservoir properties CSV
- **Settings Page**: Profile editing, unit system, default DCA model, economic limit (team management placeholder)

---

## File Counts

| Category | Count |
|----------|-------|
| Backend Python files | ~110+ |
| Frontend TS/TSX source files | ~100+ |
| shadcn/ui components | 25+ |
| Pages (routes) | 23 |
| Custom components | 91+ |
| React Query hooks | 12 |
| Zustand stores | 7 |
| Database models | 12 |
| API routes | 87+ |
| Computation engines | 7 (DCA, PVT, MB, Well Test, Volumetrics, Aquifer, Nodal) |

---

## Backend Structure

### Models (12)
User, Team, TeamMembership, Account, Project (30+ cols), Well (25+ cols), ProductionRecord, DCAAnalysis, DCAForecastPoint, PVTStudy, MaterialBalanceAnalysis, WellTestAnalysisModel, VolumetricAnalysis, NodalAnalysis

### Engines (7)
- `engine/dca/`: arps, modified_hyp, sedm, duong, fitting, forecasting, monte_carlo, diagnostics
- `engine/pvt/`: fluid_model, correlations, pseudocritical
- `engine/material_balance/`: tank_model (+ AquiferConfig), havlena_odeh, schilthuis
- `engine/well_test/`: analysis, drawdown, buildup, derivative
- `engine/volumetrics/`: deterministic, probabilistic (MC+LHS), crosscheck
- `engine/aquifer/`: dimensionless, pot_aquifer, fetkovich, carter_tracy, van_everdingen_hurst
- `engine/nodal/`: ipr (Vogel, Fetkovich, Jones, Composite, Standing), vlp (simplified gradient), solver (brentq intersection + sensitivity)
- `engine/units/`: converter, constants

### API Endpoints (87+)
auth (6), wells (5), production (6), dca (7), pvt (5), material_balance (5), well_test (5), projects (11), imports (4), dashboard (2), analysis (1), volumetrics (7), nodal (5)

---

## Frontend Structure

### Pages (24)
Dashboard, Settings, Workspace, Analysis (redirect→workspace), Wells (list/new/import/[id]/edit/production/dca/pvt/mb/wt/nodal/volumetrics/import), Projects (list/new/[id]/edit/import-wells/import-production/import-reservoir-properties)

### Key Stores (8)
ui-store, dca-store, pvt-store, well-test-store, material-balance-store, workspace-store, volumetrics-store, nodal-store

---

## Known Issues / Persisting Challenges
1. ~~DCA auto-delete on production update~~ — FIXED: uses `is_stale` flag now
2. ~~Legacy `/analysis` page~~ — FIXED: redirects to `/workspace`
3. **Settings → Team Management** — Placeholder "coming soon"
4. **No tests** — Backend unit tests and frontend component tests needed
5. **PVT → MB import chain** — PERSISTING. Auto-save added on Calculate but user still reports "No PVT studies available" in MB. Needs browser-level debugging (Network tab). Possible issues: silent save failure, query cache race, or team_id mismatch. Route ordering fix confirmed correct.
6. **Nodal sensitivity** — Comma input fix applied (local state + blur-to-commit). End-to-end sensitivity needs re-testing after restart.

---

## Where to Resume

**Current Phase**: Phase 3 — Advanced Analysis (per PRD)
**Sub-Phase**: 3A + 3B + 3C COMPLETE. Starting 3D — Type Curves.

### Phase 3A (COMPLETE): Volumetrics
- Volumetrics engine (deterministic OOIP/OGIP + Monte Carlo LHS + crosscheck)
- DB model + 7 API endpoints + full frontend (tab + 6 components + store + hook)

### Phase 3B (COMPLETE): Water Influx
- Aquifer engine: 5 modules in `engine/aquifer/`
  - `dimensionless.py`: WeD_infinite (Edwardson), pD_infinite (E1 exact), pD_derivative, WeD_finite, compute_tD
  - `pot_aquifer.py`: Zero-dimensional tank model + AquiferResult dataclass
  - `fetkovich.py`: Pseudo-steady-state with J and Wei
  - `carter_tracy.py`: Unsteady-state O(N) with physical bounds
  - `van_everdingen_hurst.py`: Superposition O(N2), finite/infinite
- Integrated into TankModel: AquiferConfig dataclass, _compute_aquifer() method, aquifer plot data
- Extended MB API: AquiferConfigInput schema, aquifer_model response field
- Enhanced MB frontend: AquiferConfigPanel (model selector + 8 params), AquiferChart (We + rate/pressure dual-axis), "Water Influx" chart tab
- Frontend build: ZERO errors

### Phase 3B New Files:
- `backend/app/engine/aquifer/`: `__init__.py`, `dimensionless.py`, `pot_aquifer.py`, `fetkovich.py`, `carter_tracy.py`, `van_everdingen_hurst.py`
- `frontend/src/components/material-balance/aquifer-config-panel.tsx`
- `frontend/src/components/material-balance/aquifer-chart.tsx`

### Phase 3B Modified Files:
- `backend/app/engine/material_balance/tank_model.py` — AquiferConfig + _compute_aquifer()
- `backend/app/engine/material_balance/__init__.py` — export AquiferConfig
- `backend/app/schemas/material_balance.py` — AquiferConfigInput + aquifer_model field
- `backend/app/api/v1/endpoints/material_balance.py` — wire aquifer to calculate endpoint
- `frontend/src/types/material-balance.ts` — AquiferConfigInput, AquiferPlotData, AQUIFER_MODELS, DEFAULT_AQUIFER_CONFIG
- `frontend/src/stores/material-balance-store.ts` — aquiferConfig state + setAquiferConfig
- `frontend/src/app/(dashboard)/wells/[wellId]/material-balance/page.tsx` — aquifer panel + chart tab

### Hybrid PVT/MB Restructuring (COMPLETE): Project-Level Scoping
- **Research**: PVT and MB are reservoir-level (project-level) analyses, not well-level
- **Backend**: Added `project_id` nullable FK to `pvt_studies` and `material_balance_analyses` tables
- **Migration**: `20260303_0007_pvt_mb_project_id.py` adds columns, FK constraints, indexes
- **PVT endpoints**: Auto-link project on save, `GET /wells/{well_id}/pvt/available` (same well + project), `GET /projects/{project_id}/pvt`
- **MB endpoints**: Auto-link project on save, project-level calculate/list/save
- **PVT → MB Import**: "Import PVT" button in MB input form lists available PVT studies, maps Bo/Bg/Rs table to MB pvt_data
- **CSV Upload**: Pressure history CSV upload with flexible column mapping (handles multiple naming conventions)
- **Auto-populate**: MB reservoir params (Pi, Boi, Rsi, Swi, Cf) auto-filled from project properties when well belongs to a project
- **Project MB summary**: Aggregate KPIs (Total OOIP, wells analyzed, drive mechanisms) above per-well table
- **New files**: `backend/alembic/versions/20260303_0007_pvt_mb_project_id.py`
- **Modified files**: pvt.py model/schema/endpoint, material_balance.py model/schema/endpoint, material-balance-input-form.tsx, material-balance-store.ts, MB page, project detail page, types, hooks

### Phase 3C (COMPLETE): IPR + Nodal Analysis
- **IPR Engine**: 5 models — Vogel, Fetkovich (multi-point), Jones (non-Darcy), Composite (linear+Vogel), Standing (FE correction)
- **VLP Engine**: Simplified gradient model (avg density + Swamee-Jain friction)
- **Nodal Solver**: IPR-VLP intersection via scipy.optimize.brentq, sensitivity analysis (sweep one param at a time)
- **DB Model**: `nodal_analyses` table (JSONB inputs/results + scalar q_op, pwf_op, aof, j_index)
- **API Endpoints**: 5 routes (analyze, save, list, get, delete)
- **Migration**: `20260303_0008_nodal_analyses.py`
- **Frontend**: Full page with 3-column layout (IPR+VLP forms | Plotly chart | Results KPIs)
  - 6 components: IPR form (dynamic per model), VLP form, Chart (nodal/IPR/sensitivity views), Results panel, Sensitivity config, Test points table
  - Zustand store, React Query hooks, TypeScript types
- **Tab**: "Nodal Analysis" added to well detail layout (between Well Test and Volumetrics)
- **Build**: ZERO errors

### Phase 3C New Files (17):
- `backend/app/engine/nodal/`: `__init__.py`, `ipr.py`, `vlp.py`, `solver.py`
- `backend/app/models/nodal.py`
- `backend/app/schemas/nodal.py`
- `backend/app/api/v1/endpoints/nodal.py`
- `backend/alembic/versions/20260303_0008_nodal_analyses.py`
- `frontend/src/types/nodal.ts`
- `frontend/src/hooks/use-nodal.ts`
- `frontend/src/stores/nodal-store.ts`
- `frontend/src/components/nodal/`: `nodal-ipr-form.tsx`, `nodal-vlp-form.tsx`, `nodal-chart.tsx`, `nodal-results-panel.tsx`, `nodal-sensitivity-config.tsx`, `nodal-test-points-table.tsx`
- `frontend/src/app/(dashboard)/wells/[wellId]/nodal/page.tsx`

### Phase 3C Modified Files (3):
- `backend/app/models/__init__.py` — added NodalAnalysis import
- `backend/app/api/v1/router.py` — added nodal router
- `frontend/src/app/(dashboard)/wells/[wellId]/layout.tsx` — added "Nodal Analysis" tab

### Bug Fixes Applied (2026-03-03):
- **PVT route ordering**: `/pvt/available` moved before `/{study_id}` in pvt.py
- **PVT auto-save**: Calculate now auto-saves with default name for seamless MB import
- **PVT cache invalidation**: Save/delete hooks invalidate `["pvt", "available", wellId]`
- **Sensitivity comma input**: Rewritten with local string state + blur-to-commit
- **Sensitivity validation**: `handleCalculate` filters params with < 2 values
- **Batch DCA auto-select**: "Auto (Best Fit)" option uses `auto_fit()` (tries all 6 models, picks best by AIC)
- **Reservoir EUR summary**: P10/P50/P90/Total EUR cards above batch DCA table (SPE/PRMS convention)
- **Nodal migration**: `20260303_0008` applied to database
- **MB import message**: Updated to point users to PVT tab

### Persisting Challenges (to debug next session):
1. **PVT → MB import**: User still sees "No PVT studies available" after calculating PVT. Auto-save was added but needs browser-level debugging to confirm HTTP requests are succeeding. Check Network tab for `POST /wells/{id}/pvt` and `GET /wells/{id}/pvt/available`.
2. **Nodal sensitivity**: Needs re-testing after all fixes applied.

### Remaining Phase 3:
- 3D: Type Curves (Fetkovich, Blasingame, AG, NPI, FMB) with drag-to-match

---

## Quick Commands

```bash
cd "C:/Users/eobasi.2NCJQ13/Desktop/Reservoir engineer app"
cd frontend && npx next build          # Verify build
cd frontend && npm run dev             # Dev server
cd backend && uvicorn app.main:app --reload --port 8000
docker-compose -f docker-compose.dev.yml up -d
git status && git log --oneline -5
```
