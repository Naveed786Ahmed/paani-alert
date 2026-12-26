# Implementation Tasks: F05 — Verification & Audit Trail

**Feature ID:** `05-verification-and-audit`  
**References:** [spec.md](./spec.md) · [plan.md](./plan.md)

- [x] **T01:** Inspect F01–F04 codebase, deployed migration `20261225000002_f02_to_f06_operations.sql`, RPCs, RLS policies, UI components, and tests.
- [x] **T02:** Create `specs/05-verification-and-audit/spec.md`, `plan.md`, and `tasks.md`.
- [x] **T03:** Write `tests/unit/verification-and-audit.test.ts` and `tests/rls/f05-verification-and-audit.sql` before implementation.
- [x] **T04:** Add `repair_evidence_count` / `fault_photo_count` fields and batched count lookup in `src/lib/domain/types.ts` and `src/lib/queries/data.ts`.
- [x] **T05:** Add clear concurrent/conflict error mapping in `src/lib/actions/maintenance.ts`.
- [x] **T06:** Update `StatusPill` (`Verified / Closed`), `EvidenceGallery` (missing repair evidence notice), and `AuditTimeline` (`from_status → to_status` transition badge).
- [x] **T07:** Create `VerificationQueue` component and add Pending Verification section + `?status=resolved` link on `/manager`.
- [x] **T08:** Add `initialStatus` query-param support and `Reopened` / `Rejected` quick tabs to `ComplaintsTable` and `/manager/complaints`.
- [x] **T09:** Enhance `ManagerComplaintControls` (`Reject Verification` label, missing-evidence notice, self-verification block notice, controlled rejection reason) and `/manager/complaints/[id]` (`verified_by` + `verified_at` banner, `resolved_at`).
- [x] **T10:** Enhance `TechnicianJobList` and `/technician/jobs/[id]` with clear rejection feedback on `reopened` / rework jobs and `resolved_at` / `verified_at` timestamps (without exposing Manager personal names).
- [x] **T11:** Run full `npm test` (12/12 files, 67/67 tests), `npm run typecheck`, `npm run lint`, `npm run build` (all exit `0`), plus live read-only `anon` RLS/RPC probes and unauthenticated route redirect checks.
- [ ] **T12:** Execute `tests/rls/f05-verification-and-audit.sql` in Supabase SQL Editor and verify authenticated Manager/Technician verification workflows in browser *(pending Product Owner staff credentials in browser / SQL Editor execution)*.
