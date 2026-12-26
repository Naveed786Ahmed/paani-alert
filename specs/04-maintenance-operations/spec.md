# Feature Specification: F04 — Maintenance Operations

**Feature ID:** `04-maintenance-operations`  
**Status:** Approved for Implementation (Scope constrained by Product Owner brief)  
**Priority:** MVP  
**Source Documents:** [client-brief.md](../../client-brief.md), [TECH-REQUIREMENTS.md](../../TECH-REQUIREMENTS.md), [AGENTS.md](../../AGENTS.md)

---

## 1. Feature Purpose and Scope

Implement the core maintenance operations workflow connecting **Managers** and **Technicians** so that submitted citizen complaints are triaged, assigned to a responsible technician, progressed through inspection and repair with notes and evidence, and marked `Resolved` for manager verification.

### 1.1 In Scope
- **Manager:** View submitted complaints, inspect water-point details/description/citizen photo evidence, set priority (`low`, `medium`, `high`, `critical`), move complaints to `Under Review`, assign or reassign a complaint to a provisioned Technician with optional dispatch note, see responsible Technician per complaint, and monitor maintenance progress.
- **Technician:** View **only** jobs assigned to their authenticated account (`My Assigned Jobs`), clearly separated into Assigned, In Progress, and Resolved (awaiting verification). View full job details (reference, water point name/code/location, category, description, citizen photo evidence, assignment metadata/dispatch note). Start work (`In Progress`), add inspection or progress notes, upload repair photo evidence, and mark work `Resolved` with resolution notes.
- **Lifecycle rules:** Enforce `Submitted → Under Review → Assigned → In Progress → Resolved` (plus `Reopened → In Progress/Resolved` when applicable) via shared validator and PostgreSQL RPCs. Reject invalid transitions server-side.

### 1.2 Explicitly Out of Scope for F04
- Do **not** modify F01 authentication architecture, F02 water point management/QR generation, F03 citizen reporting/tracking, or `.env*` files.
- Do **not** expand F05 verification, approval, rejection, reopening, or audit UI/workflows beyond leaving existing code untouched.
- Do **not** implement F06 analytics or AI fault analysis.
- Do **not** auto-assign complaints or invent SLAs/"overdue" thresholds.

---

## 2. Authorization & Security Rules

1. **Manager-only operations:** Viewing all complaints, listing technicians, setting priority, intake review, assigning, and reassigning complaints require `manager` role verified server-side (`requireManager` / `requireActionRole('manager')`) and in PostgreSQL (`private.is_manager()`).
2. **Technician isolation:** Technicians may read and update **only** complaints where `assigned_technician_id = auth.uid()`, enforced by both RLS (`complaints_select_assigned_technician`, `assignments_select_own_technician`, `evidence_select_assigned_technician`) and server-side check (`technician_update_job` RPC + page ownership check).
3. **Strict prohibitions for Technicians:**
   - Cannot see another Technician's assigned jobs or unassigned complaints.
   - Cannot assign/reassign complaints or change ownership.
   - Cannot modify `water_points`.
   - Cannot mark complaints `Verified / Closed`.
   - Cannot resolve unassigned complaints or skip `In Progress` directly from `Assigned`.
4. **Evidence upload safety:** Private `complaint-evidence` bucket, JPEG/PNG/WebP magic-byte verification, max 5 MB, randomized UUID path under `repairs/<assigned_complaint_id>/<uuid>.<ext>`. Failed uploads during `mark_resolved` must report an error instead of failing silently.
5. **No client-trusted identity:** Actor IDs, roles, and timestamps are always derived server-side/database-side.

---

## 3. Acceptance Criteria

- **AC-01:** Manager can view submitted complaints with reference, water point, category, priority, assignee, factual age, and status.
- **AC-02:** Manager can open a complaint and view water point details, description, and citizen photo evidence.
- **AC-03:** Manager can assign and reassign a complaint to a provisioned Technician with optional dispatch note.
- **AC-04:** Technician workspace clearly distinguishes **Assigned**, **In Progress**, and **Resolved (Awaiting Verification)**.
- **AC-05:** Technician job cards show reference number, water point name + location, category, description preview, current status, and assignment date/info.
- **AC-06:** Technician job detail shows complete complaint, water point, citizen evidence, dispatch note, and maintenance actions.
- **AC-07:** Assigned Technician can start work (`Assigned`/`Reopened` → `In Progress`).
- **AC-08:** Assigned Technician can add both inspection notes and progress updates.
- **AC-09:** Assigned Technician can upload validated repair photo evidence.
- **AC-10:** Assigned Technician can mark an `In Progress` (or `Reopened`) job as `Resolved` with required resolution notes; it does **not** close automatically.
- **AC-11:** Technician cannot access another Technician's job, unassigned complaints, assign work, or verify/close complaints (enforced by server + RLS).
- **AC-12:** Invalid UUIDs and invalid status transitions are rejected safely server-side.
- **AC-13:** Existing F01, F02, and F03 behavior remains intact.

---

## 4. Integration Note: Manager-Controlled Technician Onboarding
Newly invited Technicians created through `/manager/technicians` receive an authoritative `public.profiles` row with `role = 'technician'`. Because F04's `listTechnicians()` queries `public.profiles where role = 'technician'`, newly onboarded Technicians appear automatically in the assignment dropdown with no changes to the F04 lifecycle, assignment RPCs, or RLS policies. Each Technician continues to see only complaints assigned to their own authenticated user ID.
