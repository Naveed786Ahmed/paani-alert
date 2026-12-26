# Implementation Tasks: F01 — Authentication and Access Control

**Feature ID:** `01-auth-and-access-control`  
**Status:** Ready for Approval  
**References:** [spec.md](./spec.md) · [plan.md](./plan.md)

> Keep commits focused and verify each phase before moving to the next. No task authorizes adding scope outside `spec.md` or `plan.md`.

---

## Part A: Pre-F01 Bootstrap Prerequisites

*(Project scaffold required because the repository currently contains only docs and empty `specs/`/`tests/` directories. Complete before starting F01 tasks.)*

- [x] **B01:** Initialize Next.js App Router project with TypeScript (`strict: true`), Tailwind CSS, ESLint, and Prettier/default formatting. Confirmed Next.js `16.5.3` installed → use **`src/proxy.ts`** (not `src/middleware.ts`).
- [x] **B02:** Install required F01 dependencies: `@supabase/supabase-js`, `@supabase/ssr`, `zod`, `server-only`; dev dependencies: `vitest`, `@playwright/test` (plus minimal shadcn/ui peers `clsx`, `tailwind-merge`, `class-variance-authority`, `lucide-react`, `@radix-ui/react-label`, `@radix-ui/react-slot`).
- [x] **B03:** Initialize minimal shadcn/ui primitives needed for F01 (`button`, `input`, `label`, `card`, `alert`, `badge`).
- [x] **B04:** Create base app files (`src/app/globals.css`, `src/app/layout.tsx`, and minimal public `src/app/page.tsx` with no private data).
- [x] **B05:** Create `vitest.config.ts` and `playwright.config.ts`.
- [x] **B06:** Create `.env.example` with placeholder keys (`NEXT_PUBLIC_SUPABASE_URL=`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=` or `NEXT_PUBLIC_SUPABASE_ANON_KEY=` matching the project dashboard) and verify `.env*` (except `.env.example`) is ignored in `.gitignore`.
- [x] **B07:** Confirm Supabase project connectivity (`.env.local` present, gitignored, `anon`/public key verified, `@supabase/supabase-js` & `@supabase/ssr` init OK, `/auth/v1/health` and `/auth/v1/settings` returned HTTP `200`, email auth enabled) and TypeScript compile (`tsc --noEmit`) passed on the clean scaffold.

---

## Part B: F01 Implementation Tasks

### Phase 1: Database Schema & Non-Recursive RLS
- [x] **T01:** Create `supabase/migrations/20261225000001_f01_auth_and_profiles.sql` matching `plan.md` exactly:
  - `public.profiles` (`id`, `full_name`, `role` check `'manager' | 'technician'`, `created_at`/`updated_at` default `now()`)
  - `public.set_updated_at()` trigger using `now()` and `set search_path = ''`
  - `private` schema with `revoke all ... from public, anon` and `grant usage ... to authenticated`
  - `private.is_manager()` (`SECURITY DEFINER`, `owner to postgres`, `set search_path = ''`, zero args, returns `boolean`, `revoke all ... from public, anon`, `grant execute ... to authenticated`)
  - RLS enabled on `public.profiles`, `revoke all on table public.profiles from public, anon`, `revoke insert, update, delete ... from authenticated`, `grant select ... to authenticated`
  - `profiles_select_own` and `profiles_select_manager` policies
- [x] **T02:** Apply migration to Supabase as the owning role (`postgres`). *(Confirmed by user; remote `GET /rest/v1/profiles` now returns HTTP `401` / `42501` instead of `404` `PGRST205`.)*
- [x] **T03:** Manually provision demo/test accounts in Supabase Dashboard (no hardcoded secrets in repo):
  - 1 `manager` auth user + matching `public.profiles` row
  - 1 `technician` auth user + matching `public.profiles` row
  - *(Note: confirm temporary profile-less auth-only user is available if running Playwright `AC-09`/`NT-11` E2E test.)*
- [x] **T04:** Create `tests/rls/f01-profiles.sql` and execute it **against the actual Supabase database using realistic `anon` and authenticated Manager/Technician contexts** *(user reported all RLS tests passed)* to prove:
  - `anon` `SELECT` blocked and `private.is_manager()` execution denied (`NT-09`)
  - `technician` reads own row only; other rows return 0 (`NT-07`)
  - `manager` reads all rows with no recursion error (`AC-08`, `NT-08`)
  - `INSERT`/`UPDATE`/`DELETE` denied for both roles (`NT-10`)
  - `user_metadata.role = 'manager'` on a `technician` still resolves `false` (`NT-17`)

### Phase 2: Core Supabase & Auth Utilities
- [x] **T05:** Create `src/lib/supabase/env.ts` with Zod validation for required public Supabase env vars (no `SUPABASE_SERVICE_ROLE_KEY`).
- [x] **T06:** Create `src/lib/supabase/server.ts` using `@supabase/ssr` with hardened cookie defaults (`httpOnly: true`, `sameSite: 'lax'`, `secure` in production, `path: '/'`) and safe `try/catch` inside Server Components.
- [x] **T07:** Create `src/lib/supabase/middleware.ts` helper wiring request/response cookies and explicitly copying refreshed/cleared cookies onto `NextResponse.redirect(...)` responses.
- [x] **T08:** Create `src/lib/auth/types.ts` (`AppRole`, `VerifiedProfile`, `AuthContext`, `AuthFailureCode`).
- [x] **T09:** Create `src/lib/auth/validation.ts` (Zod `loginSchema` and allowlisted login error-message dictionary).
- [x] **T10:** Create `src/lib/auth/redirects.ts` (`getRoleHome`, `isPathAllowedForRole`, open-redirect-safe `sanitizeReturnPath`).

### Phase 3: Unit Tests for Pure Logic & Secret Hygiene
- [x] **T11:** Write `tests/unit/auth-redirects.test.ts` covering role homes, cross-role paths, and open-redirect vectors (`AC-12`, `NT-14`, `NT-15`).
- [x] **T12:** Write `tests/unit/auth-validation.test.ts` covering email/password Zod checks and allowlisted error mapping (`NT-13`).
- [x] **T13:** Write `tests/unit/no-service-role-leak.test.ts` asserting `SUPABASE_SERVICE_ROLE_KEY` does not appear in `src/` (`AC-13`).
- [x] **T14:** Run Vitest on Phase 3 unit tests and confirm all pass.

### Phase 4: Server-Side Guards & Auth Actions
- [x] **T15:** Create `src/lib/auth/guards.ts` (`import 'server-only'`) using `supabase.auth.getUser()` only (never `getSession()`):
  - `getVerifiedAuthContext({ cleanupOnInvalidProfile? })`
  - `requirePageProfile()`, `requirePageRole()`, `requireManager()`, `requireTechnician()`
  - `requireActionRole()`, `requireApiRole()` (cleaning up invalid-profile sessions and returning `401`/`403`/`500` structured errors)
- [x] **T16:** Create `src/lib/auth/actions.ts`:
  - `loginAction` (Zod validation, generic anti-enumeration error, immediate `signOut()` + cookie clearing on missing/invalid profile, role-safe redirect)
  - `logoutAction` (`signOut({ scope: 'local' })`, cookie clearing, redirect to `/login`)
- [x] **T17:** Write `tests/unit/auth-guards.test.ts` covering `UNAUTHENTICATED`, `FORBIDDEN`, spoofed payload/role & `user_metadata` ignored, `INVALID_PROFILE` cleanup, and `SERVICE_ERROR` fail-closed (`AC-05`–`AC-07`, `AC-09`, `NT-02`, `NT-04`, `NT-06`, `NT-11`, `NT-17`).
- [x] **T18:** Write `tests/unit/auth-actions.test.ts` covering anti-enumeration generic error, login missing-profile cleanup, safe redirect, and logout (`AC-09`–`AC-12`, `NT-11`–`NT-12`).
- [x] **T19:** Run full Vitest suite and confirm all unit tests pass.

### Phase 5: Route Protection, UI Components & Pages
- [x] **T20:** Create `src/proxy.ts` (Next.js 16 convention) handling session refresh, missing/invalid-profile `signOut()` + cookie clearing + redirect (no redirect loop on `/login`), unauthenticated redirects to `/login`, cross-role redirects to `/unauthorized`, and bypassing public citizen routes (`AC-03`, `AC-04`, `AC-09`, `NT-01`, `NT-03`, `NT-05`, `NT-11`).
- [x] **T21:** Create `src/components/auth/login-form.tsx` (accessible labels, `aria-invalid`/`aria-describedby`, `useActionState`, loading state, field & generic error alerts).
- [x] **T22:** Create `src/components/auth/sign-out-button.tsx` (form calling `logoutAction` with pending state).
- [x] **T23:** Create `src/components/auth/role-shell.tsx` (responsive header with app title, display name, role badge, `SignOutButton`).
- [x] **T24:** Create `src/app/login/page.tsx` passing sanitized `next` and allowlisted `error` key (`account_not_configured` \| `session_expired`) to `LoginForm`.
- [x] **T25:** Create `src/app/unauthorized/page.tsx` calling `requirePageProfile()`, showing safe Access Denied copy, role-home link, and `SignOutButton`.
- [x] **T26:** Create `src/app/(protected)/manager/layout.tsx` (`force-dynamic`, `requireManager()`, `RoleShell`) and minimal `src/app/(protected)/manager/page.tsx`.
- [x] **T27:** Create `src/app/(protected)/technician/layout.tsx` (`force-dynamic`, `requireTechnician()`, `RoleShell`) and minimal `src/app/(protected)/technician/page.tsx`.

### Phase 6: End-to-End Verification & Cleanup
- [ ] **T28:** Add untracked local `.env.test` credentials (never committed) and write `tests/e2e/f01-auth.spec.ts` covering `AC-01`–`AC-06`, `AC-09`–`AC-12`, `AC-15`, `NT-01`–`NT-05`, `NT-11`–`NT-16`.
- [ ] **T29:** Run Playwright E2E tests against the running app and manually verify banned/deleted user session rejection (`NT-16`).
- [ ] **T30:** Run `tsc --noEmit`, ESLint, production `next build`, and review `git status` to ensure no secrets, `.env` files, or unrelated edits exist.
- [ ] **T31:** Record actual test results, remove or disable the temporary profile-less test user if no longer needed, and mark F01 complete only after all checks pass.

---

## Part C: Manager-Controlled Technician Onboarding Refinement

- [x] **R01:** Tighten `tests/unit/no-service-role-leak.test.ts` and write `tests/unit/technician-onboarding.test.ts` covering manager guard, validation, hardcoded `role: "technician"`, duplicate email, invite failure, `deleteUser` rollback, missing key error, and password activation.
- [x] **R02:** Add server-only `src/lib/supabase/admin.ts` (`import "server-only"`, `SupabaseAdminConfigError`) and Zod schemas (`inviteTechnicianSchema`, `setPasswordSchema`).
- [x] **R03:** Add `src/lib/queries/staff.ts` (`listStaffDirectory`) and `src/lib/actions/staff.ts` (`inviteTechnicianAction`, `setInvitedPasswordAction`).
- [x] **R04:** Add invite activation routes/UI (`src/app/auth/confirm/route.ts`, `src/app/auth/set-password/page.tsx`, `src/components/auth/set-password-form.tsx`).
- [x] **R05:** Add `src/components/staff/add-technician-panel.tsx`, upgrade `src/app/(protected)/manager/technicians/page.tsx`, update sidebar label in `src/components/auth/role-shell.tsx`, and document placeholders in `.env.example`.
- [x] **R06:** Update F01 and F04 `spec.md`, `plan.md`, and `tasks.md`.
- [x] **R07:** Run full automated verification (`npm test` 59/59, `npm run typecheck`, `npm run lint`, `npm run build` all exit `0`) and unauthenticated route redirect checks.
- [ ] **R08:** Live email invite & activation verification *(pending Product Owner adding `SUPABASE_SERVICE_ROLE_KEY`, configuring Supabase Redirect URLs + Invite email template, and testing with a real email)*.
