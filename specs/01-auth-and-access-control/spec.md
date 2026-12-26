# Feature Specification: F01 — Authentication and Access Control

**Feature ID:** `01-auth-and-access-control`  
**Status:** Draft — Pending Approval  
**Priority:** MVP (Foundational dependency for F02–F07)  
**Source Documents:** [client-brief.md](../../client-brief.md), [TECH-REQUIREMENTS.md](../../TECH-REQUIREMENTS.md), [AGENTS.md](../../AGENTS.md)

---

## 1. Feature Purpose and Scope

### 1.1 Purpose
Provide secure authentication, authoritative role definitions, server-side authorization guards, and baseline Supabase Row Level Security (RLS) enforcement so that every protected operation in Paani Alert is restricted to the correct authenticated role from day one.

Because `water_points` management (F02), maintenance operations (F04), repair verification (F05), and management analytics (F06) depend on verified user identity and role separation, F01 establishes the shared access-control contract before any operational feature is implemented.

### 1.2 In Scope
- Authentication for **Manager** and **Technician** accounts via Supabase Auth (email/password).
- Authoritative `profiles` entity linking each authenticated user to one approved role (`manager` or `technician`).
- Protected route boundaries and post-login role routing.
- Reusable server-side authentication and role-enforcement helpers for Server Components, Server Actions, and Route Handlers.
- Database RLS policies for `profiles` and the mandatory baseline RLS contract that downstream features (F02–F06) must follow.
- Standardized unauthenticated, unauthorized, and fail-closed error handling.
- Session persistence, refresh, expiry handling, and clean logout.
- Security safeguards against role/user-ID spoofing, privilege escalation, credential leakage, and open redirects.

### 1.3 Dependencies and Assumptions
- **Prerequisite:** Basic project scaffold (Next.js App Router, TypeScript strict mode, Tailwind CSS, shadcn/ui, Supabase project and environment variable wiring, Zod, Vitest, `.env.example`) exists before F01 implementation begins.
- **No Unverified Operational Details:** This specification does not assume Saylani's internal staff directory, identity provider, email domain, or organizational hierarchy. Initial demo/MVP accounts are manually provisioned through the Supabase Dashboard.

---

## 2. User Roles and Profiles

### 2.1 Approved Roles
Paani Alert defines exactly **two authenticated roles** and **one unauthenticated actor**:

| Actor | Requires Account | Stored in `profiles.role` | Summary of Access |
|---|---|---|---|
| **Citizen** | No | N/A (not an authenticated role) | Public water-point reporting route (F03) and secure complaint tracking via reference + tracking token (F03). No access to private operational records. |
| **Technician** | Yes | `technician` | Accesses only their own profile and maintenance jobs assigned to them (F04). Cannot manage water points, assign jobs, view unassigned/other technicians' jobs, verify repairs, or access manager analytics. |
| **Manager** | Yes | `manager` | Manages water points (F02), reviews/assigns complaints (F04), verifies/rejects/reopens repairs (F05), and views management analytics (F06). |

No additional roles (e.g., `admin`, `super_admin`, `viewer`, `auditor`) are part of this specification.

### 2.2 `profiles` Entity Requirements
Exact SQL types, column names, triggers, and migration layout will be defined in `plan.md`. Conceptually, each authenticated staff account must have a corresponding `profiles` record containing:

- A unique link to the Supabase Auth user ID (authoritative identity key).
- Full display name (for accountability/UI identification in operational logs).
- Assigned role, strictly constrained to `manager` or `technician` (no null/arbitrary roles permitted for active access).
- Created and updated timestamps.

Explicit MVP schema boundaries:
- **Single-organization only:** Do not include multi-tenancy or `organization_id` fields in the MVP schema.
- **No `is_active` flag in MVP:** Account deactivation relies on Supabase Auth ban/delete rather than an application-level status column.

Rules:
- `profiles.role` is the **single source of truth** for authorization. Client-editable auth user metadata must never be used to authorize actions.
- Initial `manager` and `technician` auth users and their corresponding `profiles` records are **manually provisioned via the Supabase Dashboard**.
- A newly created auth user **must not** gain access until a valid `profiles` row with an allowed role exists (**fail closed**).
- Users must not be able to change their own `role` or identity link.
- A user banned or deleted in Supabase Auth must be rejected by server-side session verification and must not retain access to protected routes or actions.

