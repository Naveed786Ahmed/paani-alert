# Feature Specification: F06 — Dashboard, Analytics & Interactive Map

**Feature ID:** `06-dashboard-and-analytics`  
**Status:** Draft — Pending Final Product Owner Approval  
**Priority:** MVP (Final Core Feature)  
**Source Documents:** [client-brief.md](../../client-brief.md), [TECH-REQUIREMENTS.md](../../TECH-REQUIREMENTS.md), [AGENTS.md](../../AGENTS.md)

---

## 1. Feature Purpose and Scope

Deliver a data-driven, Manager-only operational dashboard and analytics workspace with an interactive geographical map of registered water points. Every metric, chart, table, and map marker must come strictly from live Supabase database records—never mock data, hardcoded statistics, fabricated coordinates, or placeholder visualizations.

### 1.1 In Scope
- **Overview Metric Cards:** 8 real database-backed KPIs clearly separating Water Point inventory from date-filtered complaint metrics.
- **Complaint Lifecycle & Category Analytics:** Status breakdown across all 8 database-supported statuses and distribution across all 7 fault categories.
- **Maintenance Performance:** Average repair duration using `created_at → resolved_at` (never `verified_at`), resolved count, verified/closed count, **live** Current Active Workload (independent of date filter), and clearly separated filtered technician breakdown.
- **Area-Wise Analytics:** Complaint distribution grouped strictly by `water_points.area`.
- **Dashboard Filters:** Date range, complaint category, complaint status, area, priority, and technician (with clear Reset Filters action and explicit UTC date-semantics note).
- **Interactive Water Point Map (Leaflet + OpenStreetMap):** Shared on both `/manager` and `/manager/analytics`, showing only water points with valid stored coordinates, distinct status markers, popups with operational info + **total all-time** complaint count + site link, legend, zoom/pan, empty state, and status + area filtering.
- **Privacy & Server-Side Aggregation:** Compute aggregations server-side from minimal non-PII column projections (never send citizen complaint descriptions, internal notes, rejection reasons, tracking tokens, or evidence paths to analytics clients).
- **Water Point Map Picker (Approved Task T07):** Progressive-enhancement click-to-pin Leaflet picker inside the existing Manager Water Point create/edit form (`WaterPointForm`), bidirectionally synced with manual coordinate inputs, allowing sites to remain without coordinates.

### 1.2 Explicitly Out of Scope
- Rebuilding F01 authentication, F02 water-point CRUD/QR, F03 citizen reporting/tracking, F04 maintenance ops, or F05 verification/audit trail.
- Geocoding addresses automatically or inventing default/random coordinates.
- SLAs, "overdue" thresholds, predictive maintenance, IoT sensors, or AI fault diagnosis.
- Fake activity feeds, demo complaints, or third-party paid mapping/analytics services.
- Modifying previously applied migrations or weakening RLS.

---

## 2. User Stories

1. **As a Manager**, I want to see accurate totals for water points and complaints broken down by status (`Submitted`, `Under Review`, `Assigned`, `In Progress`, `Resolved`, `Verified / Closed`, `Reopened`, `Rejected`) so I understand operational backlog at a glance.
2. **As a Manager**, I want to analyze complaints by category, area, and date range so I can spot recurring maintenance problems and reset filters easily.
3. **As a Manager**, I want to see **Current Active Workload** independently of historical date filters alongside a clearly labeled filtered technician breakdown and average repair duration (`created_at → resolved_at`) without conflating technician resolution with manager verification.
4. **As a Manager**, I want to view registered water points with valid coordinates on an interactive map, filter markers by status and area, and click a marker to see site identity, address, status, total all-time complaint count, and a link to its detail page.
5. **As a Manager**, I want water points without GPS coordinates to be counted honestly rather than hidden or placed at guessed locations.
6. **As a Technician or Citizen**, I must be completely blocked from accessing Manager analytics or aggregate operational data.

---

## 3. Verified Database Fields (No Schema Migration Required)

Confirmed directly in `supabase/migrations/20261225000002_f02_to_f06_operations.sql`:

| Table | Verified Columns Used by F06 | Notes |
|---|---|---|
| `public.water_points` | `id`, `code`, `name`, `area`, `address`, `latitude` (`double precision`, nullable, `-90..90`), `longitude` (`double precision`, nullable, `-180..180`), `status` (`operational`, `under_maintenance`, `non_operational`, `unknown`), `created_at` | `water_points_coords_pair` CHECK ensures both lat & lng are NULL or both present. **Already exists — no migration needed.** |
| `public.complaints` | `id`, `water_point_id`, `category`, `status`, `priority`, `assigned_technician_id`, `created_at`, `resolved_at`, `verified_at` | All 8 lifecycle statuses and 7 categories enforced by DB CHECK constraints. |
| `public.profiles` | `id`, `full_name`, `role` | Filtered to `role = 'technician'` under Manager RLS (`private.is_manager()`). |
| `public.activity_logs` | *(Not required for F06 metrics)* | Remains append-only and owned by F05. |

