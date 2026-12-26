# Feature Specification: F05 — Verification & Audit Trail

**Feature ID:** `05-verification-and-audit`  
**Status:** Ready for Implementation  
**Priority:** MVP  
**Source Documents:** [client-brief.md](../../client-brief.md), [TECH-REQUIREMENTS.md](../../TECH-REQUIREMENTS.md), [AGENTS.md](../../AGENTS.md)

---

## 1. Feature Purpose and Scope

Introduce a trustworthy repair verification and accountability layer between **Technician resolution** (`resolved`) and **final closure** (`verified_closed`). A repair marked `Resolved` by a Technician is never automatically closed; an authenticated **Manager** must review the maintenance notes, repair evidence, and complaint history, then explicitly **Approve & Close** or **Reject Verification** with a mandatory reason.

Every important lifecycle action is preserved in the append-only `public.activity_logs` audit trail.

### 1.1 In Scope
- **Manager Verification Queue:** Pending Verification count and list of `resolved` complaints on `/manager` (and filterable on `/manager/complaints?status=resolved` plus `Reopened` / `Rejected` quick tabs).
- **Evidence & History Review:** Display complaint details, water point info, assigned technician, resolution notes, resolution timestamp, uploaded fault/repair evidence (explicitly flagging missing repair evidence), work notes, and append-only audit history with status transitions.
- **Approve & Close:** Manager-only atomic approval (`resolved → verified_closed`) recording approving Manager ID (`verified_by`), timestamp (`verified_at`), and `resolution_approved` audit log. Self-verification is prohibited.
- **Reject Verification:** Manager-only atomic rejection (`resolved → reopened`) requiring a mandatory reason (5–1000 chars), preserving all prior evidence and notes, recording `verification_rejection` update, `rejection_reason`, `reopened_at`, and `resolution_rejected` audit log.
- **Technician Rework Visibility:** Technicians see **Awaiting Manager Verification** status on `resolved` jobs, see **Verification Rejected** reason on `reopened` (and follow-up `in_progress`) jobs, can add notes/evidence, and can re-submit as `Resolved`.
- **Append-Only Audit Trail:** Reuse `public.activity_logs` with strict immutability (`UPDATE`/`DELETE` revoked and blocked by trigger) and role-scoped read access.
- **Public Tracking Privacy:** Preserve F03 `track_public_complaint()` boundaries—only `is_public = true` generic status summaries are exposed; zero internal notes, rejection reasons, staff names/IDs, repair photos, or audit metadata.

### 1.2 Explicitly Out of Scope
- F06 dashboard analytics and charts.
- AI-based repair verification or automatic repair approval.
- Allowing Technicians to verify, close, reopen, or alter verification decisions.
- Modifying/deleting historical maintenance records or audit logs.
- Fabricated complaints, technicians, or repair evidence.
- Rebuilding F01 auth, F02 water points/QR, F03 citizen reporting/tracking, or changing previously applied migrations.

---

## 2. Lifecycle & Status Model

Reuses the existing deployed status values in `public.complaints` (no schema changes required):

- Happy path: `submitted → under_review → assigned → in_progress → resolved → verified_closed`
- Verification rejection path: `resolved → reopened → in_progress → resolved → verified_closed`
- Label clarity: `resolved` = **Resolved** (Technician submitted, awaiting verification); `verified_closed` = **Verified / Closed** (Manager approved).

---

## 3. Security & Accountability Rules

1. Only authenticated **Managers** (`requireActionRole("manager")` + `private.is_manager()`) may approve or reject verification.
2. Row-level locking (`SELECT ... FOR UPDATE`) inside `public.manager_update_complaint()` prevents concurrent/duplicate verification races.
3. Database constraint `complaints_no_self_verification` and RPC guard block any user from verifying a complaint assigned to themselves (`verified_by <> assigned_technician_id`).
4. `public.activity_logs` is strictly append-only (direct `INSERT`/`UPDATE`/`DELETE` revoked from `public`, `anon`, `authenticated`; `activity_logs_immutable` trigger blocks mutation even for table owners).
5. Technicians see only their assigned complaints and never see Manager personal names via `profiles` RLS.
6. Public tracking (`track_public_complaint`) never exposes `rejection_reason`, `resolution_notes`, `complaint_updates`, `complaint_evidence`, `actor_id`, `assigned_technician_id`, or `metadata`.

---

## 4. Acceptance Criteria

- **AC-01:** Manager dashboard shows real Pending Verification count and Pending Verification list of `resolved` complaints with reference, water point, category, assignee, resolution date, and repair-evidence status.
- **AC-02:** Manager complaint review clearly displays maintenance notes, fault/repair photos, or an explicit warning when repair evidence is missing.
- **AC-03:** Manager can **Approve & Close** a `resolved` complaint; status becomes `verified_closed`, recording `verified_by`, `verified_at`, and `resolution_approved` audit event.
- **AC-04:** Verified complaints display approving Manager name and verification timestamp on `/manager/complaints/[id]`.
- **AC-05:** Manager can **Reject Verification** only with a mandatory reason (5–1000 chars); previous notes and evidence are preserved and complaint transitions to `reopened`.
- **AC-06:** Duplicate or concurrent verification attempts fail cleanly with a non-mutating conflict message.
- **AC-07:** Technicians cannot approve, close, reject verification, change decisions, or modify audit history.
- **AC-08:** Technicians see awaiting-verification indicators on `resolved` jobs and Manager rejection reasons on `reopened` / rework jobs, and can add new notes/evidence and re-resolve.
- **AC-09:** Audit timeline displays event summaries, actor role/name (manager view), timestamp, and status transition (`from_status → to_status`) when recorded.
- **AC-10:** Public citizen tracking displays only public status updates (`is_public = true`) without internal notes, rejection reasons, staff identity, or private evidence.
- **AC-11:** Existing F01–F04 tests, typecheck, lint, and production build continue passing.

---

## 5. Noted Optional Enhancement (Deferred — No Migration Needed)
On `reject_verification`, the existing live RPC `public.manager_update_complaint()` records a single `resolution_rejected` event with `metadata: { from_status: "resolved", to_status: "reopened" }` and saves the rejection reason in `complaint_updates`. Keeping the existing deployed RPC avoids requiring a manual DB migration on the live Supabase project while preserving complete accountability. An optional future migration could additionally insert a separate `complaint_reopened` event on verification rejection if desired.