---

## 3. Authentication Journeys

### 3.1 Manager Sign-In
1. An unauthenticated manager navigates to `/login` (directly or via redirect from a protected `/manager/*` route).
2. The manager enters email and password and submits the form.
3. Input is validated on the client (usability) and server (authoritative, using Zod).
4. Credentials are verified through Supabase Auth.
5. The server fetches the user's authoritative `profiles` record.
6. If valid and `role === 'manager'`, the session is established and the user is redirected to `/manager` (or a validated internal safe `/manager/*` return path).
7. If authentication succeeds **but** the `profiles` record is missing or contains an invalid role, the server **immediately terminates the session and clears auth cookies** (Section 8.5), denies access, and displays a safe, non-leaking configuration error message.
8. On invalid credentials or server error, an understandable, non-leaking error message is displayed with clear loading/error states.

### 3.2 Technician Sign-In
1. An unauthenticated technician navigates to `/login` (directly or via redirect from a protected `/technician/*` route).
2. The technician enters email and password and submits the form.
3. Server validates input and verifies credentials via Supabase Auth.
4. Server fetches the user's authoritative `profiles` record.
5. If valid and `role === 'technician'`, the session is established and the user is redirected to `/technician` (or a validated internal safe `/technician/*` return path).
6. If the technician attempts to access a `/manager/*` route via a return URL, they must not be granted manager access; redirect safely to `/technician` (or `/unauthorized`).
7. If authentication succeeds **but** the `profiles` record is missing or contains an invalid role, the server **immediately terminates the session and clears auth cookies** (Section 8.5), denies access, and displays a safe configuration error message.

### 3.3 Citizen Access (Unauthenticated)
- Citizens **must not** be asked to register or sign in.
- Public citizen routes (to be implemented in F03: QR reporting route and complaint tracking route, placed outside `/manager/*` and `/technician/*`) must remain accessible without a Supabase Auth session.
- Citizens must have **zero** read or write access to `profiles` or any private operational record.

### 3.4 Authenticated User Visiting `/login`
- If an already-authenticated user with a valid `manager` profile visits `/login`, redirect them to `/manager`.
- If an already-authenticated user with a valid `technician` profile visits `/login`, redirect them to `/technician`.
- If an authenticated session has a missing or invalid `profiles` record, **immediately clean up and clear the session server-side** (no redirect loop) and remain on `/login` with a clear, safe account-configuration error message.

### 3.5 Logout
1. An authenticated manager or technician clicks Sign Out.
2. A server-side logout action invalidates the Supabase Auth session and clears session cookies.
3. The user is redirected to `/login`.
4. Any subsequent request to a protected page, Server Action, or Route Handler (including browser Back navigation or cached links) must be rejected as unauthenticated.

---

## 4. Authorization Rules and Protected Routes

### 4.1 Route Access Matrix
F01 establishes the following concrete route conventions:

| Route Pattern | Citizen / Unauthenticated | Technician | Manager |
|---|---|---|---|
| **Public / Citizen routes** (landing & F03 QR reporting / token tracking outside protected prefixes) | Allowed | Allowed | Allowed |
| **`/login`** | Allowed | Redirect to `/technician` | Redirect to `/manager` |
| **`/unauthorized`** | Redirect to `/login` | Allowed | Allowed |
| **`/technician/*`** (assigned jobs, inspection, updates, evidence, mark resolved — F04) | Redirect to `/login` | Allowed (own assigned jobs only) | Denied (redirect to `/unauthorized` / `403`) |
| **`/manager/*`** (water points — F02, review/assign — F04, verification — F05, dashboard — F06) | Redirect to `/login` | Denied (redirect to `/unauthorized` / `403`) | Allowed |
| **Protected APIs / Route Handlers / Server Actions** | `401` / Unauthenticated error | Only technician-allowed operations on own assigned work | Only manager-allowed operations |

> **Strict role-route separation:** Managers monitor repair progress and inspect evidence through `/manager/*` views (F04/F05), not through `/technician/*`. Keeping route prefixes strictly single-role avoids ambiguous authorization checks.

### 4.2 Explicit Permission Matrix (Cross-Feature Authorization Contract)

