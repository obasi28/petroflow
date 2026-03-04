# PetroFlow Task Tracker

## Completed
- [x] Merge Codex branch work into main development branch
- [x] Create CLAUDE.md with workflow orchestration instructions
- [x] Set up task management structure (todo.md, lessons.md)
- [x] Integrate user-provided skills (Impeccable Style) into the codebase
- [x] Fix well CSV import (wells not appearing after "successful" import)
- [x] Promote Projects above Wells in navigation hierarchy
- [x] Enrich project list cards with well/DCA count badges
- [x] Add project-scoped well import and creation flow
- [x] Backend: batch project summaries endpoint
- [x] Backend: accept project_id in well import, improve error logging

- [x] Fix well edit - create edit page, wire up Edit button and table action
- [x] Add Multi-Well Analysis page with well selection and comparison
- [x] Enhance well dashboard cards - show well metadata + expanded production stats
- [x] Enhance general dashboard - client-side KPIs, basin/status distributions
- [x] Build Analysis Workspace with automated DCA, PVT, production multi-well analysis

- [x] Enhance Project model with 22 reservoir/field properties (rock, fluid, volumetrics)
- [x] Create full project creation form (5-section: info, classification, rock, fluid, volumetrics)
- [x] Add Reservoir Properties tab to project detail page
- [x] Create project edit page with pre-populated reservoir properties
- [x] Build reservoir properties CSV import endpoint + wizard
- [x] Generate realistic test data: 7 wells metadata, 534 production records, reservoir properties
- [x] Replace project creation dialog with full-page form at /projects/new

- [x] Phase 3A: Documentation refresh (CLAUDE.md, scratchpad.md, plan.md)
- [x] Phase 3A: Fix DCA is_stale bug (flag instead of delete, 4 files)
- [x] Phase 3A: Build Volumetrics engine (deterministic OOIP/OGIP + Monte Carlo LHS + crosscheck)
- [x] Phase 3A: Create Volumetrics DB model + API (7 endpoints)
- [x] Phase 3A: Build Volumetrics frontend (page + 6 components + store + hook + types)
- [x] Phase 3A: Redirect /analysis → /workspace
- [x] Phase 3A: Verify frontend build — ZERO errors

