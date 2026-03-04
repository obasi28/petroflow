# Lessons Learned

## Patterns & Rules
<!-- After ANY correction from the user, document the pattern here -->
<!-- Format: Date | Context | Mistake | Rule to prevent recurrence -->

## Debugging Insights
<!-- Solutions to recurring problems -->

### 2026-02-25 | asyncpg requires native Python date objects
- **Problem**: Well CSV import failed with `'str' object has no attribute 'toordinal'` on date columns
- **Root Cause**: `transform_well_data()` in `import_service.py` converted dates to ISO strings (`parsed_date.isoformat()`) but asyncpg's binary protocol expects `datetime.date` objects, not strings. The sync driver `psycopg2` auto-coerces strings, but `asyncpg` does not.
- **Fix**: Changed `record[target_field] = parsed_date.isoformat()` → `record[target_field] = parsed_date`
- **Rule**: When using asyncpg, ALWAYS pass native Python types (date, datetime, UUID, etc.) — never pass string representations.

### 2026-02-25 | pg_hba.conf IPv4 vs IPv6 trust mismatch
- **Problem**: `psql -h localhost` prompted for password even though 127.0.0.1 had trust auth
- **Root Cause**: localhost resolves to `::1` (IPv6) first on Windows, and pg_hba.conf had `trust` for `127.0.0.1/32` but `scram-sha-256` for `::1/128`
- **Fix**: Changed `::1/128` to `trust` and reloaded via `SELECT pg_reload_conf()` using IPv4 connection
- **Rule**: When setting pg_hba.conf trust auth, always set BOTH IPv4 and IPv6 localhost entries

### 2026-03-03 | NEVER modify unrelated features during a phase build
- **Problem**: During Phase 3B (Water Influx / Aquifer), changes were made to DCA-related files that completely broke DCA functionality:
  1. `analysis/page.tsx` — Entire multi-well analysis page (batch DCA, well comparison table, production stats) was **gutted and replaced** with a redirect to `/workspace`
  2. `backend/app/models/dca.py` — Added `is_stale: Mapped[bool]` column to SQLAlchemy model **without creating an Alembic migration**
  3. `frontend/src/types/dca.ts` — Added `is_stale: boolean` to TypeScript interface
  4. `frontend/src/app/(dashboard)/wells/[wellId]/dca/page.tsx` — Added stale-analysis warning banner referencing non-existent `is_stale` field
  5. `backend/app/services/production_service.py` — Changed `delete(DCAAnalysis)` to `update(DCAAnalysis).values(is_stale=True)` referencing unmigrated column
- **Impact**: DCA "Fit Model" button returned "unexpected error" (SQLAlchemy tried to SELECT non-existent column). Batch DCA page was completely gone. Production imports would also crash.
- **Root Cause**: Scope creep — adding a "stale analysis" feature (with UI banner) that was never part of Phase 3B requirements, and doing it without a migration.
- **Rules**:
  1. **NEVER touch files outside the current phase's scope** — If building aquifer models, don't modify DCA models/pages/services
  2. **NEVER add SQLAlchemy model columns without a corresponding Alembic migration** — The DB won't have the column, and ALL queries on that table will break
  3. **NEVER replace working pages with redirects** unless explicitly requested — The analysis page had a full working batch DCA feature
  4. **Verify existing features still work** after making cross-cutting changes — Run a quick smoke test of pages that might be affected
  5. **If a feature idea comes up during another phase, note it in todo.md for later** — Don't implement it inline

### 2026-03-03 | .env.local port mismatch breaks frontend-backend connectivity
- **Problem**: User reported "backend not connected" after starting both servers
- **Root Cause**: `frontend/.env.local` had `NEXT_PUBLIC_API_URL=http://localhost:8001` but backend runs on port 8000. The Next.js rewrite in `next.config.ts` uses this env var to determine the proxy destination.
- **Fix**: Changed port 8001 → 8000 in `.env.local` and restarted frontend
- **Rule**: Always verify `.env.local` / `.env` port numbers match the actual running services before debugging connectivity issues

