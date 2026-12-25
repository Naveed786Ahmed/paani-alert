# Supabase Setup — F01 (Authentication and Access Control)

This directory contains database migrations for Paani Alert. Never commit passwords, tokens, service-role keys, or real staff emails here.

## T02: Apply Migration
Run `supabase/migrations/20261225000001_f01_auth_and_profiles.sql` as the database owner (`postgres`):
- **Option A (Dashboard):** Open **Supabase Dashboard → SQL Editor**, paste the migration file contents, and execute.
- **Option B (CLI):** Run `supabase db push` after linking the intended project.

## T03: Manually Provision Demo/Test Accounts
1. Open **Supabase Dashboard → Authentication → Users → Add user → Create new user**.
2. Create these accounts with auto-confirm enabled (store passwords only in your local untracked `.env.test` if running Playwright later):
   - One demo **Manager** account
   - One demo **Technician** account
   - One temporary **profile-less** auth-only account (for `AC-09` / `NT-11` testing; remove or disable after F01 verification)
3. Copy the UUIDs for the Manager and Technician accounts only, then insert their authoritative rows in **SQL Editor** (do **not** insert a profile row for the profile-less test user):

```sql
insert into public.profiles (id, full_name, role) values
  ('<MANAGER_USER_UUID>', 'Demo Manager', 'manager'),
  ('<TECHNICIAN_USER_UUID>', 'Demo Technician', 'technician');
```

## T04: Run RLS Security Verification
Open **Supabase Dashboard → SQL Editor**, paste `tests/rls/f01-profiles.sql`, and execute.
- The script runs inside `BEGIN; ... ROLLBACK;`, so no synthetic test users remain in the database.
- Confirm all `PASS [...]` notices appear and the final notice reads `=== ALL F01 RLS SECURITY CHECKS PASSED ===`.
