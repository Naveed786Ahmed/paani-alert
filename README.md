# Paani Alert

Water Point Maintenance Management System built with Next.js App Router, TypeScript (strict), Tailwind CSS, Supabase (PostgreSQL, Auth, Storage, RLS), Leaflet + OpenStreetMap, QR codes (`qrcode`), and Recharts.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables:
   - Copy `.env.example` to `.env.local` and set:
     - `NEXT_PUBLIC_SUPABASE_URL`
     - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
     - Optional: `NEXT_PUBLIC_APP_URL` (used when generating printable QR links; falls back to request host)
3. Apply Supabase migrations in **Supabase Dashboard → SQL Editor** (in order):
   - `supabase/migrations/20261225000001_f01_auth_and_profiles.sql` *(F01 — already applied)*
   - `supabase/migrations/20261225000002_f02_to_f06_operations.sql` *(F02–F06 schema, RPCs, RLS, private storage bucket)*
4. Verify RLS in SQL Editor:
   - `tests/rls/f01-profiles.sql`
   - `tests/rls/f02-f06-operations.sql`
5. Run the development server:
   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — Start local dev server
- `npm test` — Run Vitest unit tests
- `npm run typecheck` — Run TypeScript strict check (`tsc --noEmit`)
- `npm run lint` — Run ESLint
- `npm run build` — Production Next.js build
- `npm run test:e2e` — Run Playwright E2E smoke tests

## Architecture Notes

- **Zero service-role keys in browser or app code:** Citizen reporting (`/report/[waterPointId]`), private photo upload (`complaint-evidence` bucket, insert-only for `anon`), and complaint tracking (`/track`) execute through narrowly scoped, hardened PostgreSQL `SECURITY DEFINER` RPCs and SHA-256 hashed tracking credentials stored in `public.complaint_tracking_tokens`.
- **Append-only audit trail:** `public.activity_logs` blocks `UPDATE` and `DELETE` via both revoked privileges and a database trigger.
- **No self-verification:** Enforced in UI, shared `workflow.ts` validator, workflow RPCs, and a PostgreSQL `CHECK` constraint on `public.complaints`.
- **No unverified operational assumptions:** No SLA "overdue" thresholds, dummy complaints, or invented coordinates are hardcoded.