> **Privacy note:** F06 queries **never** select `complaints.description`, `resolution_notes`, `rejection_reason`, `complaint_tracking_tokens`, `complaint_updates`, or `complaint_evidence`.

---

## 4. Metric Calculation Rules

### 4.1 Water Point Inventory KPIs *(Always reflect full registered inventory, NOT date-filtered)*
- **Total Water Points:** Count of all `public.water_points` rows.
- **Operational Water Points:** Count where `status = 'operational'`.
- **Non-Operational Water Points:** Count where `status = 'non_operational'`. *(Note: `under_maintenance` and `unknown` are also displayed in map legend / water point page meta so totals reconcile cleanly.)*

### 4.2 Complaint KPIs *(Filtered by `created_at` date range, area, category, status, priority, technician)*
- **Total Complaints:** Count of filtered complaints.
- **Pending Complaints:** Count where `status IN ('submitted', 'under_review', 'reopened')` (awaiting triage/dispatch or reworked follow-up; explicitly labeled in UI tooltip/caption).
- **In Progress Complaints:** Count where `status IN ('assigned', 'in_progress')`.
- **Resolved Complaints:** Count where `status = 'resolved'` (technician completed; awaiting manager verification — **never** grouped with `verified_closed`).
- **Verified / Closed Complaints:** Count where `status = 'verified_closed'` (manager verified and closed).

### 4.2.1 Date Filter Semantics & Timezone Handling
- **Complaint KPIs & Category / Status / Area analytics:** Filtered by `complaints.created_at` within the selected date window (`[now - N days, now]` in UTC, compared against ISO-8601 `timestamptz` values parsed server-side).
- **Verified Completion Trend:** Filtered by `complaints.verified_at` within the same selected date window (representing when manager verification actually occurred, **not** when the complaint was submitted). Non-date filters (area, category, priority, technician) still apply.
- **UTC bucketing:** Daily completion buckets use UTC calendar dates (`YYYY-MM-DD`, derived via `verified_at.slice(0, 10)` on UTC ISO timestamps) so server-rendered results remain deterministic independent of browser timezone.
- **Water Point Inventory KPIs, Current Active Workload & Map Total Complaint Counts:** Always reflect live / all-time records, independent of the selected historical date filter.

### 4.3 Maintenance Performance
- **Average Repair Duration:** Arithmetic mean of `(resolved_at - created_at)` in hours across filtered complaints where `resolved_at IS NOT NULL`, both timestamps parse cleanly, and `resolved_at > created_at`.
  - **Excludes** records where `resolved_at` is `NULL` (including currently open/reopened/rejected rows) or where `resolved_at <= created_at`.
  - **Never** substitutes `verified_at` for `resolved_at`.
  - Displays `"—"` / empty state when zero valid durations exist.
  - Note: If a complaint was rejected at verification and later re-resolved, `resolved_at` reflects the latest technician resolution timestamp per the deployed F04/F05 RPC.
- **Total Resolved:** Count where `status = 'resolved'` (filtered).
- **Total Verified / Closed:** Count where `status = 'verified_closed'` (filtered).
- **Current Active Workload *(Live — independent of historical date filter)*:** Count across **all** complaints where `assigned_technician_id IS NOT NULL AND status IN ('assigned', 'in_progress', 'reopened')`, displayed both overall and per technician so managers always see true current field load.
- **Technician Breakdown *(Filtered by selected complaint filters)*:** Clearly labeled separately from Current Active Workload; for each provisioned technician profile, shows filtered `active` (`assigned`, `in_progress`, `reopened`), `resolved` (awaiting verify), `verified_closed`, and `total` counts.

### 4.4 Distribution Charts
- **Complaint Status Analytics:** Bar chart showing **all 8 statuses** (including zero counts) filtered by `created_at` date range and active filters.
- **Complaint Category Analytics:** Horizontal bar chart across all 7 actual fault categories (`water_supply`, `leakage_tap`, `pump_electrical`, `filtration`, `water_quality`, `sanitation`, `other`), filtered by `created_at` date range and active filters.
- **Area-Wise Analytics:** Counts grouped strictly by `water_points.area`, filtered by `created_at` date range and active filters (missing area values are excluded rather than invented).
- **Verified Completion Trend:** Daily count of `verified_closed` complaints bucketed by UTC `verified_at` date (`YYYY-MM-DD`) and filtered by `verified_at` within the selected date range.

---

## 5. Interactive Water Point Map Requirements

