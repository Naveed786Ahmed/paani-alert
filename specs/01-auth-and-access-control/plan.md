# Technical Plan: F01 — Authentication and Access Control

**Feature ID:** `01-auth-and-access-control`  
**Status:** Draft — Pending Approval  
**Specification:** [spec.md](./spec.md) (Approved)  
**Source Documents:** [client-brief.md](../../client-brief.md), [TECH-REQUIREMENTS.md](../../TECH-REQUIREMENTS.md), [AGENTS.md](../../AGENTS.md)

> **Greenfield Note:** The repository currently contains only documentation and empty `specs/` and `tests/` directories (no `package.json` or app source yet). This plan separates **Pre-F01 Bootstrap** prerequisites from **F01 feature files** so nothing is silently assumed to exist.

---

## 1. Technical Architecture & Authentication Flow

### 1.1 Modular Monolith Layers for F01
All authentication and authorization executes **server-side** using Next.js App Router + `@supabase/ssr` + Supabase Auth + PostgreSQL RLS. No browser Supabase client is created in F01, keeping session cookies strictly server-managed (`HttpOnly`).

```text
Browser (Forms / Navigation)
   │
   ▼
Next.js Request Layer (middleware.ts / proxy.ts)
   ├─ Refreshes Supabase SSR session cookies via auth.getUser()
   ├─ Redirects unauthenticated hits on /manager/*, /technician/*, /unauthorized → /login
   ├─ If authenticated but profile missing/invalid → signs out + clears cookies + redirects → /login?error=account_not_configured
   └─ Performs UX-only role redirects on /login and cross-role prefixes
   │
   ▼
Application Layer (Server Actions / Route Handlers / Server Components)
   ├─ Zod validation (login form input, safe return URLs)
   ├─ Server guards: getVerifiedAuthContext(), requireAuthenticatedProfile(), requireManager(), requireTechnician()
   ├─ Re-verifies auth.getUser() + authoritative public.profiles row on every call (never trusts middleware alone)
   └─ Fails closed on missing/invalid profile, banned user, or service errors
   │
   ▼
Data Layer (Supabase Auth + PostgreSQL with RLS)
   ├─ auth.users (managed by Supabase Auth; manual dashboard provisioning)
   ├─ public.profiles (single source of truth for role: 'manager' | 'technician')
   └─ private.is_manager() (restricted SECURITY DEFINER helper; non-recursive RLS)
```

### 1.2 End-to-End Flows

**Login Flow (`POST` via Server Action `loginAction`):**
1. Validate `{ email, password, next? }` server-side with Zod (`loginSchema`).
2. Call `supabase.auth.signInWithPassword({ email, password })` using the SSR server client.
   - Any auth error returns the generic message: `"Invalid email or password."` (anti-enumeration, `AC-11`, `NT-12`).
3. Query `public.profiles` for `id = authUser.id` (selecting `id, full_name, role`).
4. **If profile is missing, query fails, or `role` is not `'manager' | 'technician'`:**
   - Immediately call `supabase.auth.signOut()` and clear all Supabase SSR auth cookies **before** returning (`AC-09`, `NT-11`).
   - Return safe generic error: `"Your account is not configured for access. Contact an administrator."`
5. If valid:
   - Validate optional `next` with `sanitizeReturnPath(next, profile.role)` (same-origin single-slash relative path matching role prefix).
   - Redirect to validated path or role default (`/manager` or `/technician`).

**Protected Request Flow (Page / Server Action / Route Handler):**
1. Request passes through `middleware.ts` (see Section 5 & Section 6 for cookie refresh and cleanup).
2. Protected Server Component, Server Action, or Route Handler independently calls `requireManager()` or `requireTechnician()`.
3. Guard calls `supabase.auth.getUser()` (**never** `getSession()`), verifying the JWT with Supabase Auth so expired, revoked, banned, or deleted accounts fail immediately (`NT-16`).
4. Guard fetches `public.profiles` for `user.id` and asserts role equality.
5. Client-supplied `userId`, `actorId`, `role`, or `user_metadata.role` values are never read for authorization (`AC-07`, `NT-06`, `NT-17`).

**Logout Flow (Server Action `logoutAction`):**
1. Authenticated user triggers `logoutAction`.
2. Server calls `supabase.auth.signOut({ scope: 'local' })` (or global—see Section 6.3) and clears auth cookies.
3. Redirects to `/login`.

