-- Migration: 20261225000001_f01_auth_and_profiles.sql
-- Feature: F01 - Authentication and Access Control
-- Source: specs/01-auth-and-access-control/plan.md (Approved)
-- Atomic execution: all-or-nothing inside BEGIN / COMMIT.
-- Run as database owner (postgres) via Supabase CLI or Supabase Dashboard SQL Editor.

begin;

-- 1. Authoritative single-organization staff profiles table
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 1 and 120),
  role text not null check (role in ('manager', 'technician')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'Authoritative single-organization staff profiles and roles for Paani Alert. Provisioned manually via Supabase Dashboard.';

-- 2. Keep updated_at current on profile updates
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

-- Trigger execution does not require caller EXECUTE privilege; revoke direct RPC/call access.
alter function public.set_updated_at() owner to postgres;
revoke all on function public.set_updated_at() from public, anon, authenticated;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- 3. Non-exposed private schema for internal RLS helpers
create schema if not exists private;

revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- 4. Restricted SECURITY DEFINER helper (non-recursive manager check)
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

-- 5. Lock down execution explicitly
alter function private.is_manager() owner to postgres;
revoke all on function private.is_manager() from public, anon;
grant execute on function private.is_manager() to authenticated;

-- 6. Enable RLS on public.profiles (default-deny; do NOT force RLS so SECURITY DEFINER avoids recursion)
alter table public.profiles enable row level security;

-- Defensive table-level privilege tightening (RLS also enforces this)
revoke all on table public.profiles from public, anon;
revoke insert, update, delete on table public.profiles from authenticated;
grant select on table public.profiles to authenticated;

-- 7. Policies: SELECT only for authenticated users (self OR verified manager)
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

-- Refresh PostgREST schema cache
notify pgrst, 'reload schema';

commit;
