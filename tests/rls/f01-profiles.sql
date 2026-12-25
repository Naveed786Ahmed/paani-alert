-- RLS Security Verification: F01 - public.profiles & private.is_manager()
-- Executes inside a transaction and ALWAYS rolls back so zero test rows persist.
-- Run as postgres in Supabase Dashboard SQL Editor (or via supabase db/psql against the target DB).
-- Covers: AC-08, NT-07, NT-08, NT-09, NT-10, NT-17 (plus missing-profile fail-closed check).
--
-- Note for Supabase SQL Editor:
--   If the UI displays only the final ROLLBACK status ("Success. No rows returned"),
--   inspect the Messages/Logs output for PASS [...] notices. Any failed assertion
--   raises an exception and aborts the script visibly.

begin;

do $$
declare
  v_manager_id        uuid := '11111111-1111-4111-8111-111111111101';
  v_tech1_id          uuid := '11111111-1111-4111-8111-111111111102';
  v_tech2_id          uuid := '11111111-1111-4111-8111-111111111103';
  v_noprofile_id      uuid := '11111111-1111-4111-8111-111111111104';

  v_count             integer;
  v_bool              boolean;
  v_blocked           boolean;
  v_sqlstate          text;
  v_sqlerrm           text;
  v_owner             text;
  v_prosecdef         boolean;
  v_pronargs          integer;
  v_rettype           text;
  v_proconfig         text[];
  v_rls_enabled       boolean;
  v_rls_forced        boolean;
  v_public_exec       boolean;
  v_public_tbl        boolean;
  v_public_trig_exec  boolean;
  v_before_upd        timestamptz;
  v_after_upd         timestamptz;