| Capability | Feature | Citizen (Unauth) | Technician | Manager |
|---|---|---|---|---|
| View `/login` | F01 | Allow | Redirect (`/technician`) | Redirect (`/manager`) |
| Read own `profiles` record | F01 | Deny | Allow | Allow |
| Read other users' `profiles` records | F01 | Deny | Deny (self-only; minimal manager display names exposed via controlled server query/view if needed later) | Allow (to list/assign technicians and display actor names in F04–F06) |
| Update own or others' `profiles.role` | F01 | Deny | Deny | Deny (manual via Supabase Dashboard only) |
| Create/edit/change status of water points | F02 | Deny | Deny | Allow |
| Submit fault report for registered water point | F03 | Allow | Allow (public route) | Allow (public route) |
| Track complaint via valid ref + tracking token | F03 | Allow (matching token only) | Allow (matching token only; staff use `/technician/*`) | Allow (matching token only; staff use `/manager/*`) |
| Browse/list all complaints | F04 | Deny | Deny | Allow (`/manager/*`) |
| View complaint details, progress updates & repair evidence | F04 | Deny | Allow (assigned to self only, via `/technician/*`) | Allow (all complaints, via `/manager/*`) |
| Update repair progress & upload evidence on assigned complaint | F04 | Deny | Allow (assigned to self only) | Deny |
| Access or modify another technician's assigned complaint | F04 | Deny | Deny | Read-only monitoring via `/manager/*`; technician progress mutations denied |
| Review complaint, flag duplicates, set priority, assign technician | F04 | Deny | Deny | Allow |
| Mark assigned job as `Resolved` | F04 | Deny | Allow (assigned to self only) | Deny (only assigned technician marks resolved; manager verifies in F05) |
| Verify/approve/reject/reopen repair closure | F05 | Deny | Deny (never self-approve) | Allow |
| View audit/activity logs | F05 | Deny | Deny (unless scoped own-job history is explicitly approved in F05) | Allow (`/manager/*`) |
| View management dashboard & analytics | F06 | Deny | Deny | Allow (`/manager/*`) |

---

## 5. Server-Side Role Enforcement

1. **Single authoritative identity resolution:** Every protected Server Component, Server Action, and Route Handler must call a shared server-side guard helper (e.g., resolving authenticated user + authoritative `profiles` row).
2. **Role enforcement at entry points:** Every mutation and private data query must explicitly assert the required role (`requireManager`, `requireTechnician`, or `requireAuthenticatedProfile`) before accessing data or running business logic.
3. **Never trust client inputs:** Ignore or reject any client-submitted `userId`, `actorId`, `role`, `assignedTo`, or `verifiedBy` field used for identity or authorization decisions. Always derive the acting user from the server-verified session.
4. **UI checks are not security:** Conditional navigation links, hidden buttons, or client-side redirects exist solely for UX. Removing them must not allow unauthorized operations.
5. **Middleware/proxy role caveat:** Request-level redirects may improve UX for unauthenticated navigation, but Server Components, Server Actions, and Route Handlers must independently re-verify session and role (never rely on middleware alone).
6. **Fail-closed default:** If session lookup fails, profile lookup fails, or role is unrecognized, deny access by default.

---

## 6. Supabase Row Level Security (RLS) Requirements

### 6.1 `profiles` Table Policies (Implemented in F01)
RLS **must** be enabled on `profiles` with default-deny semantics:

1. **Unauthenticated (`anon`):** No `SELECT`, `INSERT`, `UPDATE`, or `DELETE` access to `profiles`.
2. **Authenticated `SELECT`:**
   - A `technician` may read **only** their own `profiles` row (`id = auth.uid()`).
   - A `manager` may read all `profiles` rows (to list/assign technicians and display actor names in F04–F06).
   - If a technician later needs to view a manager's display name (e.g., assignment or verification notes in F04/F05), expose **only** the minimal display name through a controlled, narrowly scoped server query or view—never by widening `profiles` RLS for technicians.