### 2026-03-03 | FastAPI route ordering: fixed routes MUST precede parameterized routes
- **Problem**: PVT studies wouldn't import to Material Balance — the "Import PVT" dropdown showed no studies
- **Root Cause**: In `backend/app/api/v1/endpoints/pvt.py`, the route `GET /wells/{well_id}/pvt/{study_id}` was defined BEFORE `GET /wells/{well_id}/pvt/available`. FastAPI matches routes in definition order, so `/pvt/available` was captured by `/{study_id}` (treating "available" as a UUID, which fails silently).
- **Fix**: Moved `/pvt/available` endpoint definition BEFORE `/{study_id}` in the file
- **Rule**: **ALWAYS define fixed-path routes BEFORE parameterized routes** in FastAPI. If you have `/pvt/available` and `/pvt/{id}`, the fixed one must come first. This applies to any framework that does ordered routing (FastAPI, Express, Flask).

### 2026-03-03 | Controlled input with parsing: never parse comma-separated values on every keystroke
- **Problem**: Sensitivity analysis values input didn't allow typing commas — each comma was immediately stripped
- **Root Cause**: The Input component used `value={sp.values.join(", ")}` and parsed on every `onChange`. When user types "2000,", `parseFloat(",")` → NaN → filtered out → display reverts to "2000", eating the comma.
- **Fix**: Use local `useState` for the raw text string, only parse to numbers on `onBlur` or Enter key
- **Rule**: **For inputs that require parsing/transformation, use local string state and commit on blur** — never transform the display value on every keystroke.

### 2026-03-03 | Batch DCA should auto-select best model per well
- **Problem**: Batch DCA only ran one model type (user-selected), defaulting to exponential for all wells
- **Root Cause**: Backend endpoint used `fitter.fit(t, q, model_type)` with a single model. The `auto_fit()` method (which tries all 6 models ranked by AIC) already existed but wasn't used by batch.
- **Fix**: Added "auto" as `model_type` option. When "auto", uses `fitter.auto_fit(t, q)` and picks `all_fits[0]` (best by AIC). Frontend defaults to "Auto (Best Fit)".
- **Rule**: **When an auto-selection capability exists in the engine, surface it in batch/project-level workflows** — don't force manual model selection for multi-well operations.

### 2026-03-03 | PVT auto-save needed for seamless MB import workflow
- **Problem**: User ran PVT calculation but "No PVT studies available" appeared in Material Balance import dropdown
- **Root Cause**: PVT calculation (`POST /pvt/calculate`) is stateless — it returns results but doesn't save to DB. The user had to manually click "Save Study" + enter a name before the study would appear in the MB import. This extra step was not intuitive.
- **Fix**: Auto-save PVT calculation on every "Calculate PVT" click with a default name like `PVT 3/3/2026 API 35°`. Also fixed query cache invalidation — save/delete hooks now invalidate both `["pvt", wellId]` and `["pvt", "available", wellId]` query keys so MB page picks up changes immediately.
- **Rule**: **When feature A produces data that feature B consumes, auto-persist on compute** — don't rely on users to manually save intermediate results between tightly coupled workflows (PVT → MB, DCA → Economics, etc.)

### 2026-03-03 | PERSISTING: PVT save may still fail silently in browser
- **Problem**: After adding auto-save, user reports PVT still doesn't appear in MB import
- **Status**: UNRESOLVED — code review shows save flow is correct but couldn't reproduce via curl (auth token needed). Possible causes:
  1. Auto-save mutation fires but fails silently (no error toast shown for auto-save)
  2. Query cache invalidation race condition — MB page fetched before save completed
  3. Team/user mismatch between PVT save and MB query
- **Next Steps**: Add error handling to auto-save (`onError` toast), check browser Network tab for actual HTTP requests, verify team_id consistency

## Architecture Decisions
<!-- Key decisions and their rationale -->