---

## 2. `profiles` Database Schema & Migration Strategy

### 2.1 Schema Design
- Single-organization MVP: **no** `organization_id` column.
- No `is_active` column: deactivation relies on Supabase Auth ban/delete.
- Provisioning is **manual via Supabase Dashboard** (no auto-signup trigger creating default roles—prevents unintended privilege creation).
- Role uses a strict `CHECK` constraint (simpler to evolve in PostgreSQL migrations than a custom `ENUM`, while equally strict).

```sql
-- Migration: supabase/migrations/20261225000001_f01_auth_and_profiles.sql

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 1 and 120),
  role text not null check (role in ('manager', 'technician')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'Authoritative single-organization staff profiles and roles for Paani Alert. Provisioned manually via Supabase Dashboard.';
```

*(Note: Keep `updated_at` trigger minimal—or set via a tiny `set_updated_at()` trigger function—so dashboard edits track modification time cleanly.)*

```sql
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();
```

### 2.2 Migration & Manual Provisioning Strategy
- Store SQL migrations under `supabase/migrations/` in chronological order (`20261225000001_f01_auth_and_profiles.sql`).
- Apply migrations via Supabase CLI (`supabase db push`) or Supabase Dashboard SQL Editor executed as the owning role (`postgres`).
- Provision initial demo/test `manager` and `technician` accounts manually:
  1. Create auth user in **Supabase Dashboard → Authentication → Users** (email + password, email confirmed).
  2. Copy the generated user UUID.
  3. Insert matching row in **Table Editor / SQL Editor** into `public.profiles (id, full_name, role)`.
- Document this exact non-secret procedure in `supabase/README.md` or inline migration comments if needed (no real emails/passwords committed).

---

## 3. Non-Recursive RLS Implementation (`SECURITY DEFINER` Helper)