3. **Non-recursive RLS design (mandatory):**
   - A `SELECT` policy on `profiles` **must not** directly subquery `profiles` inline to check whether the caller is a `manager`, as PostgreSQL rejects that with infinite recursion.
   - To enforce manager read access safely without recursion, use a **restricted `SECURITY DEFINER` boolean helper function** (e.g., `is_manager()`) with these security invariants:
     - Takes **no** user-ID or role parameter; derives identity solely from `auth.uid()`.
     - Pinned `search_path` to prevent object shadowing.
     - Reads the authoritative `profiles.role` row and returns `boolean` only (no profile data leaked).
     - `EXECUTE` granted only to `authenticated` (revoked from `anon` / `PUBLIC`).
   - Exact SQL function definition, grants, and migration scripts will be specified in `plan.md`.
   - **Forbidden alternatives:** Never inspect client-writable auth `user_metadata` inside RLS policies, and never use `SUPABASE_SERVICE_ROLE_KEY` as a shortcut to bypass RLS for routine user requests.
   - Server-side handlers must **still** enforce `requireManager()` before querying multiple profiles (defense in depth).
4. **Authenticated `INSERT` / `DELETE`:** Denied for all standard authenticated sessions (`manager` and `technician`). Profile provisioning and removal occur manually via the Supabase Dashboard.
5. **Authenticated `UPDATE`:** Denied for all standard authenticated sessions (`manager` and `technician`) in the MVP, preventing role escalation, identity tampering, or unauthorized cross-profile modification.

### 6.2 Mandatory Baseline RLS Contract for Downstream Features (F02–F06)
Each subsequent feature must enable RLS on every table and storage policy it introduces, adhering to these rules:

- **Default deny:** No table containing operational or personal data may remain without RLS enabled.
- **No public read of private records:** Anonymous callers must never list or read `complaints`, `complaint_assignments`, `complaint_updates`, `activity_logs`, or private storage objects.
- **Technician isolation:** Technicians may only read and update records linked to complaints actively assigned to their authenticated `auth.uid()`. They must never view, enumerate, or mutate another technician's assignments or unassigned complaints.
- **Manager-only privileges:** Assignments, verification approvals/rejections, reopening, and water-point management must be restricted to callers verified as `manager` both on the server and in RLS.
- **No self-approval:** Database and server rules in F05 must guarantee a technician can never verify or close a repair.
- **Service-role restriction:** The Supabase service-role key must never be exposed to client code or used in standard request paths to bypass RLS for user actions.

---

## 7. Unauthorized and Unauthenticated Behavior

