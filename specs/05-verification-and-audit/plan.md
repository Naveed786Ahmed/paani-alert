# Technical Plan: F05 — Verification & Audit Trail

**Feature ID:** `05-verification-and-audit`  
**References:** [spec.md](./spec.md) · [20261225000002_f02_to_f06_operations.sql](../../supabase/migrations/20261225000002_f02_to_f06_operations.sql)

## 1. Existing Deployed Assets Reused (No Migration Required)
Inspection of `supabase/migrations/20261225000002_f02_to_f06_operations.sql` confirmed the database layer for F05 is already live:
- **Table constraints:** `complaints_no_self_verification`, status check including `resolved`, `verified_closed`, `reopened`, `rejected`.
- **Immutable audit table:** `public.activity_logs` with `activity_logs_immutable` trigger blocking `UPDATE`/`DELETE` and direct write privileges revoked from `public`, `anon`, and `authenticated`.
- **Atomic RPC:** `public.manager_update_complaint()` uses `SELECT ... FOR UPDATE`, enforces `private.is_manager()`, validates `status = 'resolved'`, blocks self-verification (`42501`), enforces mandatory reason (5–1000 chars) on `reject_verification`, preserves prior evidence/notes, and writes `complaint_updates` + `activity_logs` atomically.
- **Public privacy RPC:** `public.track_public_complaint()` exposes only `is_public = true` generic timeline summaries and omits staff IDs, `metadata`, `rejection_reason`, `resolution_notes`, `complaint_updates`, and `complaint_evidence`.

## 2. Targeted Application & UI Changes
1. **Types & Queries (`src/lib/domain/types.ts`, `src/lib/queries/data.ts`):**
   - Add optional `fault_photo_count` and `repair_evidence_count` to `ComplaintSummaryRecord`.
   - Enrich `listComplaintsForManager()` with a single batched query on `complaint_evidence` (`complaint_id, evidence_type`) under Manager RLS so the Pending Verification queue shows truthful evidence counts (or explicit missing-evidence warning).
2. **Action Hardening (`src/lib/actions/maintenance.ts`):**
   - Map PostgreSQL conflict errors (`22023` / non-resolved status) during `approve_verification` and `reject_verification` to a clear conflict message so duplicate/concurrent submissions fail gracefully.
   - Preserve server-side `requireActionRole("manager")`, `uuidSchema`, and `reasonNoteSchema` validation.
3. **Status Label Clarity (`src/components/app/status-pill.tsx`):**
   - Display `verified_closed` as **`Verified / Closed`** (matching `COMPLAINT_STATUS_LABELS.verified_closed`) to distinguish clearly from `Resolved`.
4. **Pending Verification Queue (`src/components/maintenance/verification-queue.tsx` & `src/app/(protected)/manager/page.tsx`):**
   - New focused component displaying `resolved` complaints with reference, water point name/area, fault category, assigned technician, resolution timestamp, repair evidence badge (`N repair photo(s)` vs amber `No repair evidence`), and direct Review link.
   - Link the Manager **Awaiting Verify** stat tile to `/manager/complaints?status=resolved`.
5. **Complaints Queue Filtering (`src/components/maintenance/complaints-table.tsx`, `src/app/(protected)/manager/complaints/page.tsx`):**
   - Support `?status=` query param as initial status filter (validated against `COMPLAINT_STATUSES`).
   - Add `Reopened` and `Rejected` quick tabs; label verified tab `Verified / Closed`.
6. **Manager Complaint Detail & Controls (`src/app/(protected)/manager/complaints/[id]/page.tsx`, `src/components/maintenance/manager-complaint-controls.tsx`):**
   - Pass current Manager `userId` and `repairEvidenceCount` into `ManagerComplaintControls`.
   - Label rejection button **`Reject Verification`** (exact wording), keep **`Approve & Close`**, show missing-evidence warning when `repairEvidenceCount === 0`, show self-verification block notice if `assigned_technician_id === userId`, and keep rejection reason textarea controlled across validation errors.
   - Display `Resolved at <timestamp>` when resolved, and a prominent **`Verified / Closed by <Manager Name> on <timestamp>`** banner when verified.
7. **Evidence Gallery & Audit Timeline (`src/components/maintenance/evidence-gallery.tsx`, `src/components/maintenance/audit-timeline.tsx`):**
   - `EvidenceGallery`: accept optional `highlightMissingRepair?: boolean` to render an explicit warning when no `repair_evidence` photo exists on a `resolved` complaint.
   - `AuditTimeline`: display `from_status → to_status` transition badge from `metadata` when present, plus actor role/name (only showing names when `profileNames` is supplied—Manager view only) and timestamp.
8. **Technician Rework Visibility (`src/components/maintenance/technician-job-list.tsx`, `src/app/(protected)/technician/jobs/[id]/page.tsx`):**
   - Show clear **`Verification Rejected`** indicator + reason preview on `reopened` job cards.
   - Show rejection feedback banner on `/technician/jobs/[id]` while `reopened` (and while `in_progress` if a `rejection_reason` exists from prior rejection).
   - Display `Resolved at <timestamp>` and `Verified / Closed on <timestamp>` without exposing Manager personal names.

## 3. Files Affected
- `specs/05-verification-and-audit/{spec,plan,tasks}.md` (new)
- `tests/unit/verification-and-audit.test.ts` (new — written first)
- `tests/rls/f05-verification-and-audit.sql` (new — focused DB verification script)
- `src/lib/domain/types.ts`
- `src/lib/queries/data.ts`
- `src/lib/actions/maintenance.ts`
- `src/components/app/status-pill.tsx`
- `src/components/maintenance/evidence-gallery.tsx`
- `src/components/maintenance/audit-timeline.tsx`
- `src/components/maintenance/verification-queue.tsx` (new)
- `src/components/maintenance/complaints-table.tsx`
- `src/components/maintenance/manager-complaint-controls.tsx`
- `src/components/maintenance/technician-job-list.tsx`
- `src/app/(protected)/manager/page.tsx`
- `src/app/(protected)/manager/complaints/page.tsx`
- `src/app/(protected)/manager/complaints/[id]/page.tsx`
- `src/app/(protected)/technician/jobs/[id]/page.tsx`
