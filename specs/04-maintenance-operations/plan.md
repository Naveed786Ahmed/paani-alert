# Technical Plan: F04 — Maintenance Operations

**Feature ID:** `04-maintenance-operations`  
**References:** [spec.md](./spec.md) · [20261225000002_f02_to_f06_operations.sql](../../supabase/migrations/20261225000002_f02_to_f06_operations.sql)

## 1. Existing Assets Reused (No New Migration Required)
Live remote Supabase verification confirmed all required F04 tables and RPCs are already deployed and protected (`anon` returns `401 / 42501`):
- Tables: `public.complaints`, `public.complaint_assignments`, `public.complaint_updates`, `public.complaint_evidence`, `public.activity_logs`
- RPCs: `public.assign_complaint_technician`, `public.manager_update_complaint`, `public.technician_update_job`
- Private storage bucket: `complaint-evidence` (`repairs/<assigned_complaint_id>/<uuid>.<ext>`)

## 2. Targeted Fixes & Enhancements
1. **Server action hardening (`src/lib/actions/maintenance.ts`):**
   - Validate `complaintId` with `z.uuid()` across `managerReviewAction` and `technicianJobAction` before calling Storage or RPCs.
   - Surface accurate feedback for initial assignment vs. reassignment (`assignTechnicianAction`).
   - Stop silently ignoring photo upload / `attach_evidence` RPC failures inside `mark_resolved`; return a clear error so technicians are never misled.
   - Preserve all authorization checks (`requireActionRole('manager')` / `requireActionRole('technician')`).
2. **Scoped data queries (`src/lib/queries/data.ts`):**
   - Add UUID guard in `getComplaintDetail(complaintId)`.
   - Fetch active assignment (`complaint_assignments` where `is_active = true`, returning `assigned_at`, `note`, `technician_id`) inside `getComplaintDetail` and batch-fetch active assignments in `listComplaintsForTechnician()` so job cards and details show real assignment metadata (date + dispatch note). Both queries execute through the caller's SSR Supabase client under RLS (`assignments_select_own_technician` / `assignments_select_manager`).
   - Note: `complaint_assignments.assigned_by` references a manager profile; because F01 RLS keeps technician `profiles` reads strictly self-only, do **not** widen `profiles` RLS—display assignment timestamp and dispatch note cleanly without exposing staff profile rows.
3. **Technician Workspace UI (`technician-job-list.tsx`, `technician-job-controls.tsx`, `technician/page.tsx`, `technician/jobs/page.tsx`, `technician/jobs/[id]/page.tsx`):**
   - Job list shows **Assigned**, **In Progress**, and **Awaiting Verify** counts distinctly (instead of lumping `resolved` + `verified_closed`).
   - Each job card displays: reference number, priority badge, status pill, water point name + address/area, issue category icon & label, concise complaint description snippet, and assignment timestamp/info.
   - Job controls: controlled note textarea (preserves text on error), selector for `Inspection Note` vs `Progress Update`, client-side photo pre-check + preview, clear `Start Repair Work` CTA, and prominent `Submit for Manager Verification` card clearly stating repairs do not auto-close.
   - Align styling with Paani Alert's warm limestone / deep navy / restrained teal / water-blue civic aesthetic.
4. **Manager assignment UX (`complaints-table.tsx`, `manager/complaints/[id]/page.tsx`):**
   - Surface active dispatch note & assignment timestamp on `/manager/complaints/[id]`.
   - Leave F05 verification controls untouched.

## 3. Files Affected
- `specs/04-maintenance-operations/{spec,plan,tasks}.md`
- `tests/unit/maintenance-operations.test.ts` (new — written before edits)
- `src/lib/domain/types.ts` (add optional `ComplaintAssignmentRecord`)
- `src/lib/queries/data.ts` (UUID guard + active assignment reads under RLS)
- `src/lib/actions/maintenance.ts` (UUID checks, reassignment message, fail-loud evidence error on resolve)
- `src/components/maintenance/technician-job-list.tsx`
- `src/components/maintenance/technician-job-controls.tsx`
- `src/app/(protected)/technician/page.tsx`
- `src/app/(protected)/technician/jobs/page.tsx`
- `src/app/(protected)/technician/jobs/[id]/page.tsx`
- `src/app/(protected)/manager/complaints/[id]/page.tsx`

## 4. Staff Onboarding Integration (Zero F04 Changes Required)
`listTechnicians()` in `src/lib/queries/data.ts` reads `public.profiles` filtered by `role = 'technician'`. Technicians invited via F01's `/manager/technicians` Staff Management flow are inserted into `public.profiles` with hardcoded `role: "technician"`, so they appear automatically in F04's assignment and reassignment selectors without altering complaint RPCs or RLS.
