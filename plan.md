# PetroFlow Development Plan & Roadmap

> Master roadmap tracking all phases, current progress, and recovery procedures.
> Read this file at the start of every session alongside scratchpad.md.

---

## Master Roadmap

### Phase 1: Foundation + DCA MVP [COMPLETE]

| Module | Status | Key Files |
|--------|--------|-----------|
| Git, Docker, Makefile | DONE | docker-compose.dev.yml, Makefile |
| FastAPI backend + config | DONE | backend/app/main.py, config.py, database.py |
| Models (User, Well, Production, DCA, Project) | DONE | backend/app/models/*.py |
| Schemas (Pydantic validation) | DONE | backend/app/schemas/*.py |
| API endpoints (auth, wells, production, DCA, projects, imports) | DONE | backend/app/api/v1/endpoints/*.py |
| DCA engine (6 models, fitting, forecasting, Monte Carlo) | DONE | backend/app/engine/dca/*.py |
| Services, tasks, middleware | DONE | backend/app/services/*.py |
| Next.js frontend + Tailwind v4 + shadcn/ui | DONE | frontend/ |
| Types, API client, auth, hooks, stores | DONE | frontend/src/types/, lib/, hooks/, stores/ |
| Layout (sidebar, header, breadcrumbs, theme) | DONE | frontend/src/components/layout/ |
| Auth pages (login, register) | DONE | frontend/src/app/(auth)/ |
| Well management (list, create, detail, tabs) | DONE | frontend/src/app/(dashboard)/wells/ |
| Production module (charts, table, import) | DONE | frontend/src/components/production/ |
| DCA workspace (Plotly, controls, Monte Carlo) | DONE | frontend/src/components/dca/ |
| Dashboard + Projects | DONE | frontend/src/app/(dashboard)/dashboard/ |

### Phase 2: Core Reservoir Engineering [COMPLETE]

| Module | Status | Key Files |
|--------|--------|-----------|
| PVT Engine (Standing, VB, correlations) | DONE | backend/app/engine/pvt/ |
| Material Balance (Schilthuis, Havlena-Odeh) | DONE | backend/app/engine/material_balance/ |
| Well Test (Drawdown, Buildup, Derivative) | DONE | backend/app/engine/well_test/ |
| PVT frontend (input, correlations, charts) | DONE | frontend/src/components/pvt/ |
| MB frontend (input, chart, drive panel) | DONE | frontend/src/components/material-balance/ |
| Well Test frontend (input, diagnostics, results) | DONE | frontend/src/components/well-test/ |
| Dashboard KPIs + distributions | DONE | frontend/src/app/(dashboard)/dashboard/ |
| Batch DCA (project-level) | DONE | backend/app/api/v1/endpoints/projects.py |
| Analysis Workspace (drag-and-drop, multi-well) | DONE | frontend/src/app/(dashboard)/workspace/ |
| Reservoir Properties (22-col model, CSV import) | DONE | backend/app/models/project.py, frontend/src/components/projects/ |
| Test Data (7 wells, 534 records) | DONE | test_data/ |

### Phase 3: Advanced Analysis [IN PROGRESS — 3A/3B/3C DONE, bug fixes ongoing]

| Module | Status | Key Files |
|--------|--------|-----------|
| **3A: Volumetrics** | DONE | engine/volumetrics/, components/volumetrics/ |
| Deterministic OOIP/OGIP | DONE | engine/volumetrics/deterministic.py |
| Monte Carlo probabilistic (LHS) | DONE | engine/volumetrics/probabilistic.py |
| MB crosscheck | DONE | engine/volumetrics/crosscheck.py |
| **3B: Water Influx** | DONE | engine/aquifer/ |
| Fetkovich aquifer | DONE | engine/aquifer/fetkovich.py |
| Carter-Tracy | DONE | engine/aquifer/carter_tracy.py |
| Van Everdingen-Hurst | DONE | engine/aquifer/van_everdingen_hurst.py |
| MB integration | DONE | engine/material_balance/tank_model.py |
| **3C: IPR + Nodal Analysis** | DONE | engine/nodal/ (ipr, vlp, solver) |
| Vogel, Fetkovich, Jones, Composite, Standing IPR | DONE | engine/nodal/ipr.py |
| Simplified VLP (gradient + Moody friction) | DONE | engine/nodal/vlp.py |
| Nodal Analysis (IPR∩VLP + sensitivity) | DONE | engine/nodal/solver.py |
| **3D: Type Curves** | NOT STARTED | engine/type_curves/ |
| Fetkovich, Blasingame, AG, NPI type curves | TODO | engine/type_curves/*.py |
| Flowing Material Balance (FMB) | TODO | engine/type_curves/fmb.py |
| Drag-to-match interactive UI | TODO | components/type-curves/ |

### Phase 4: Simulation & Economics [NOT STARTED]

| Module | Description |
|--------|-------------|
| Economics | DCF (NPV, IRR, payout, PI), price decks, OPEX, sensitivity (tornado + spider) |
| Simulation | 1D/2D finite difference (IMPES), Buckley-Leverett, rel perm (Corey, LET) |

### Phase 5: AI/ML & Polish [NOT STARTED]

| Module | Description |
|--------|-------------|
| PINNs | Physics-informed neural networks (PyTorch) |
| LLM Integration | Natural language queries, report generation |
| MCP Server | Expose tools for AI agents |
| Collaboration | WebSocket presence, CRDT editing |
| Reporting | PDF generation (templates) |

---

## Branch Strategy

```
main (default, stable — Phases 1-2 complete)
  |
  +-- feat/phase4-forecasting-economics (CURRENT — building Phase 3 Advanced Analysis)
  |
  +-- feat/phase4-simulation (FUTURE)
  |
  +-- feat/phase5-ai-ml (FUTURE)
```

---

## Critical File Locations

### Backend
| Category | Path |
|----------|------|
| FastAPI entry | backend/app/main.py |
| Config | backend/app/config.py |
| Database | backend/app/database.py |
| Models | backend/app/models/{user,well,production,dca,project,pvt,material_balance,well_test}.py |
| DCA engine | backend/app/engine/dca/*.py |
| PVT engine | backend/app/engine/pvt/*.py |
| MB engine | backend/app/engine/material_balance/*.py |
| Well Test engine | backend/app/engine/well_test/*.py |
| Router | backend/app/api/v1/router.py |

### Frontend
| Category | Path |
|----------|------|
| API client | frontend/src/lib/api-client.ts |
| Auth | frontend/src/lib/auth.ts |
| Types | frontend/src/types/*.ts |
| Hooks | frontend/src/hooks/*.ts |
| Stores | frontend/src/stores/*.ts |
| Well detail layout | frontend/src/app/(dashboard)/wells/[wellId]/layout.tsx |
| Nav config | frontend/src/config/site.ts |
| Plotly wrapper | frontend/src/components/charts/plotly-chart.tsx |

---

## Key Technical Decisions

1. **Tailwind CSS v4** — CSS `@theme` directive, NOT `tailwind.config.ts`
2. **API Proxy** — Next.js `rewrites` in `next.config.ts`, NOT CORS
3. **JWT in localStorage** — Client-side auth guard
4. **Plotly.js dynamic import** — `ssr: false` required
5. **Recharts for dashboards, Plotly for scientific** — Don't mix per page
6. **shadcn/ui new-york style** — Zinc base color
7. **Dark mode default** — ThemeProvider `defaultTheme="dark"`
8. **SPE/PRMS convention** — P90=10th percentile, P10=90th percentile
9. **API response envelope** — ALL responses: `{ status, data, meta, errors }`
10. **asyncpg requires native Python types** — Never pass string dates/UUIDs

---

## Recovery Procedures

### Session Resumption
1. Read `PRD.md`, `plan.md` (this file), `scratchpad.md`, `tasks/todo.md`, `tasks/lessons.md`
2. `git status && git branch && git log --oneline -5`
3. Check current phase progress in this file
4. Resume from last incomplete item

### Build Verification
```bash
cd frontend && npx next build    # Must pass with ZERO errors
cd backend && python -c "from app.main import app; print('OK')"
```

### Common Issues
- **asyncpg date error**: Pass native `datetime.date` objects, not strings
- **pg_hba.conf**: Set BOTH IPv4 and IPv6 localhost to trust
- **Plotly SSR**: Must use `dynamic(() => import(...), { ssr: false })`
- **Empty interface**: Use `type X = Partial<Y>` instead