### 3.1 Why `private.is_manager()`
Querying `public.profiles` directly inside a `public.profiles` RLS `SELECT` policy causes PostgreSQL infinite recursion (`42P17`). Placing a restricted `SECURITY DEFINER` boolean helper in a **non-API-exposed `private` schema**:
- Eliminates recursion cleanly (executes with definer's table-owner `BYPASSRLS` privileges).
- Keeps `private` excluded from PostgREST exposed schemas (`public`, `graphql_public`), reducing external RPC surface.
- Uses `public.profiles.role` as the **only** source of truth (never `auth.users.raw_user_meta_data`).
- Takes **no** parameters (caller cannot probe other users' roles).
- Returns `boolean` only (no PII or profile rows leaked).
- Works identically across F01 and downstream tables in F02–F06.

### 3.2 Exact SQL Design (Schema, Helper, Ownership, `search_path`, `GRANT`/`REVOKE`)

```sql
-- 1. Non-exposed private schema for internal RLS helpers
create schema if not exists private;

revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- 2. Restricted SECURITY DEFINER helper (run migration as database owner: postgres)
create or replace function private.is_manager()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'manager'
  );
$$;

-- 3. Lock down execution explicitly
alter function private.is_manager() owner to postgres;
revoke all on function private.is_manager() from public, anon;
grant execute on function private.is_manager() to authenticated;

-- 4. Enable RLS on public.profiles (default-deny)
alter table public.profiles enable row level security;

-- Defensive table-level privilege tightening (RLS also enforces this)
revoke all on table public.profiles from public, anon;
revoke insert, update, delete on table public.profiles from authenticated;
grant select on table public.profiles to authenticated;

-- 5. Policies: SELECT only for authenticated users (self OR verified manager)
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_select_manager"
  on public.profiles
  for select
  to authenticated
  using ((select private.is_manager()));
```

### 3.3 Security & RLS Verification Notes
- **Ownership:** `private.is_manager()` is owned by `postgres` (Supabase's default migration role with `BYPASSRLS`). Do **not** apply `FORCE ROW LEVEL SECURITY` on `public.profiles`, or the definer lookup would recurse under forced RLS.
- **`search_path`:** Set to empty string (`''`) and every reference (`public.profiles`, `auth.uid()`) is schema-qualified, preventing search-path shadowing attacks.
- **No `INSERT`/`UPDATE`/`DELETE` policies:** Combined with `REVOKE`, all client mutations on `public.profiles` are denied (`NT-10`).
- **Anonymous access:** Both `REVOKE` on schema/function/table and `to authenticated` policy targeting block `anon` completely (`NT-09`).
- **No service-role shortcut:** Application code never uses `SUPABASE_SERVICE_ROLE_KEY` for user requests; server handlers still run `requireManager()` before reading multiple profiles (defense in depth).
- **Downstream F02–F06 contract:** Reuse `(select private.is_manager())` in manager-only RLS policies on `water_points`, `complaints`, `complaint_assignments`, `complaint_updates`, `activity_logs`, and private Storage buckets.

*(Note: Wrapping `auth.uid()` and `private.is_manager()` in `(select ...)` is Supabase's recommended initPlan optimization so PostgreSQL evaluates the function once per statement rather than per row.)*

---

## 4. Server-Side Authorization Helpers

### 4.1 Types (`src/lib/auth/types.ts`)
```ts
export type AppRole = 'manager' | 'technician';

export interface VerifiedProfile {
  id: string;
  fullName: string;
  role: AppRole;
}

export interface AuthContext {
  userId: string;
  email: string | null;
  profile: VerifiedProfile;
}

export type AuthFailureCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'INVALID_PROFILE'
  | 'SERVICE_ERROR';
```

### 4.2 Authoritative Guards (`src/lib/auth/guards.ts`)
Server-only module (`import 'server-only'`) exposing focused helpers:

- **`getVerifiedAuthContext(options?: { cleanupOnInvalidProfile?: boolean })`**:
  1. Calls `supabase.auth.getUser()`.
     - If missing user or auth error → returns `{ ok: false, code: 'UNAUTHENTICATED' }` (or `'SERVICE_ERROR'` for transient non-auth network/5xx failures — fails closed either way).
  2. Queries `public.profiles` selecting `id, full_name, role` where `id = user.id`.
     - If DB query fails unexpectedly → returns `{ ok: false, code: 'SERVICE_ERROR' }`.
     - If row is missing or `role` fails runtime guard (`role !== 'manager' && role !== 'technician'`) → if `cleanupOnInvalidProfile` is true (allowed in Server Actions & Route Handlers, **not** Server Components — see Section 11 Technical Flag), calls `supabase.auth.signOut()` and returns `{ ok: false, code: 'INVALID_PROFILE' }`.
  3. Returns `{ ok: true, context: { userId, email, profile } }`.

- **Page-level Server Component guards** (call `redirect(...)` on failure, never return private data):
  - `requirePageProfile()` → redirects to `/login` (`UNAUTHENTICATED`), `/login?error=account_not_configured` (`INVALID_PROFILE`), or renders safe error boundary (`SERVICE_ERROR`).
  - `requirePageRole(expectedRole: AppRole)` → calls `requirePageProfile()`; if `profile.role !== expectedRole`, redirects to `/unauthorized`.
  - `requireManager()` → convenience wrapper for `requirePageRole('manager')`.
  - `requireTechnician()` → convenience wrapper for `requirePageRole('technician')`.

- **Server Action / Route Handler guards** (return structured error or `NextResponse` with HTTP status, **never** redirect unexpectedly inside JSON APIs):
  - `requireActionRole(expectedRole: AppRole)` → uses `cleanupOnInvalidProfile: true`; returns discriminated result `{ ok: true, context }` or `{ ok: false, code, message }`.
  - `requireApiRole(expectedRole: AppRole)` → uses `cleanupOnInvalidProfile: true`; returns `{ ok: true, context }` or `{ ok: false, response }` where `response` is `401` (`UNAUTHENTICATED`), `403` (`FORBIDDEN` / `INVALID_PROFILE`), or `500` (`SERVICE_ERROR`) with safe non-leaking JSON body.

### 4.3 Role-Aware Return URL Validator (`src/lib/auth/redirects.ts`)
Pure, easily unit-tested module:
- `getRoleHome(role: AppRole): '/manager' | '/technician'`
- `isPathAllowedForRole(pathname: string, role: AppRole): boolean`
  - `/manager` or `/manager/...` → only `manager`
  - `/technician` or `/technician/...` → only `technician`
- `sanitizeReturnPath(rawNext: unknown, role?: AppRole): string | null`
  - Rejects non-strings, empty strings, backslashes (`\`), control characters, anything not starting with exactly one `/` (`!s.startsWith('/') || s.startsWith('//')`), anything containing `://`, or auth/error routes (`/login`, `/unauthorized`).
  - Parses against a fixed dummy origin (`new URL(s, 'http://localhost')`) and asserts `parsed.origin === 'http://localhost'` to block encoded host tricks (`/%2f%2fevil.com`, etc.).
  - When `role` is provided, returns `pathname + search` only if `isPathAllowedForRole(parsed.pathname, role)` is true; otherwise returns `getRoleHome(role)` (`AC-12`, `NT-14`, `NT-15`).

### 4.4 Input Validation (`src/lib/auth/validation.ts`)
- `loginSchema` (Zod):
  - `email`: trimmed, valid email format, lowercased.
  - `password`: non-empty string (do **not** enforce new-password complexity rules on sign-in).
  - `next`: optional string.
- Never log raw passwords or tokens on validation failure.

---

## 5. Next.js Route Protection & Role-Based Redirects

### 5.1 Route Structure
| Path | Access | Component / Purpose |
|---|---|---|
| `/` | Public | Minimal landing / placeholder navigation (no private data). |
| `/login` | Public (unauth) | Sign-in page. Redirects valid authenticated users to `/manager` or `/technician`. |
| `/unauthorized` | Authenticated only | Clear access-denied page with role-appropriate back link and Sign Out. Redirects unauthenticated users to `/login`. |
| `/manager` & `/manager/*` | `manager` only | Protected layout (`src/app/(protected)/manager/layout.tsx`) calling `requireManager()`. Minimal landing shell for F01 (links ready for F02–F06 placeholders without building those features). |
| `/technician` & `/technician/*` | `technician` only | Protected layout (`src/app/(protected)/technician/layout.tsx`) calling `requireTechnician()`. Minimal landing shell for F01 (ready for F04 assigned-jobs view). |
| Future F03 public routes | Public | Will live outside `/manager/*` and `/technician/*` so middleware never intercepts citizens. |

### 5.2 Middleware / Proxy Logic (`src/middleware.ts` — or `src/proxy.ts` on Next.js 16)
Matchers skip static assets (`_next/static`, `_next/image`, `favicon.ico`, image extensions). For matching routes:
1. Build SSR Supabase client wired to `request.cookies` and mutable `response.cookies`.
2. Call `supabase.auth.getUser()` to verify and refresh the session token if needed.
3. For protected prefixes (`/manager`, `/technician`, `/unauthorized`) and `/login`:
   - **If unauthenticated:**
     - On `/login` → allow.
     - On `/manager/*` or `/technician/*` → redirect to `/login?next=<encoded relative path>`.
     - On `/unauthorized` → redirect to `/login`.
   - **If authenticated:**
     - Fetch `public.profiles` (`role`) for `user.id`.
     - **If missing or invalid role:** Call `supabase.auth.signOut()` on the middleware client (writes cleared cookies directly onto the `NextResponse`), then redirect to `/login?error=account_not_configured` (or pass through on `/login` with cleared cookies so **no redirect loop** occurs!).
     - **On `/login`:** Redirect valid `manager` → `/manager`, valid `technician` → `/technician`.
     - **On `/manager/*` as `technician`:** Redirect to `/unauthorized`.
     - **On `/technician/*` as `manager`:** Redirect to `/unauthorized`.
     - **On `/unauthorized`:** Allow.
4. On any other public route: return refreshed response without requiring authentication (`AC-03`).

*(Defense in depth: Layouts, Server Components, Server Actions, and Route Handlers still call their own `require*()` guards—middleware is never the sole security gate.)*

### 5.3 Safe Cross-Role `/unauthorized` Behavior
- Renders HTTP `200` page via redirect (or clean Access Denied UI) explaining the user lacks permission for that section, without leaking any data from the denied route.
- Provides a primary link back to the user's own home (`/manager` or `/technician`) and a Sign Out button.
- Note: Route Handlers / Server Actions return true HTTP `403` / structured `FORBIDDEN` error (`NT-04`).

---

## 6. Supabase SSR Session, Cookies, Refresh & Logout Handling

### 6.1 Environment Configuration
`.env.example` (no real values committed):
- `NEXT_PUBLIC_SUPABASE_URL=`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY=` — standardize one name matching the installed Supabase project dashboard during bootstrap)
- Server-only (optional for F01, **never** `NEXT_PUBLIC_*`, **not** imported in app code for F01): omit `SUPABASE_SERVICE_ROLE_KEY` from runtime code in F01 so accidental usage is impossible.

Create `src/lib/supabase/env.ts` to validate required public URL & anon/publishable key with Zod at runtime (clear error if misconfigured).

### 6.2 SSR Client & Cookie Options (`src/lib/supabase/server.ts`, `src/lib/supabase/middleware.ts`)
Because F01 performs all auth strictly server-side with **no** browser Supabase client:
- Apply hardened cookie defaults on every `setAll` cookie write:
  - `httpOnly: true`
  - `sameSite: 'lax'`
  - `secure: process.env.NODE_ENV === 'production'`
  - `path: '/'`
- In `src/lib/supabase/server.ts`, wrap `cookieStore.set(...)` in a `try/catch` (official `@supabase/ssr` pattern) so read-only Server Components don't crash if Supabase attempts a refresh write—middleware owns refresh writes on page navigations.
- In `src/lib/supabase/middleware.ts`, propagate all updated cookies onto **both** the cloned request headers and the returned `NextResponse` (including redirect responses when clearing cookies during sign-out/cleanup!). **Critical bug check:** When redirecting after `signOut()`, copy cleared cookies onto the `NextResponse.redirect(...)` object, otherwise the browser keeps the stale cookie!

### 6.3 Refresh, Expiry & Logout Semantics
- **Refresh:** Handled transparently on each matched request via `middleware.ts` calling `auth.getUser()`.
- **Expiry / Banned / Deleted user:** `auth.getUser()` rejects the token against Supabase Auth → middleware clears invalid cookies and redirects to `/login?error=session_expired` (or safe sign-in prompt). Server Actions/Route Handlers return `401`.
- **Logout (`logoutAction`):** Calls `await supabase.auth.signOut({ scope: 'local' })` (invalidates current session token on server and clears browser cookies via `setAll`) and redirects to `/login`. (`global` scope is unnecessary here since logging out one demo tab shouldn't unexpectedly invalidate another tester's session sharing a demo login during a hackathon; note as minor trade-off.)
- **Cache safety:** Protected layouts export `export const dynamic = 'force-dynamic';` and rely on dynamic server cookie checks so stale authenticated pages are not served from Next.js router/full-route cache after logout (`NT-16`).

---

## 7. Login & Unauthorized UI Components

Keep UI clean, accessible, mobile-first, and built with Tailwind CSS + shadcn/ui (no decorative bloat).

| Component | Location | Responsibilities |
|---|---|---|
| `LoginForm` (`'use client'`) | `src/components/auth/login-form.tsx` | Email & password inputs with accessible `<label>` / `aria-invalid` / `aria-describedby`, hidden `next` field, `useActionState` binding to `loginAction`, pending/loading button state, inline field validation errors, generic auth error alert. Reads safe error banners (`account_not_configured`, `session_expired`) via mapped dictionary in Server Component (never renders raw query text — avoids XSS/phishing spoofing). |
| `SignOutButton` (`'use client'` or form) | `src/components/auth/sign-out-button.tsx` | Minimal `<form action={logoutAction}>` button with pending state; usable on `/manager`, `/technician`, and `/unauthorized`. |
| `RoleShell` (Server Component) | `src/components/auth/role-shell.tsx` | Minimal responsive header showing app title ("Paani Alert"), authenticated user's display name + role badge, and `SignOutButton` for F01 protected areas. |
| `/login` page | `src/app/login/page.tsx` | Server Component passing sanitized `next` and allowlisted `error` key (`account_not_configured` \| `session_expired`) into `LoginForm`. |
| `/unauthorized` page | `src/app/unauthorized/page.tsx` | Calls `requirePageProfile()`, shows understandable Access Denied copy, link back to `getRoleHome(profile.role)`, and `SignOutButton`. |

---

## 8. Testing Strategy (All 15 ACs & 17 NTs)

| Layer | Tool | Coverage |
|---|---|---|
| **Unit / Server Logic** | Vitest | `loginSchema` (`NT-13`), `sanitizeReturnPath` / `isPathAllowedForRole` (`AC-12`, `NT-14`, `NT-15`), `getVerifiedAuthContext` + `requireActionRole` + `requireApiRole` with mocked Supabase client covering `UNAUTHENTICATED` (`AC-05`, `NT-02`), `FORBIDDEN` (`AC-06`, `NT-04`), spoofed payload/role & `user_metadata` ignored (`AC-07`, `NT-06`, `NT-17`), `INVALID_PROFILE` triggers `signOut()` cleanup (`AC-09`, `NT-11`), `SERVICE_ERROR` fails closed, `loginAction` anti-enumeration generic error (`AC-11`, `NT-12`), `logoutAction` calls `signOut` (`AC-10`), and static scan confirming no `SUPABASE_SERVICE_ROLE_KEY` in `src/` client files (`AC-13`). |
| **Database / RLS Integration** | SQL test script (`tests/rls/f01-profiles.sql` or Vitest against Supabase test DB) | Real PostgreSQL verification against migrated schema: `anon` `SELECT` blocked & `private.is_manager()` execute denied (`NT-09`), technician `SELECT` self succeeds & other user returns 0 rows (`NT-07`), manager `SELECT` all succeeds without recursion error (`AC-08`, `NT-08`), `INSERT`/`UPDATE`/`DELETE` denied for both roles (`NT-10`), `user_metadata.role = 'manager'` with `profiles.role = 'technician'` still resolves `false` (`NT-17`). |
| **E2E Critical Paths** | Playwright | Manager login → `/manager` (`AC-01`); Technician login → `/technician` (`AC-02`); unauthenticated public `/` accessible (`AC-03`); unauthenticated `/manager`, `/technician`, `/unauthorized` → `/login` (`AC-04`, `NT-01`); technician → `/manager` blocked to `/unauthorized` (`AC-06`, `NT-03`); manager → `/technician` blocked to `/unauthorized` (`AC-06`, `NT-05`); open redirect ignored (`AC-12`, `NT-14`, `NT-15`); logout + Back/re-request → `/login` (`AC-10`, `NT-16`); invalid creds generic error (`AC-11`, `NT-12`); responsive/loading/error states (`AC-15`); missing-profile user login → session cleared + safe error (`AC-09`, `NT-11`). Credentials supplied via untracked `.env.test` / environment variables only. |

---

## 9. Files to Create or Modify

### 9.1 Pre-F01 Bootstrap Prerequisites (Separate Setup Step)
*Not part of F01 feature logic, required because the repo is currently empty:*
- `package.json`, `tsconfig.json` (`strict: true`), `next.config.*`, `postcss.config.*`, `eslint.config.*`
- `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx` (minimal public landing page)
- `src/components/ui/*` (minimal shadcn/ui `button`, `input`, `label`, `card`, `alert`, `badge`)
- `vitest.config.ts`, `playwright.config.ts`
- `.env.example` (placeholder keys only) and confirm `.env*` (except `.env.example`) is in `.gitignore`

### 9.2 F01 Files to Create
| File | Responsibility |
|---|---|
| `supabase/migrations/20261225000001_f01_auth_and_profiles.sql` | Creates `public.profiles`, `updated_at` trigger, `private` schema, restricted `private.is_manager()`, grants/revokes, and non-recursive RLS policies. |
| `src/lib/supabase/env.ts` | Zod-validated access to public Supabase URL & anon/publishable key. |
| `src/lib/supabase/server.ts` | Server-side `@supabase/ssr` client factory with hardened `HttpOnly` cookie defaults. |
| `src/lib/supabase/middleware.ts` | Request/response SSR Supabase client helper that safely copies refreshed and cleared cookies onto `NextResponse` (including redirects). |
| `src/lib/auth/types.ts` | `AppRole`, `VerifiedProfile`, `AuthContext`, and `AuthFailureCode` types. |
| `src/lib/auth/validation.ts` | Zod `loginSchema` and allowlisted login error-message map. |
| `src/lib/auth/redirects.ts` | `getRoleHome`, `isPathAllowedForRole`, and open-redirect-safe `sanitizeReturnPath`. |
| `src/lib/auth/guards.ts` | `server-only` guards: `getVerifiedAuthContext`, `requirePageProfile`, `requireManager`, `requireTechnician`, `requireActionRole`, `requireApiRole`. |
| `src/lib/auth/actions.ts` | Server Actions: `loginAction` (with immediate cleanup on missing/invalid profile) and `logoutAction`. |
| `src/middleware.ts` | Route protection, session refresh, cookie-clearing cleanup on missing/invalid profile, and UX role redirects *(rename to `src/proxy.ts` if Next.js 16 is installed in bootstrap)*. |
| `src/components/auth/login-form.tsx` | Accessible client login form with loading/validation/error states. |
| `src/components/auth/sign-out-button.tsx` | Server-action logout trigger with pending state. |
| `src/components/auth/role-shell.tsx` | Minimal authenticated layout header (app name, display name, role badge, sign-out). |
| `src/app/login/page.tsx` | Public sign-in route passing sanitized `next` and allowlisted error key. |
| `src/app/unauthorized/page.tsx` | Authenticated Access Denied route with role-safe home link and sign-out. |
| `src/app/(protected)/manager/layout.tsx` | `force-dynamic` layout calling `requireManager()` + `RoleShell`. |
| `src/app/(protected)/manager/page.tsx` | Minimal manager landing placeholder (no F02–F06 features). |
| `src/app/(protected)/technician/layout.tsx` | `force-dynamic` layout calling `requireTechnician()` + `RoleShell`. |
| `src/app/(protected)/technician/page.tsx` | Minimal technician landing placeholder (no F04 features). |
| `tests/unit/auth-redirects.test.ts` | Tests for `sanitizeReturnPath`, `getRoleHome`, and `isPathAllowedForRole`. |
| `tests/unit/auth-validation.test.ts` | Tests for `loginSchema` and error-code mapping. |
| `tests/unit/auth-guards.test.ts` | Tests for guards, missing-profile cleanup, spoofed payloads, `user_metadata` ignored, outage fail-closed. |
| `tests/unit/auth-actions.test.ts` | Tests for `loginAction` (anti-enumeration, cleanup) and `logoutAction`. |
| `tests/unit/no-service-role-leak.test.ts` | Static assertion that no service-role key is referenced in `src/`. |
| `tests/rls/f01-profiles.sql` | Verification script for `public.profiles` RLS and `private.is_manager()` permissions. |
| `tests/e2e/f01-auth.spec.ts` | Playwright E2E coverage for `AC-01`–`AC-06`, `AC-09`–`AC-12`, `AC-15`, and core `NT-*` scenarios. |

---

## 10. Dependencies & Implementation Order

### 10.1 Dependencies
- Runtime: `next`, `react`, `react-dom`, `@supabase/supabase-js`, `@supabase/ssr`, `zod`, `server-only`, Tailwind CSS, shadcn/ui primitives (no extra auth libraries needed).
- Dev/Test: `typescript`, `vitest`, `@playwright/test`.

### 10.2 Implementation Sequence
1. **Pre-F01 Bootstrap:** Scaffold Next.js App Router (TS strict), Tailwind, shadcn/ui basics, `.env.example`, Vitest, Playwright, and confirm `.gitignore`.
2. **Database & RLS:** Apply `20261225000001_f01_auth_and_profiles.sql` to Supabase; manually provision 1 manager, 1 technician, and (temporarily for testing) 1 auth-only user without a profile row.
3. **Verify RLS first:** Run `tests/rls/f01-profiles.sql` to prove non-recursive manager read, technician self-only read, `anon` denial, and mutation denial.
4. **Core Auth Utilities:** Create `env.ts`, `server.ts`, `middleware.ts` helper, `types.ts`, `validation.ts`, `redirects.ts`.
5. **Unit Tests (Pure Logic):** Write & run `auth-redirects.test.ts`, `auth-validation.test.ts`, `no-service-role-leak.test.ts`.
6. **Guards & Server Actions:** Implement `guards.ts` and `actions.ts`; write & run `auth-guards.test.ts` and `auth-actions.test.ts`.
7. **Middleware & Routes/UI:** Wire `src/middleware.ts`, auth UI components, `/login`, `/unauthorized`, `/manager`, and `/technician`.
8. **E2E Verification:** Run `tests/e2e/f01-auth.spec.ts` (including banned/deleted user check if testing manually), `tsc --noEmit`, lint, and build.

---

## 11. Flagged Technical Nuances & Remaining Risks

1. **Next.js Server Components cannot clear cookies (spec §7 / §8.5 nuance):**
   - Server Components throw if `cookies().delete()` is called during render. Therefore, automatic session cleanup on existing sessions with a missing/invalid profile executes in **`src/middleware.ts`** (for page navigations) and directly inside **Server Actions / Route Handlers** (for login and API/action calls). Server Component guards still fail closed and redirect without rendering private data.
2. **Cookie clearing on `NextResponse.redirect`:**
   - A common `@supabase/ssr` bug is calling `signOut()` and returning a fresh `NextResponse.redirect(...)` without copying the cleared `Set-Cookie` headers onto it, leaving the browser logged in. The helper in `src/lib/supabase/middleware.ts` must explicitly copy cookie mutations onto redirect responses, verified by `NT-11` and `NT-16`.
3. **Next.js 15 (`middleware.ts`) vs. Next.js 16 (`proxy.ts`):**
   - No `package.json` exists yet; confirm the exact Next.js version installed during Pre-F01 Bootstrap before creating the request-layer file.
4. **`HttpOnly: true` vs. future browser Supabase clients:**
   - Setting `httpOnly: true` works cleanly in F01 because zero browser Supabase clients are used. If a later feature (e.g., direct browser uploads) tries to introduce `createBrowserClient`, it will not read `HttpOnly` auth cookies—prefer keeping uploads and mutations server-side (aligned with [TECH-REQUIREMENTS.md](../../TECH-REQUIREMENTS.md) §7–§8).
5. **Account ban/delete revocation latency:**
   - Calling `supabase.auth.getUser()` (not `getSession()`) validates the session with Supabase Auth and catches banned/deleted users immediately; avoid switching to JWT-only local verification.
6. **Middleware DB round-trip latency:**
   - Querying `public.profiles` in middleware adds one fast PK lookup per protected page navigation. For the hackathon scale this is negligible and guarantees immediate role-mismatch/missing-profile cookie cleanup.
7. **Test account hygiene:**
   - Ensure the temporary profile-less test user and any Playwright test credentials are stored only in untracked `.env.test` / environment variables and removed/kept disabled after testing.

---

## 12. Refinement Architecture: Manager-Controlled Technician Onboarding

**Refinement:** Extends F01 without changing `public.profiles` schema, RLS policies, login, logout, or `src/proxy.ts`.

### 12.1 Narrow Server-Only Admin Exception
- `src/lib/supabase/admin.ts` includes `import "server-only"` and exports `SupabaseAdminConfigError`, `isSupabaseAdminConfigured()`, and `createSupabaseAdminClient()`.
- It is the **only** file in `src/` permitted to reference `SUPABASE_SERVICE_ROLE_KEY`. This invariant is enforced by `tests/unit/no-service-role-leak.test.ts` (which also bans `NEXT_PUBLIC_*SERVICE/SECRET*`, client-component imports of `supabase/admin`, and `getSession(`).
- Routine reads/writes continue using the caller's SSR Supabase client under RLS.

### 12.2 Files Added / Updated
| File | Responsibility |
|---|---|
| `src/lib/supabase/admin.ts` | Server-only Supabase Auth Admin client factory + typed `SupabaseAdminConfigError`. |
| `src/lib/domain/validation.ts` | Adds `inviteTechnicianSchema` and `setPasswordSchema`. |
| `src/lib/queries/staff.ts` | `listStaffDirectory()` reading `public.profiles` (`role = 'technician'`) under caller RLS, optionally enriching non-sensitive `email` and `activationStatus` (`active` / `pending` / `unknown`) when admin credentials are configured. |
| `src/lib/actions/staff.ts` | `inviteTechnicianAction` (Manager guard, Zod, duplicate check, `inviteUserByEmail`, hardcoded `role: "technician"`, `deleteUser` rollback) and `setInvitedPasswordAction`. |
| `src/app/auth/confirm/route.ts` | Handles invite link token verification (`verifyOtp` / `exchangeCodeForSession`) with allowlisted `next` redirects. |
| `src/app/auth/set-password/page.tsx` + `src/components/auth/set-password-form.tsx` | Verified-session password setup page for newly invited Technicians. |
| `src/components/staff/add-technician-panel.tsx` | Accessible Manager invitation form with no role selector, read-only role notice, loading/validation/success/error states. |
| `src/app/(protected)/manager/technicians/page.tsx` | Staff Management directory showing Technician name, email, activation badge, workload counts, and truthful setup notice when admin key is absent. |
| `src/components/auth/role-shell.tsx` | Updated sidebar/mobile nav label to `Staff` (route `/manager/technicians` preserved). |
| `.env.example` | Documents commented placeholders for `SUPABASE_SERVICE_ROLE_KEY=` and `NEXT_PUBLIC_APP_URL=`. |
| `tests/unit/technician-onboarding.test.ts` | Unit coverage for access control, validation, role spoofing, duplicates, failed invites, rollback, missing key, and password activation. |