1. **Technology:** Reuse existing `leaflet` (`^1.9.4`) + OpenStreetMap tiles (no new dependencies).
2. **Coordinate validation:** Render markers only when both `latitude` and `longitude` are finite numbers within `[-90, 90]` and `[-180, 180]`.
3. **Distinct markers:** Color-coded `circleMarker` by operational status:
   - `operational` → teal (`#0e7c7b`)
   - `under_maintenance` → amber (`#c68a1c`)
   - `non_operational` → red (`#9e2a2b`)
   - `unknown` → slate (`#64748b`)
4. **Marker popup content (escaped against XSS):** Water point name, water point code (`WP-...`), actual address and area, current operational status label, **total complaints** associated with that water point (all-time count, independent of dashboard date/category filters; any separately displayed filtered count must be explicitly labeled), and link to `/manager/water-points/[id]`.
5. **Controls & Legend:** Zoom/pan controls, color legend covering all 4 statuses, count of registered sites lacking coordinates, and responsive height on desktop/mobile.
6. **Map filtering:** Filter displayed markers by **Operational status** and **Area** (with clear reset). Empty filter results show an honest empty message.
7. **Error & Empty Handling:** Graceful tile-load failure banner (pins/links remain usable); empty state when 0 sites exist or 0 sites have coordinates (never place markers at guessed/default coordinates).
8. **Privacy:** Popups must **never** display citizen descriptions, tracking tokens, technician personal names/emails, or private evidence.

### 5.1 Location Picker Rules (Water Point Create / Edit — Approved Task T07)
- Editing an existing water point with saved coordinates must initialize the picker and pin at those exact saved coordinates.
- Clicking the map updates the manual `latitude` and `longitude` form inputs immediately.
- Editing the manual `latitude` or `longitude` inputs synchronously updates the picker pin/center (clearing the pin if inputs are emptied or invalid).
- Opening the picker or editing a record must **never** silently save, set default coordinates, or overwrite existing values.
- Coordinates are persisted to Supabase **only** when the Manager explicitly submits the form.

---

## 6. Authorization, Security & Empty/Error States

- Access restricted strictly to authenticated **Managers** via `requireManager()` and Supabase RLS (`private.is_manager()`).
- Technicians hitting `/manager/analytics` or `/manager` are redirected to `/unauthorized`; unauthenticated citizens are redirected to `/login`.
- Server-side data fetching uses the caller's SSR Supabase client—never `SUPABASE_SERVICE_ROLE_KEY`.
- Loading skeleton (`loading.tsx`), empty states for zero water points / zero complaints / zero coordinates / zero closures, and safe database/tile error alerts are mandatory.

---

## 7. Acceptance Criteria

- **AC-01:** Manager `/manager/analytics` displays all 8 overview cards derived from real Supabase records with Water Point inventory clearly distinguished from date-filtered complaints.
- **AC-02:** `Resolved` and `Verified / Closed` are counted and displayed separately everywhere.
- **AC-03:** Average repair duration uses `created_at → resolved_at` only (never `verified_at`), excludes incomplete/invalid rows, and shows no SLA/"overdue" labels.
- **AC-04:** Complaint status chart includes all 8 supported lifecycle statuses; category chart uses all 7 actual categories; area chart uses only real `water_points.area`.
- **AC-05:** **Current Active Workload** reflects all currently active assigned complaints independently of the date filter, and is clearly distinguished in the UI from the filtered technician breakdown (`active`, `awaiting verify`, `verified/closed`, `total`).
- **AC-06:** Date range (`created_at` for complaint KPIs/distributions; UTC `verified_at` for Verified Completion Trend), category, status, area, priority, and technician filters update analytics accurately via URL search params (server-computed), with a working **Reset Filters** control.
- **AC-07:** No private complaint text (`description`, `resolution_notes`, `rejection_reason`), tracking credentials, evidence paths, or citizen info is sent to `/manager/analytics` or rendered in map popups.
- **AC-08:** Interactive map displays only water points with valid `latitude`/`longitude`, distinguishes operational vs. non-operational/under-maintenance/unknown markers, shows site name, code, address, area, status, **total all-time complaints** (independent of dashboard date/category filters), and link in popups, supports status & area filtering, and handles missing coordinates/empty/tile-error states gracefully.
- **AC-09:** Water point create/edit form keeps manual coordinate entry synced bidirectionally with the opt-in click-to-pin Leaflet picker: editing initializes at saved coordinates, clicking updates inputs, manual edits update the picker, opening/editing never silently saves or overwrites coordinates, and values persist only on explicit form submit.
- **AC-10:** Technicians and citizens are blocked from `/manager/analytics` and `/manager`.
- **AC-11:** Full unit tests, TypeScript typecheck, ESLint, production build, and live browser inspection of `/manager` and `/manager/analytics` pass.
