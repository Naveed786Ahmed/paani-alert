# Implementation Tasks: F04 — Maintenance Operations

**Feature ID:** `04-maintenance-operations`  
**References:** [spec.md](./spec.md) · [plan.md](./plan.md)

- [x] **T01:** Inspect existing F04 files, database migration, RLS policies, and verify live Supabase RPCs block `anon` (`401 / 42501`).
- [x] **T02:** Create `specs/04-maintenance-operations/spec.md`, `plan.md`, and `tasks.md`.
- [x] **T03:** Write `tests/unit/maintenance-operations.test.ts` covering manager assign/reassign, non-manager rejection, UUID validation, technician start/notes/evidence/resolve, failed-upload handling, unassigned/other-tech denial, and no technician self-verification.
- [x] **T04:** Add `ComplaintAssignmentRecord` type in `src/lib/domain/types.ts` and active-assignment reads + UUID guard in `src/lib/queries/data.ts`.
- [x] **T05:** Harden `src/lib/actions/maintenance.ts` (UUID validation, reassignment message, fail-loud evidence error during `mark_resolved`).
- [x] **T06:** Refine `TechnicianJobList` and `TechnicianJobControls` (description snippet, full water point address, assignment timestamp/note, separate `Assigned` / `In Progress` / `Awaiting Verify` counters, Inspection vs. Progress note selector, photo pre-check + preview, controlled inputs).
- [x] **T07:** Surface active assignment details cleanly on `/technician`, `/technician/jobs`, `/technician/jobs/[id]`, and `/manager/complaints/[id]` without modifying F05 verification logic.
- [x] **T08:** Run `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build` *(51/51 tests, exit 0 on all checks)*.
- [ ] **T09:** Verify authenticated browser workflows for both Manager and Technician *(unauthenticated `307` redirects and live `anon` RPC `401/42501` blocks verified; live authenticated Manager/Technician UI testing pending Product Owner credentials in browser)*.
- [x] **T10:** Deliver final F04 report and stop for Product Owner review before F05.
- [x] **T11:** Document automatic integration with Manager-Controlled Technician Onboarding (`public.profiles where role = 'technician'`; no F04 lifecycle or RLS changes required).
