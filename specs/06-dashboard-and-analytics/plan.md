# Technical Plan: F06 — Dashboard, Analytics & Interactive Map

**Feature ID:** `06-dashboard-and-analytics`  
**Status:** Draft — Pending Final Product Owner Approval  
**Specification:** [spec.md](./spec.md)

---

## 1. Architecture Summary

**No database migration is required.** All needed tables, coordinate columns (`water_points.latitude` / `longitude` with `water_points_coords_pair` CHECK), complaint timestamps (`created_at`, `resolved_at`, `verified_at`), status/category constraints, and Manager RLS policies (`private.is_manager()`) are already live from `20261225000002_f02_to_f06_operations.sql`.

**No new npm dependencies are required.** Existing packages cover everything:
- `leaflet` `^1.9.4` + `@types/leaflet` `^1.9.23` (CSS already imported in `src/app/globals.css`)
- `recharts` `^3.11.3`
- `lucide-react` `^1.96.0`
- `zod` `^4.6.7`

### Key Design Decisions
1. **Fix `avgRepairHours` timestamp bug:** Replace the existing `verified_at - created_at` calculation with `resolved_at - created_at` in a pure, unit-tested domain module (`src/lib/domain/analytics.ts`).
2. **Server-side privacy-safe aggregation:** Add `getManagerAnalyticsData()` in `src/lib/queries/analytics.ts` (`import "server-only"`) querying **only minimal non-PII columns** under Manager RLS:
   - `water_points`: `id, code, name, area, address, latitude, longitude, status`
   - `complaints`: `id, water_point_id, category, status, priority, assigned_technician_id, created_at, resolved_at, verified_at` *(omits `description`, `resolution_notes`, `rejection_reason`, `reference_code`)*
   - `profiles`: `id, full_name` where `role = 'technician'`
   Compute all KPIs, chart datasets, **all-time** complaint counts per water point, **live** Current Active Workload, and filter options **on the server** using URL search params (`?range=&area=&category=&status=&priority=&tech=`) and pass only compact typed summary objects to the client component:
   - Complaint KPIs & status/category/area charts filter by `created_at` within the UTC date range.
   - **Verified Completion Trend** filters independently by `verified_at` within the same UTC date range and buckets by UTC calendar date (`YYYY-MM-DD`).
   - **Current Active Workload** (overall & per technician) and **Map popup complaint counts** are computed across all complaints independent of the dashboard date filter (map popups independent of date/category filters).
   *(Scale note: for deployments exceeding ~10,000 complaints, replace the minimal projection with a `private.is_manager()`-guarded PostgreSQL aggregation RPC.)*
3. **Reusable pure analytics engine (`src/lib/domain/analytics.ts`):** Zero React/Next/Supabase imports so Vitest can test every metric, edge case, invalid duration, invalid coordinate, empty state, and filter rule directly.
4. **Upgrade existing Leaflet map (`src/components/maps/water-points-leaflet-map.tsx`):**
   - Validate coordinates strictly (`Number.isFinite`, `lat ∈ [-90, 90]`, `lng ∈ [-180, 180]`).
   - Accept optional `complaintCounts?: Record<string, number>` representing **total all-time complaints** per site (independent of dashboard date/category filters).
   - Include actual `address` alongside `code`, `name`, `area`, `status`, clearly labeled `Total complaints: N`, and `/manager/water-points/[id]` link (all escaped with `escapeHtml()`).
   - Add **Operational status** and **Area** filter toolbar (plus Reset) via a wrapper `src/components/maps/water-points-map.tsx` so both `/manager` and `/manager/analytics` get interactive filtering cleanly.
   - Ensure dynamic client import (`ssr: false`) and clean Leaflet teardown on unmount/filter changes.
5. **Progressive-enhancement coordinate picker (`WaterPointLocationPicker` — Approved Task T07):**
   - Opt-in click-to-pin Leaflet picker inside `WaterPointForm`.
   - When editing an existing water point with valid saved coordinates, initialize the picker/pin at those exact saved coordinates.
   - Clicking the map immediately updates the controlled `latitude` / `longitude` inputs; manual edits to `latitude` / `longitude` immediately move/update (or clear) the pin.
   - Opening the picker or editing a record never silently saves, sets default coordinates, or overwrites existing values; coordinates persist **only** when the Manager submits the form.
6. **Clean URL-driven filter toolbar (`AnalyticsFilters`):**
   - Updates query params on `/manager/analytics` via `router.replace` so filters are shareable, server-computed, bookmarkable, and have a one-click **Reset Filters** button.
   - Display a subtle caption explaining: Water Point inventory, Current Active Workload, and Map total complaint counts reflect live/all-time data; complaint KPIs/distributions filter by `created_at` (UTC); Verified Completion Trend filters by `verified_at` (UTC).
