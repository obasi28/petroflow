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

## Backlog
<!-- Add planned tasks here -->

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