- [x] Phase 3B: Build Water Influx engine (Fetkovich, Carter-Tracy, VEH, Pot)
- [x] Phase 3B: Build dimensionless functions (WeD, pD, pD', compute_tD)
- [x] Phase 3B: Integrate aquifer into Material Balance TankModel
- [x] Phase 3B: Extend MB API with aquifer config
- [x] Phase 3B: Enhance MB frontend with aquifer panel + chart
- [x] Phase 3B: Verify frontend build — ZERO errors

- [x] Hybrid PVT/MB: Add project_id FK + Alembic migration for PVT and MB tables
- [x] Hybrid PVT/MB: PVT → MB data import (Import PVT button in MB input form)
- [x] Hybrid PVT/MB: CSV upload for pressure history
- [x] Hybrid PVT/MB: Auto-populate MB params from project reservoir properties
- [x] Hybrid PVT/MB: Project-level MB summary with aggregate KPIs
- [x] Hybrid PVT/MB: Verify frontend + backend builds — ZERO errors

## Backlog
- [ ] Phase 3C: Build IPR engine (Vogel, Fetkovich, Jones, Composite)
- [ ] Phase 3C: Build VLP engine (Hagedorn-Brown, Beggs-Brill)
- [ ] Phase 3C: Build Nodal Analysis orchestrator + sensitivity
- [ ] Phase 3C: Nodal model + API + frontend
- [ ] Phase 3D: Type Curve engine (dimensionless curves, data prep, matching, FMB)
- [ ] Phase 3D: Type Curve model + API + frontend with drag-to-match

## Review
### Well Import Fix (2026-02-25)
- Root cause: `invalidateQueries` does not await refetch; redirect fires before cache refreshes
- Fix: switched to `refetchQueries` + added "results" step before navigation
- Also added `project_id` form param to backend for project-scoped imports

### Bug Fixes & Dashboard Enhancement (2026-02-26)
- Well Edit: created `/wells/[wellId]/edit` page reusing WellForm with defaultValues
- Well Header: Edit button now links to edit page (was dead button)
- Well Table: Edit action links to `/edit` not `/` (was same as View)
- Multi-Well Analysis: new `/analysis` page with well checkbox selection, comparison table, production/DCA cards
- Navigation: added "Multi-Well Analysis" with BarChart3 icon to sidebar
- Well Stats: expanded from 4 to 12 cards (8 production + 4 metadata), shows useful data even without production records
- Dashboard: added secondary KPI row (projects, basins, horizontal, type), basin & status distributions
- All KPIs use client-side computation from wells array as reliable fallback

### Project Hierarchy (2026-02-25)
- Reordered nav: Dashboard > Projects > Wells
- Project cards now show well count + DCA count badges via batch `/projects/summaries` endpoint
- Project detail page has "Import Wells" and "New Well" action buttons
- New `/projects/[projectId]/import-wells` route for project-scoped import
- `/wells/new?project_id=X` pre-fills project selector

### Analysis Workspace (2026-03-01)
- Replaced `/analysis` with `/workspace` — full multi-well analysis workspace
- Backend: `POST /analysis/batch` endpoint orchestrates DCA auto-fit, PVT calculate, and production fetch across N wells
- Reuses existing DCAFitter, FluidModel engines — zero engine code duplication
- Frontend: drag-and-drop well selection via @dnd-kit/core
- Project ribbon at top for project-scoped filtering
- Analysis type switcher: Decline Curves / PVT / Production
- Multi-well Plotly overlay charts: DCA fit curves, PVT Bo/Rs, production rate lines
- Comparison table adapts columns per analysis type (DCA params/EUR, PVT properties, production stats)
- Auto-analysis: 400ms debounced trigger when wells or settings change
- Well color palette (10 distinct colors) consistent between chips and chart traces
- Zustand workspace store manages canvas state, results, and UI
- 14 new files, 2 modified, build passes with zero errors

### Phase 3A: Volumetrics (2026-03-02)
- **DCA is_stale fix**: Changed `DELETE` to `UPDATE SET is_stale=True` in production_service.py. Added yellow banner to DCA page. 4 files: model, service, TS type, page.
- **Volumetrics engine**: 3 modules in `engine/volumetrics/`:
  - `deterministic.py`: OOIP = 7758×A×h×φ×(1-Sw)/Bo, OGIP, Z-factor form, recovery factors by drive mechanism, sensitivity tornado
  - `probabilistic.py`: Latin Hypercube Sampling (scipy.stats.qmc), Iman-Conover rank correlation, SPE/PRMS P90/P50/P10, histogram+CDF+convergence tracking
  - `crosscheck.py`: Vol vs MB traffic light (green/yellow/red at 20%/40%), Vol vs DCA implied recovery factor validation
- **DB model**: VolumetricAnalysis with hip, p90, p50, p10 scalar columns + JSONB inputs/results
- **API**: 7 endpoints (calculate, monte-carlo, crosscheck, save, list, get, delete)
- **Frontend**: 15 new files total
  - Types, hook (6 React Query mutations/queries), Zustand store (per-well state)
  - Page with mode switcher (Deterministic ↔ Monte Carlo)
  - 6 components: input form, distribution form, result cards, probability chart, tornado chart, crosscheck panel
- `/analysis` page replaced with redirect to `/workspace`
- Build: ZERO errors, volumetrics page at 12.5 kB First Load JS

### Phase 3B: Water Influx (2026-03-02)
- **Aquifer engine**: 5 modules in `engine/aquifer/`:
  - `dimensionless.py`: WeD_infinite (Edwardson polynomial), pD_infinite (exact E1 via scipy.special.exp1), pD_derivative, WeD_finite (exponential approach), compute_tD (uses re not ra)
  - `pot_aquifer.py`: Zero-dimensional tank model, AquiferResult shared dataclass, from_geometry classmethod
  - `fetkovich.py`: Pseudo-steady-state, J = 0.00708*k*h*f/(mu*ln(ra/re)), Wei = ct*Vol*pi/5.615
  - `carter_tracy.py`: Unsteady-state O(N), physical upper bound (We_max), pot fallback for small pD
  - `van_everdingen_hurst.py`: Superposition O(N2), finite/infinite via reD, midpoint pressure drops
- **Key bug fix**: pD_infinite was using log approximation 0.5*(ln(tD)+0.809) which goes negative for tD<0.45. Replaced with exact E1(1/4tD) via scipy.special.exp1 — always positive.
- **Key bug fix**: compute_tD was using aquifer radius (ra) instead of reservoir radius (re). With ra=50000ft, tD was 100x too small, causing Carter-Tracy to diverge.
- **MB integration**: AquiferConfig dataclass, _compute_aquifer() dispatches to 4 models, aquifer overrides water_influx, aquifer plot data in plot_data dict
- **API extension**: AquiferConfigInput schema (model, k, phi, mu_w, ct, re, ra, h, theta, infinite), aquifer_model response field
- **Frontend**: 2 new components (AquiferConfigPanel, AquiferChart), enhanced MB page with:
  - Aquifer model dropdown (None/Pot/Fetkovich/Carter-Tracy/VEH)
  - 8 parameter inputs with units, VEH infinite/finite toggle
  - "Water Influx" chart tab with cumulative We and dual-axis rate/pressure
  - Aquifer model badge in chart header
- Build: ZERO errors, material-balance page at 12.1 kB First Load JS