| Scenario | Page Navigation Behavior | Server Action / Route Handler Behavior |
|---|---|---|
| **Unauthenticated user** accessing `/manager/*`, `/technician/*`, or `/unauthorized` | Redirect to `/login` (optionally with a validated relative return path). | Return `401 Unauthorized` (Route Handler) or a structured unauthenticated error (Server Action). Do not execute mutations or return private data. |
| **Authenticated `technician`** accessing `/manager/*` (or **`manager`** accessing `/technician/*`) | Redirect to `/unauthorized` (or render HTTP `403` Access Denied view) with a link back to the user's own role home (`/technician` or `/manager`). | Return `403 Forbidden` (Route Handler) or structured forbidden error (Server Action). Do not execute mutations or return cross-role data. |
| **Authenticated user** attempting to access a record outside their scope (e.g., another technician's job in F04) | Show `/unauthorized` / Not Found without leaking the record's contents. | Return `403`/`404` without exposing record details. |
| **Authenticated user with missing/invalid `profiles` row** | **Clean up session immediately** (server-side sign-out + clear auth cookies), fail closed with no redirect loop, and redirect to `/login` displaying a safe account-configuration error message. | **Clean up session immediately** (best-effort sign-out + clear cookies) and return `403 Forbidden` / structured account-configuration error. |
| **Auth / database service temporarily unreachable** | Show a generic, understandable error message with retry option. Fail closed (never fall back to allowing access). | Return `500` / structured safe error without leaking stack traces, SQL errors, or secrets. |

---

## 8. Session Handling and Logout

1. **Session mechanism:** Managed exclusively by Supabase Auth using server-compatible SSR cookie handling (exact library configuration in `plan.md`). Sessions must be readable and verifiable on the server.
2. **Cookie security:** Session cookies must follow secure web defaults (`HttpOnly` where supported by the SSR pattern, `SameSite=Lax` or stricter, `Secure` in production HTTPS environments).
3. **Session refresh:** Expired short-lived access tokens should refresh transparently on valid requests when a valid refresh token exists; invalid or revoked refresh tokens force re-authentication.
4. **Session expiry / revoked user:** When a session expires, becomes invalid, or the user is banned/deleted in Supabase Auth, protected requests fail closed and redirect page navigations to `/login` with a clear message asking the user to sign in again.
5. **Safe session cleanup on missing/invalid profile:** If Supabase Auth succeeds during login—or an existing session is valid—but the user's `profiles` row is missing or has an unrecognized role:
   - Execute server-side sign-out and clear all auth session cookies **before** returning the error or redirect response.
   - Never leave a partial/orphan authenticated session active in the browser.
   - Never assign a fallback/default role or trigger a redirect loop between `/login` and protected routes.
   - Return a safe, generic error (e.g., *"Your account is not configured for access. Contact an administrator."*) without revealing table/column/role internals.
6. **Logout completeness:**
   - Logout executes server-side so session revocation and cookie clearing occur reliably.
   - After logout, accessing `/manager/*` or `/technician/*` via reload, bookmark, or browser Back must not display stale authorized state or allow mutations.
7. **Return-URL safety:** If a `next` / `redirect` parameter is used after login, validate it strictly as a same-origin relative path (starts with a single `/`, not `//`, no scheme/host) and confirm the authenticated role is permitted to access that path (`/manager/*` for managers, `/technician/*` for technicians); otherwise fall back to `/manager` or `/technician`.

---

## 9. Security Requirements

1. **No secret exposure:** Never expose `SUPABASE_SERVICE_ROLE_KEY` or other server secrets to client components, `NEXT_PUBLIC_*` variables, API responses, or version control.
2. **No `.env` commits:** Provide `.env.example` with placeholder keys only; never commit real credentials.
3. **Server-side input validation:** Validate login credentials (email format, non-empty password) and any auth parameters server-side using Zod.
4. **Anti-enumeration login errors:** Invalid email and invalid password must produce the same generic, user-friendly message (e.g., *"Invalid email or password."*).
5. **Safe logging:** Never log passwords, access/refresh tokens, session cookies, or citizen tracking tokens.
6. **Least privilege:** Default all access rules to deny; explicitly allow only the minimum required actions per role.
7. **No mock auth bypasses:** Do not implement hardcoded demo logins, query-string role switches (`?role=manager`), local-storage role flags, or client-side auth stubs that bypass Supabase Auth and RLS.
8. **Accessible, clear UX:** Login and access-denied views must be responsive on mobile and desktop, display clear loading/empty/error states, and provide accessible form labels and validation feedback.
9. **Test account safety:** Any credentials used in automated tests or manually provisioned demo accounts must come from environment variables or local non-committed config, never hardcoded secrets.

---

## 10. Acceptance Criteria and Negative Test Scenarios

### 10.1 Acceptance Criteria
- **AC-01 (Manager Login):** A manually provisioned user with a valid `manager` profile can sign in via `/login` using email/password and lands on `/manager`.
- **AC-02 (Technician Login):** A manually provisioned user with a valid `technician` profile can sign in via `/login` using email/password and lands on `/technician`.
- **AC-03 (No Citizen Account Required):** Unauthenticated public routes remain accessible without redirecting to `/login` or prompting for account creation.
- **AC-04 (Protected Page Redirect):** An unauthenticated visitor navigating directly to `/manager/*`, `/technician/*`, or `/unauthorized` is redirected to `/login` with no private data rendered.
- **AC-05 (Protected Endpoint Rejection):** An unauthenticated request to a protected Server Action or Route Handler is rejected with `401` / unauthenticated error and performs no side effects.
- **AC-06 (Strict Role-Route Enforcement):** An authenticated technician accessing `/manager/*` or a manager-only Server Action/Route Handler is denied (`/unauthorized` / `403`), and an authenticated manager accessing `/technician/*` is denied (`/unauthorized` / `403`), with no unauthorized data leaked or mutation executed.
- **AC-07 (Server-Derived Identity):** Server-side guards resolve both user ID and role exclusively from Supabase Auth + `profiles`, ignoring any client-supplied user ID or role.
- **AC-08 (Non-Recursive RLS on `profiles`):** RLS prevents anonymous users from reading `profiles`, prevents technicians from reading other users' `profiles`, allows managers to read `profiles` via a non-recursive `auth.uid()`-scoped `SECURITY DEFINER` helper (no infinite recursion error), and denies all client `INSERT`, `UPDATE`, and `DELETE` operations on `profiles`.
- **AC-09 (Fail-Closed & Session Cleanup for Missing/Invalid Profile):** If authentication succeeds (or an existing session exists) but the `profiles` row is missing or has an invalid role, the server immediately signs out and clears session cookies, grants no access, avoids redirect loops, and surfaces a safe configuration error.
- **AC-10 (Clean Logout):** Signing out clears the server session and cookies, redirects to `/login`, and causes subsequent protected requests (and browser Back re-requests) to require authentication again.
- **AC-11 (Generic Auth Errors):** Invalid email vs. wrong password return identical, understandable error messages without revealing whether an email exists.
- **AC-12 (Open-Redirect Protection):** External or protocol-relative return URLs (e.g., `https://evil.example`, `//evil.example`) are ignored and fall back to `/manager` or `/technician`.
- **AC-13 (No Service-Role Exposure):** No server-only secret or service-role key is referenced in client-side code, exposed in client bundles, or used to bypass RLS for routine user queries.
- **AC-14 (Cross-Feature RLS Readiness):** The F01 non-recursive RLS helper pattern and authorization contract are reusable by F02–F06 so downstream tables enforce technician isolation and manager-only operations.
- **AC-15 (Responsive & Accessible States):** `/login` and `/unauthorized` handle loading, validation errors, auth failure, and mobile/desktop layouts cleanly.

### 10.2 Negative & Unauthorized-Access Test Scenarios
| ID | Scenario | Expected Result |
|---|---|---|
| **NT-01** | Unauthenticated GET to `/manager/*`, `/technician/*`, or `/unauthorized` | Redirect to `/login`; zero protected content in response. |
| **NT-02** | Unauthenticated call to manager/technician Server Action or API | Rejected (`401` / unauthenticated error); no DB write or data returned. |
| **NT-03** | Technician navigates directly to `/manager/*` | Redirected to `/unauthorized` (`403`); no manager data exposed. |
| **NT-04** | Technician invokes manager-only Server Action/API directly | Rejected (`403` / forbidden error); no mutation performed. |
| **NT-05** | Manager navigates directly to `/technician/*` | Redirected to `/unauthorized` (`403`); strict role-route boundary preserved. |
| **NT-06** | Technician passes `role: "manager"` or manager's `userId` in request payload | Ignored by server; request still evaluated as technician and rejected. |
| **NT-07** | Technician attempts direct Supabase query to read another user's `profiles` row | Blocked by RLS (returns 0 rows / error); no recursion error. |
| **NT-08** | Manager queries `profiles` through RLS policy | Succeeds with non-recursive policy check (no PostgreSQL infinite recursion error). |
| **NT-09** | Anonymous client attempts direct Supabase `SELECT` on `profiles` or executes manager-check helper | Blocked by RLS / revoked `EXECUTE` privilege (0 rows / error). |
| **NT-10** | Technician or manager attempts direct Supabase `INSERT`, `UPDATE` (e.g., `role`), or `DELETE` on `profiles` | Blocked by RLS (denied). |
| **NT-11** | Authenticated user with no `profiles` row or invalid role logs in or hits protected route | Session immediately revoked and cookies cleared server-side; fail closed to `/login` (or `403` for API/action) with safe error and no redirect loop. |
| **NT-12** | Login with unknown email vs. wrong password for existing email | Identical generic error message; no account enumeration. |
| **NT-13** | Login submission with empty/malformed email or empty password | Server-side Zod validation rejects input with clear field error. |
| **NT-14** | Login with `?next=https://example.com` or `?next=//example.com` | Ignored; redirected to safe role landing route (`/manager` or `/technician`). |
| **NT-15** | Technician logs in with `?next=/manager/water-points` | Does not grant manager access; lands on `/technician` (or `/unauthorized`). |
| **NT-16** | Reuse stale browser session/page after logout or Supabase Auth user ban/delete | Protected request fails closed and redirects to `/login` / returns `401`. |
| **NT-17** | Auth user's client-writable `user_metadata.role` is set to `manager` while `profiles.role` is `technician` | Server and RLS authorize using `profiles.role` only (`technician`); manager access denied. |

---

## 11. Explicit Out-of-Scope Items

The following items are **excluded** from F01 to protect the 8-hour hackathon constraint and avoid inventing unrequested features:

- Citizen account creation, login, or citizen profiles.
- Public self-service registration / signup for managers or technicians.
- In-app user management UI (creating, editing, deleting, or changing roles of staff accounts) — initial provisioning is manual via Supabase Dashboard.
- Application-level account deactivation (`is_active` column) — deactivation relies on Supabase Auth ban/delete.
- Password reset / account recovery email flow (deferred beyond the 8-hour MVP).
- Self-service profile editing (including display-name updates).
- Additional roles beyond `manager` and `technician` (e.g., `admin`, `super_admin`, `supervisor`).
- Multi-tenancy / organization fields or switching (MVP is single-organization).
- OAuth / social login, SSO, magic links, phone OTP, or MFA/2FA.
- Custom dynamic RBAC / permission-builder UI.
- Audit logging table for auth events (complaint/maintenance `activity_logs` are introduced with complaint operations in F03–F05).
- Operational features belonging to F02–F07 (water points, QR reporting, complaint tracking tokens, maintenance operations, verification, analytics dashboard, AI assistance).

---

## 12. Remaining Unresolved Decisions (To Finalize in `plan.md` / Later Features)

All major F01 product decisions are now resolved. Remaining implementation-level or cross-feature items:

1. **Exact SQL implementation of the non-recursive `profiles` RLS helper:** Finalize function name, schema placement, pinned `search_path`, and `GRANT`/`REVOKE` statements in `plan.md`.
2. **Session cookie/SSR library details and token refresh behavior:** Exact `@supabase/ssr` setup, cookie flags, and Next.js request-layer integration to be specified in `plan.md`.
3. **Technician visibility of own-job audit notes & manager display names (F04/F05):** Confirm during F04/F05 spec design whether technicians need to see a manager's display name on assignment/verification notes; if yes, expose only that minimal display name via controlled server query/view without relaxing `profiles` RLS.
4. **Operational data-sharing details with Saylani (non-blocking for F01):** Real staff emails/accounts, equipment procedures, and organizational deployment approvals remain unverified per [client-brief.md](../../client-brief.md) §11 and must not be assumed.

---

## 13. Approved Refinement: Manager-Controlled Technician Onboarding

**Status:** Implemented (live invite email delivery pending Product Owner Supabase configuration)

### 13.1 Purpose & Scope
Allows authenticated **Managers** to invite new **Technicians** from `/manager/technicians` (sidebar label: **Staff**) without modifying existing login, role guards, proxy behavior, or `public.profiles` RLS policies.

### 13.2 Manager Invitation Workflow
1. Manager opens `/manager/technicians` (`requireManager()` enforced server-side).
2. Manager opens **Add Technician** and submits Full Name and Email.
3. `inviteTechnicianAction` verifies `requireActionRole("manager")`, validates fields with Zod, checks duplicate emails, calls `inviteUserByEmail()` via the server-only Admin client (`src/lib/supabase/admin.ts`), and inserts the authoritative `public.profiles` row strictly with `role: "technician"`.
4. Any client-submitted `role` field is ignored. Authorization role is never written into `user_metadata`.
5. If inserting `public.profiles` fails after Auth account creation, the server deletes the newly invited Auth account via `deleteUser()` to avoid orphan users.

### 13.3 Technician Activation Workflow
1. Invited Technician clicks the Supabase email link pointing to `/auth/confirm?token_hash=...&type=invite&next=/auth/set-password`.
2. `/auth/confirm` verifies the token via `verifyOtp` (or `exchangeCodeForSession` if a `code` param is present) and redirects only to allowlisted internal paths.
3. `/auth/set-password` verifies the active session via `auth.getUser()`, validates password strength and confirmation (`setPasswordSchema`), confirms a valid `public.profiles` row exists, updates the password, and redirects to `/technician`.
4. Technicians cannot access `/manager/technicians`, invite staff, or modify any `profiles.role`.

### 13.4 Required Supabase Configuration (Not Yet Set in `.env.local`)
- Add `SUPABASE_SERVICE_ROLE_KEY` (server-only, never `NEXT_PUBLIC_*`) to `.env.local`.
- Optionally add `NEXT_PUBLIC_APP_URL` to `.env.local` for canonical invite redirect URLs.
- Add `<app-origin>/auth/confirm` to **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**.
- Because `inviteUserByEmail()` does not use PKCE, configure the **Invite user** email template link as:  
  `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/auth/set-password`
- If `SUPABASE_SERVICE_ROLE_KEY` is absent, the UI displays a truthful setup notice, disables invitation submission, and shows profile-only directory rows without faking invitation success.