begin
  -- -------------------------------------------------------------------------
  -- 0. Structural / privilege metadata assertions (run as postgres)
  -- -------------------------------------------------------------------------
  select
    pg_get_userbyid(p.proowner),
    p.prosecdef,
    p.pronargs,
    format_type(p.prorettype, null),
    p.proconfig
  into
    v_owner,
    v_prosecdef,
    v_pronargs,
    v_rettype,
    v_proconfig
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'private'
    and p.proname = 'is_manager';

  if not found then
    raise exception 'FAIL [META]: private.is_manager() not found';
  end if;
  if v_owner <> 'postgres' then
    raise exception 'FAIL [META]: private.is_manager() owner is %, expected postgres', v_owner;
  end if;
  if not v_prosecdef then
    raise exception 'FAIL [META]: private.is_manager() is not SECURITY DEFINER';
  end if;
  if v_pronargs <> 0 then
    raise exception 'FAIL [META]: private.is_manager() must take 0 args, got %', v_pronargs;
  end if;
  if v_rettype <> 'boolean' then
    raise exception 'FAIL [META]: private.is_manager() return type is %, expected boolean', v_rettype;
  end if;
  if v_proconfig is null or not ('search_path=""' = any(v_proconfig) or 'search_path=' = any(v_proconfig)) then
    raise exception 'FAIL [META]: private.is_manager() search_path is not pinned empty, got %', v_proconfig;
  end if;

  -- Check public.set_updated_at() hardening
  select pg_get_userbyid(p.proowner), p.proconfig
    into v_owner, v_proconfig
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'set_updated_at';

  if not found then
    raise exception 'FAIL [META]: public.set_updated_at() not found';
  end if;
  if v_owner <> 'postgres' then
    raise exception 'FAIL [META]: public.set_updated_at() owner is %, expected postgres', v_owner;
  end if;
  if v_proconfig is null or not ('search_path=""' = any(v_proconfig) or 'search_path=' = any(v_proconfig)) then
    raise exception 'FAIL [META]: public.set_updated_at() search_path is not pinned empty, got %', v_proconfig;
  end if;

  select exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
    where n.nspname = 'public'
      and p.proname = 'set_updated_at'
      and a.grantee = 0
  ) into v_public_trig_exec;

  if v_public_trig_exec then
    raise exception 'FAIL [META]: PUBLIC has EXECUTE/privileges on public.set_updated_at()';
  end if;
  if has_function_privilege('anon', 'public.set_updated_at()', 'EXECUTE') then
    raise exception 'FAIL [META]: anon has EXECUTE on public.set_updated_at()';
  end if;
  if has_function_privilege('authenticated', 'public.set_updated_at()', 'EXECUTE') then
    raise exception 'FAIL [META]: authenticated has EXECUTE on public.set_updated_at()';
  end if;

  select c.relrowsecurity, c.relforcerowsecurity
    into v_rls_enabled, v_rls_forced
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relname = 'profiles';

  if not coalesce(v_rls_enabled, false) then
    raise exception 'FAIL [META]: RLS is not enabled on public.profiles';
  end if;
  if coalesce(v_rls_forced, false) then
    raise exception 'FAIL [META]: FORCE RLS must remain off on public.profiles to avoid recursion';
  end if;

  -- Check PUBLIC pseudo-role has no EXECUTE on private.is_manager() or privileges on public.profiles
  select exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
    where n.nspname = 'private'
      and p.proname = 'is_manager'
      and a.grantee = 0
  ) into v_public_exec;

  if v_public_exec then
    raise exception 'FAIL [META]: PUBLIC has EXECUTE/privileges on private.is_manager()';
  end if;

  select exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    cross join lateral aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
    where n.nspname = 'public'
      and c.relname = 'profiles'
      and a.grantee = 0
  ) into v_public_tbl;

  if v_public_tbl then
    raise exception 'FAIL [META]: PUBLIC has privileges on public.profiles';
  end if;

  if has_table_privilege('anon', 'public.profiles', 'SELECT')
     or has_table_privilege('anon', 'public.profiles', 'INSERT')
     or has_table_privilege('anon', 'public.profiles', 'UPDATE')
     or has_table_privilege('anon', 'public.profiles', 'DELETE') then
    raise exception 'FAIL [META]: anon has privileges on public.profiles';
  end if;

  if not has_table_privilege('authenticated', 'public.profiles', 'SELECT') then
    raise exception 'FAIL [META]: authenticated missing SELECT on public.profiles';
  end if;
  if has_table_privilege('authenticated', 'public.profiles', 'INSERT')
     or has_table_privilege('authenticated', 'public.profiles', 'UPDATE')
     or has_table_privilege('authenticated', 'public.profiles', 'DELETE') then
    raise exception 'FAIL [META]: authenticated has write privileges on public.profiles';
  end if;

  if has_schema_privilege('anon', 'private', 'USAGE') then
    raise exception 'FAIL [META]: anon has USAGE on private schema';
  end if;
  if not has_schema_privilege('authenticated', 'private', 'USAGE') then
    raise exception 'FAIL [META]: authenticated missing USAGE on private schema';
  end if;
  if has_schema_privilege('authenticated', 'private', 'CREATE') then
    raise exception 'FAIL [META]: authenticated has CREATE on private schema';
  end if;

  if has_function_privilege('anon', 'private.is_manager()', 'EXECUTE') then
    raise exception 'FAIL [META]: anon has EXECUTE on private.is_manager()';
  end if;
  if not has_function_privilege('authenticated', 'private.is_manager()', 'EXECUTE') then
    raise exception 'FAIL [META]: authenticated missing EXECUTE on private.is_manager()';
  end if;

  raise notice 'PASS [META]: schema, owner, SECURITY DEFINER, search_path, RLS, trigger hardening, and PUBLIC/anon/authenticated grants verified';

  -- -------------------------------------------------------------------------
  -- 1. Seed temporary synthetic test users (rolled back at end of script)
  --    tech1 and noprofile deliberately have raw_user_meta_data.role = 'manager'
  --    to verify NT-17.
  -- -------------------------------------------------------------------------
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) values
    (v_manager_id,   '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-manager@example.invalid',   '', '{}'::jsonb, '{}'::jsonb,                  now(), now()),
    (v_tech1_id,     '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-tech1@example.invalid',     '', '{}'::jsonb, '{"role":"manager"}'::jsonb, now(), now()),
    (v_tech2_id,     '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-tech2@example.invalid',     '', '{}'::jsonb, '{}'::jsonb,                  now(), now()),
    (v_noprofile_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-noprofile@example.invalid', '', '{}'::jsonb, '{"role":"manager"}'::jsonb, now(), now());

  insert into public.profiles (id, full_name, role, created_at, updated_at) values
    (v_manager_id, 'RLS Test Manager',      'manager',    now() - interval '1 minute', now() - interval '1 minute'),
    (v_tech1_id,   'RLS Test Technician 1', 'technician', now(), now()),
    (v_tech2_id,   'RLS Test Technician 2', 'technician', now(), now());

  -- Verify profiles_set_updated_at trigger executes cleanly even with EXECUTE revoked
  select updated_at into v_before_upd from public.profiles where id = v_manager_id;
  update public.profiles set full_name = 'RLS Test Manager Updated' where id = v_manager_id;
  select updated_at into v_after_upd from public.profiles where id = v_manager_id;
  if v_after_upd <= v_before_upd then
    raise exception 'FAIL [TRIGGER]: profiles_set_updated_at did not advance updated_at (% -> %)', v_before_upd, v_after_upd;
  end if;
  raise notice 'PASS [TRIGGER]: profiles_set_updated_at updated timestamp with EXECUTE revoked';

  -- -------------------------------------------------------------------------
  -- 2. anon context (NT-09)
  -- -------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', 'anon', true);

  -- Confirm simulated auth.uid() is NULL before dropping to anon
  if auth.uid() is not null then
    raise exception 'FAIL [SIM-ANON]: expected auth.uid() to be NULL, got %', auth.uid();
  end if;
  if auth.role() is distinct from 'anon' then
    raise exception 'FAIL [SIM-ANON]: expected auth.role() = anon, got %', auth.role();
  end if;

  set local role anon;

  v_blocked := false; v_sqlstate := null; v_sqlerrm := null;
  begin
    select count(*) into v_count from public.profiles;
  exception when insufficient_privilege then
    get stacked diagnostics v_sqlstate = returned_sqlstate, v_sqlerrm = message_text;
    v_blocked := (v_sqlstate = '42501' and v_sqlerrm ilike '%permission denied for table profiles%');
  end;
  if not v_blocked then
    raise exception 'FAIL [NT-09]: anon SELECT not blocked as expected (state=%, err=%, count=%)', v_sqlstate, v_sqlerrm, v_count;
  end if;

  v_blocked := false; v_sqlstate := null; v_sqlerrm := null;
  begin
    select private.is_manager() into v_bool;
  exception when insufficient_privilege then
    get stacked diagnostics v_sqlstate = returned_sqlstate, v_sqlerrm = message_text;
    v_blocked := (
      v_sqlstate = '42501'
      and (
        v_sqlerrm ilike '%permission denied for schema private%'
        or v_sqlerrm ilike '%permission denied for function is_manager%'
      )
    );
  end;
  if not v_blocked then
    raise exception 'FAIL [NT-09]: anon private.is_manager() not blocked as expected (state=%, err=%)', v_sqlstate, v_sqlerrm;
  end if;

  v_blocked := false; v_sqlstate := null; v_sqlerrm := null;
  begin
    insert into public.profiles (id, full_name, role)
    values (v_noprofile_id, 'Anon Insert Blocked', 'manager');
  exception when insufficient_privilege then
    get stacked diagnostics v_sqlstate = returned_sqlstate, v_sqlerrm = message_text;
    v_blocked := (v_sqlstate = '42501' and v_sqlerrm ilike '%permission denied for table profiles%');
  end;
  if not v_blocked then
    raise exception 'FAIL [NT-09]: anon INSERT not blocked as expected (state=%, err=%)', v_sqlstate, v_sqlerrm;
  end if;

  v_blocked := false; v_sqlstate := null; v_sqlerrm := null;
  begin
    update public.profiles set role = 'manager' where id = v_tech1_id;
  exception when insufficient_privilege then
    get stacked diagnostics v_sqlstate = returned_sqlstate, v_sqlerrm = message_text;
    v_blocked := (v_sqlstate = '42501' and v_sqlerrm ilike '%permission denied for table profiles%');
  end;
  if not v_blocked then
    raise exception 'FAIL [NT-09]: anon UPDATE not blocked as expected (state=%, err=%)', v_sqlstate, v_sqlerrm;
  end if;

  v_blocked := false; v_sqlstate := null; v_sqlerrm := null;
  begin
    delete from public.profiles where id = v_tech1_id;
  exception when insufficient_privilege then
    get stacked diagnostics v_sqlstate = returned_sqlstate, v_sqlerrm = message_text;
    v_blocked := (v_sqlstate = '42501' and v_sqlerrm ilike '%permission denied for table profiles%');
  end;
  if not v_blocked then
    raise exception 'FAIL [NT-09]: anon DELETE not blocked as expected (state=%, err=%)', v_sqlstate, v_sqlerrm;
  end if;

  reset role;
  raise notice 'PASS [NT-09]: anon blocked from public.profiles SELECT/writes and private.is_manager()';

  -- -------------------------------------------------------------------------
  -- 3. technician 1 context with spoofed user_metadata.role = 'manager'
  --    Covers: NT-07, NT-10, NT-17
  -- -------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', v_tech1_id, 'role', 'authenticated', 'user_metadata', json_build_object('role', 'manager'))::text, true);
  perform set_config('request.jwt.claim.sub', v_tech1_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  set local role authenticated;

  if auth.uid() is distinct from v_tech1_id then
    raise exception 'FAIL [SIM-TECH1]: expected auth.uid() = %, got %', v_tech1_id, auth.uid();
  end if;
  if auth.role() is distinct from 'authenticated' then
    raise exception 'FAIL [SIM-TECH1]: expected auth.role() = authenticated, got %', auth.role();
  end if;

  select private.is_manager() into v_bool;
  if v_bool is distinct from false then
    raise exception 'FAIL [NT-17]: private.is_manager() returned % for technician with spoofed user_metadata', v_bool;
  end if;

  select count(*) into v_count
  from public.profiles
  where id in (v_manager_id, v_tech1_id, v_tech2_id);
  if v_count <> 1 then
    raise exception 'FAIL [NT-07]: technician expected 1 visible row (self), got %', v_count;
  end if;

  select count(*) into v_count
  from public.profiles
  where id in (v_manager_id, v_tech2_id);
  if v_count <> 0 then
    raise exception 'FAIL [NT-07]: technician saw other users profiles (count=%)', v_count;
  end if;

  -- Unauthorized INSERT (NT-10)
  v_blocked := false; v_sqlstate := null; v_sqlerrm := null;
  begin
    insert into public.profiles (id, full_name, role)
    values (v_noprofile_id, 'Unauthorized Insert', 'manager');
  exception when insufficient_privilege then
    get stacked diagnostics v_sqlstate = returned_sqlstate, v_sqlerrm = message_text;
    v_blocked := (v_sqlstate = '42501' and v_sqlerrm ilike '%permission denied for table profiles%');
  end;
  if not v_blocked then
    raise exception 'FAIL [NT-10]: technician INSERT not blocked as expected (state=%, err=%)', v_sqlstate, v_sqlerrm;
  end if;

  -- Unauthorized UPDATE role escalation (NT-10)
  v_blocked := false; v_sqlstate := null; v_sqlerrm := null;
  begin
    update public.profiles set role = 'manager' where id = v_tech1_id;
  exception when insufficient_privilege then
    get stacked diagnostics v_sqlstate = returned_sqlstate, v_sqlerrm = message_text;
    v_blocked := (v_sqlstate = '42501' and v_sqlerrm ilike '%permission denied for table profiles%');
  end;
  if not v_blocked then
    raise exception 'FAIL [NT-10]: technician UPDATE not blocked as expected (state=%, err=%)', v_sqlstate, v_sqlerrm;
  end if;

  -- Unauthorized DELETE (NT-10)
  v_blocked := false; v_sqlstate := null; v_sqlerrm := null;
  begin
    delete from public.profiles where id = v_tech1_id;
  exception when insufficient_privilege then
    get stacked diagnostics v_sqlstate = returned_sqlstate, v_sqlerrm = message_text;
    v_blocked := (v_sqlstate = '42501' and v_sqlerrm ilike '%permission denied for table profiles%');
  end;
  if not v_blocked then
    raise exception 'FAIL [NT-10]: technician DELETE not blocked as expected (state=%, err=%)', v_sqlstate, v_sqlerrm;
  end if;

  reset role;
  raise notice 'PASS [NT-07, NT-10, NT-17]: technician self-only SELECT, spoofed user_metadata ignored, all writes blocked';

  -- -------------------------------------------------------------------------
  -- 4. manager context (AC-08, NT-08, NT-10)
  -- -------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', v_manager_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_manager_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  set local role authenticated;

  if auth.uid() is distinct from v_manager_id then
    raise exception 'FAIL [SIM-MANAGER]: expected auth.uid() = %, got %', v_manager_id, auth.uid();
  end if;
  if auth.role() is distinct from 'authenticated' then
    raise exception 'FAIL [SIM-MANAGER]: expected auth.role() = authenticated, got %', auth.role();
  end if;

  select private.is_manager() into v_bool;
  if v_bool is distinct from true then
    raise exception 'FAIL [AC-08/NT-08]: private.is_manager() returned % for manager', v_bool;
  end if;

  select count(*) into v_count
  from public.profiles
  where id in (v_manager_id, v_tech1_id, v_tech2_id);
  if v_count <> 3 then
    raise exception 'FAIL [AC-08/NT-08]: manager expected 3 test profiles, got %', v_count;
  end if;

  -- Manager writes must also be denied in MVP (NT-10)
  v_blocked := false; v_sqlstate := null; v_sqlerrm := null;
  begin
    insert into public.profiles (id, full_name, role)
    values (v_noprofile_id, 'Manager Insert Blocked', 'technician');
  exception when insufficient_privilege then
    get stacked diagnostics v_sqlstate = returned_sqlstate, v_sqlerrm = message_text;
    v_blocked := (v_sqlstate = '42501' and v_sqlerrm ilike '%permission denied for table profiles%');
  end;
  if not v_blocked then
    raise exception 'FAIL [NT-10]: manager INSERT not blocked as expected (state=%, err=%)', v_sqlstate, v_sqlerrm;
  end if;

  v_blocked := false; v_sqlstate := null; v_sqlerrm := null;
  begin
    update public.profiles set role = 'manager' where id = v_tech1_id;
  exception when insufficient_privilege then
    get stacked diagnostics v_sqlstate = returned_sqlstate, v_sqlerrm = message_text;
    v_blocked := (v_sqlstate = '42501' and v_sqlerrm ilike '%permission denied for table profiles%');
  end;
  if not v_blocked then
    raise exception 'FAIL [NT-10]: manager UPDATE not blocked as expected (state=%, err=%)', v_sqlstate, v_sqlerrm;
  end if;

  v_blocked := false; v_sqlstate := null; v_sqlerrm := null;
  begin
    delete from public.profiles where id = v_tech2_id;
  exception when insufficient_privilege then
    get stacked diagnostics v_sqlstate = returned_sqlstate, v_sqlerrm = message_text;
    v_blocked := (v_sqlstate = '42501' and v_sqlerrm ilike '%permission denied for table profiles%');
  end;
  if not v_blocked then
    raise exception 'FAIL [NT-10]: manager DELETE not blocked as expected (state=%, err=%)', v_sqlstate, v_sqlerrm;
  end if;

  reset role;
  raise notice 'PASS [AC-08, NT-08, NT-10]: manager read all profiles non-recursively and all writes blocked';

  -- -------------------------------------------------------------------------
  -- 5. Authenticated user with no profile row (fail-closed)
  -- -------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', v_noprofile_id, 'role', 'authenticated', 'user_metadata', json_build_object('role', 'manager'))::text, true);
  perform set_config('request.jwt.claim.sub', v_noprofile_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  set local role authenticated;

  if auth.uid() is distinct from v_noprofile_id then
    raise exception 'FAIL [SIM-NOPROFILE]: expected auth.uid() = %, got %', v_noprofile_id, auth.uid();
  end if;
  if auth.role() is distinct from 'authenticated' then
    raise exception 'FAIL [SIM-NOPROFILE]: expected auth.role() = authenticated, got %', auth.role();
  end if;

  select private.is_manager() into v_bool;
  if v_bool is distinct from false then
    raise exception 'FAIL [NO-PROFILE]: private.is_manager() returned % for profile-less user', v_bool;
  end if;

  select count(*) into v_count
  from public.profiles
  where id in (v_manager_id, v_tech1_id, v_tech2_id, v_noprofile_id);
  if v_count <> 0 then
    raise exception 'FAIL [NO-PROFILE]: profile-less user saw % profiles, expected 0', v_count;
  end if;

  reset role;
  raise notice 'PASS [NO-PROFILE]: profile-less user fails closed with 0 visible rows and is_manager()=false';

  raise notice '=== ALL F01 RLS SECURITY CHECKS PASSED ===';
end;
$$;

rollback;
