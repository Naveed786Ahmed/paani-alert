# Implementation Tasks: F06 — Dashboard, Analytics & Interactive Map

**Feature ID:** `06-dashboard-and-analytics`  
**Status:** Pending Final Product Owner Approval (Do NOT implement yet)  
**References:** [spec.md](./spec.md) · [plan.md](./plan.md)

---

### Phase 1: Pure Analytics Engine & Tests (TDD)
- [x] **T01:** Write `tests/unit/analytics.test.ts` covering:
  - All 8 overview KPIs (Water Point inventory distinct from date-filtered complaints; `resolved` separate from `verified_closed`).
  - `avgRepairHours` using `created_at → resolved_at` ONLY (verifying `verified_at` is ignored, open/null/negative durations excluded).
  - Date filter semantics (UTC): complaint KPIs/status/category/area use `created_at`; Verified Completion Trend uses `verified_at`.
  - Status chart includes all 8 lifecycle statuses (including zeros).
  - Category distribution across all 7 categories.
  - Area grouping using only real `water_points.area`.
  - **Current Active Workload** ignores date filter; filtered technician breakdown reflects selected filters (`active`, `resolved`, `verified_closed`, `total`).
  - Map complaint counts represent all-time totals independent of dashboard date/category filters.
  - Date range, category, status, area, priority, technician filters & invalid search-param fallback.
  - Map coordinate validation (valid bounds pass; null/NaN/out-of-range excluded) and status/area marker filtering.
  - Empty database state handling.
- [x] **T02:** Implement `src/lib/domain/analytics.ts` until all unit tests pass.

### Phase 2: Server-Side Privacy-Safe Data Fetching
- [x] **T03:** Create `src/lib/queries/analytics.ts` (`import "server-only"`) projecting only non-PII columns under Manager RLS (no `description`, `resolution_notes`, `rejection_reason`, tokens, or evidence paths), returning water points, minimal complaint rows, technicians, and **all-time** complaint counts per water point.
- [x] **T04:** Add `src/app/(protected)/manager/analytics/loading.tsx` skeleton loader.

### Phase 3: Interactive Map Upgrade
- [x] **T05:** Update `src/components/maps/water-points-leaflet-map.tsx`: strict coordinate bounds check, actual `address` + clearly labeled all-time `Total complaints` in XSS-escaped popup, clear empty filtered message, legend covering all 4 statuses, unmapped site count, and tile-error fallback.
- [x] **T06:** Update `src/components/maps/water-points-map.tsx` with Status + Area filter controls and Reset button (reused on both `/manager` and `/manager/analytics`).
- [x] **T07:** Create `src/components/water-points/water-point-location-picker.tsx` and integrate it into `src/components/water-points/water-point-form.tsx`: initialize at saved coordinates on edit, map click updates manual inputs, manual input edits sync back to the picker, opening/editing never silently saves or overwrites coordinates, and values persist only on explicit form submit.

### Phase 4: Manager Dashboard & Analytics UI
- [x] **T08:** Create `src/components/analytics/analytics-filters.tsx` (URL search-param driven toolbar with Reset Filters and explicit UTC date-semantics caption).
- [x] **T09:** Refactor `src/components/analytics/analytics-dashboard-client.tsx` to render precomputed server summary: 8 overview cards, 8-status chart, 7-category chart, clearly separated **Current Active Workload** (live) vs. filtered **Technician Breakdown**, area chart, `verified_at`-filtered completion trend, and filtered interactive `WaterPointsMap`.
- [x] **T10:** Update `src/app/(protected)/manager/analytics/page.tsx` to parse/validate `searchParams`, call `requireManager()` + `getManagerAnalyticsData()` + `computeAnalyticsSummary()`, and pass compact summary props.
- [x] **T11:** Update `src/app/(protected)/manager/page.tsx` to pass real all-time `complaintCounts` per water point and `showFilters` into `WaterPointsMap`.

### Phase 5: Verification & Documentation
- [x] **T12:** Verified authorization protection: unauthenticated requests to `/manager`, `/manager/analytics`, `/manager/analytics?range=7`, `/manager/water-points/new`, and `/technician` all return HTTP `307` redirecting to `/login?next=...` (both via HTTP checks and browser navigation); F01–F05 role-guard tests pass.
- [x] **T13:** Run full `npm test` (13/13 files, 77/77 tests), `npm run typecheck`, `npm run lint`, and `npm run build` (all exit `0`).
- [ ] **T14:** Authenticated browser verification of `/manager`, `/manager/analytics` (desktop & mobile), filters, Reset Filters, charts, empty states, interactive map markers/popups, and `WaterPointLocationPicker` *(unauthenticated redirect protection & `/` verified on `http://localhost:3000`; authenticated Manager UI check awaits Product Owner sign-in in browser pane)*.
- [x] **T15:** Update `README.md` with concise F06 summary and present honest final report. **Stop — do not start F07.**