7. **Loading skeleton (`src/app/(protected)/manager/analytics/loading.tsx`):**
   - Responsive skeleton cards/chart/map placeholders matching Paani Alert's limestone/navy/teal styling.

---

## 2. Exact Files to Create or Modify

### Create
| File | Responsibility |
|---|---|
| `src/lib/domain/analytics.ts` | Pure, unit-tested functions: `isValidCoordinates`, `filterAnalyticsComplaints`, `computeAnalyticsSummary`, `filterMapWaterPoints`, `parseAnalyticsFilters`. |
| `src/lib/queries/analytics.ts` | `server-only` minimal-column Supabase queries under Manager RLS + all-time complaint-count-per-water-point map (`getManagerAnalyticsData`). |
| `src/components/analytics/analytics-filters.tsx` | Client toolbar updating URL search params (`range`, `area`, `category`, `status`, `priority`, `tech`) with Reset Filters button and UTC date-semantics caption. |
| `src/components/water-points/water-point-location-picker.tsx` | Dynamic Leaflet (`ssr: false`) opt-in click-to-pin coordinate picker bidirectionally synced with manual latitude/longitude inputs; initializes at saved coordinates on edit and never saves until form submit (T07). |
| `src/app/(protected)/manager/analytics/loading.tsx` | Skeleton loading state for `/manager/analytics`. |
| `tests/unit/analytics.test.ts` | Comprehensive unit tests for KPIs, `resolved_at` duration math, `created_at` vs `verified_at` date filter semantics (UTC), live vs filtered technician workload, all 8 statuses, 7 categories, areas, coordinate validation, all-time map complaint counts, and empty states. |

### Modify
| File | Change |
|---|---|
| `src/components/analytics/analytics-dashboard-client.tsx` | Refactor to render precomputed server summary: 8 overview cards (separate water-point inventory vs. complaint metrics), 8-status bar chart, 7-category chart, clearly separated **Current Active Workload** (live) vs. filtered **Technician Breakdown** chart, area chart, `verified_at`-filtered completion trend chart, interactive filtered `WaterPointsMap` (with all-time total complaint counts), and clear empty states. |
| `src/app/(protected)/manager/analytics/page.tsx` | Read & validate `searchParams`, call `requireManager()` + `getManagerAnalyticsData()`, compute summary server-side via `computeAnalyticsSummary()`, pass compact typed props to `AnalyticsDashboardClient`. |
| `src/components/maps/water-points-map.tsx` | Accept `complaintCounts` & `showFilters`; provide clean Status + Area filter controls and Reset button around the dynamic Leaflet map. |
| `src/components/maps/water-points-leaflet-map.tsx` | Validate coordinate bounds strictly, include `address` + clearly labeled all-time `Total complaints` in escaped popups, handle empty filtered state cleanly, preserve legend and tile-error fallback. |
| `src/app/(protected)/manager/page.tsx` | Pass real all-time `complaintCounts` per water point and `showFilters` into `WaterPointsMap` so the Overview map matches `/manager/analytics`. |
| `src/components/water-points/water-point-form.tsx` | Integrate `WaterPointLocationPicker` with bidirectional sync alongside existing manual latitude/longitude inputs (T07). |
| `README.md` | Brief update noting F06 Analytics & Interactive Map routes/capabilities after completion. |

---

## 3. Security & Privacy Verification Plan
- `requireManager()` protects both `/manager` and `/manager/analytics`.
- `getManagerAnalyticsData()` selects zero citizen descriptions, notes, tracking hashes, or evidence paths.
- Leaflet popup HTML escapes every dynamic string (`escapeHtml`) and includes `encodeURIComponent(wp.id)` in links.
- No `SUPABASE_SERVICE_ROLE_KEY` usage anywhere in F06.
- Existing F01–F05 RLS policies and RPCs remain untouched.

---

## 4. Database Migration Proposal
**No migration required.** Existing `public.water_points` already includes nullable `latitude` / `longitude` with range and pairing constraints (`water_points_coords_pair`). Existing `public.complaints` already includes `created_at`, `resolved_at`, `verified_at`, `status`, `category`, `priority`, and `assigned_technician_id`.

*(Optional future enhancement at scale: a `private.is_manager()`-guarded SQL aggregation RPC if complaint counts grow large enough that projecting minimal columns becomes slow.)*
