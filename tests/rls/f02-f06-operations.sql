-- RLS & Workflow Security Verification: F02-F06
-- Runs inside BEGIN ... ROLLBACK so zero test records persist.
-- Execute as postgres in Supabase Dashboard SQL Editor AFTER applying migration 20261225000002.

begin;

do $$
declare
  v_mgr_id uuid := '22222222-2222-4222-8222-222222222201';
  v_t1_id  uuid := '22222222-2222-4222-8222-222222222202';
  v_t2_id  uuid := '22222222-2222-4222-8222-222222222203';
  v_wp_id  uuid;
  v_c1_id  uuid;
  v_c1_ref text;
  v_c2_id  uuid;
  v_c2_dup boolean;
  v_hash1  text := repeat('a', 64);
  v_hash2  text := repeat('b', 64);
  v_wrong  text := repeat('c', 64);
  v_json   jsonb;
  v_count  integer;
  v_blocked boolean;
begin
  -- Seed synthetic staff (rolled back)
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values
    (v_mgr_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-mgr-f02@example.invalid', '', '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_t1_id,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-t1-f02@example.invalid',  '', '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_t2_id,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test-t2-f02@example.invalid',  '', '{}'::jsonb, '{}'::jsonb, now(), now());

  insert into public.profiles (id, full_name, role) values
    (v_mgr_id, 'Test Manager', 'manager'),
    (v_t1_id,  'Test Tech 1',  'technician'),
    (v_t2_id,  'Test Tech 2',  'technician');

  -- 1. Manager creates water point
  perform set_config('request.jwt.claims', json_build_object('sub', v_mgr_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_mgr_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  set local role authenticated;

  insert into public.water_points (code, name, area, address, status, created_by)
  values ('WP-RLSTEST', 'RLS Test Point', 'Test Area', 'Test Street 1', 'operational', v_mgr_id)
  returning id into v_wp_id;
  reset role;
  raise notice 'PASS [F02]: manager created water point';

  -- 2. anon cannot read water_points/complaints directly, CAN use scoped public RPCs
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', 'anon', true);
  set local role anon;

  v_blocked := false;
  begin
    select count(*) into v_count from public.complaints;
  exception when insufficient_privilege then v_blocked := true;
  end;
  if not v_blocked then raise exception 'FAIL [F03]: anon read complaints directly'; end if;

  select complaint_id, reference_code
    into v_c1_id, v_c1_ref
  from public.submit_public_complaint('WP-RLSTEST', 'leakage_tap', 'Tap is leaking continuously since morning.', v_hash1, null, null, null);

  select complaint_id, is_potential_duplicate
    into v_c2_id, v_c2_dup
  from public.submit_public_complaint('WP-RLSTEST', 'leakage_tap', 'Second report of the same leaking tap.', v_hash2, null, null, null);

  if not v_c2_dup then raise exception 'FAIL [F03]: duplicate report was not flagged'; end if;

  -- Wrong tracking token returns NULL
  select public.track_public_complaint(v_c1_ref, v_wrong) into v_json;
  if v_json is not null then raise exception 'FAIL [F03]: tracking returned data with wrong token'; end if;

  -- Valid tracking token returns scoped payload
  select public.track_public_complaint(v_c1_ref, v_hash1) into v_json;
  if v_json is null or v_json->>'reference_code' <> v_c1_ref then
    raise exception 'FAIL [F03]: tracking failed with valid token';
  end if;
  reset role;
  raise notice 'PASS [F03]: anon blocked from direct reads, public submit/duplicate flag/hashed track verified';

  -- 3. Technician cannot create water point or assign complaint
  perform set_config('request.jwt.claims', json_build_object('sub', v_t1_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_t1_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  set local role authenticated;

  v_blocked := false;
  begin
    insert into public.water_points (code, name, area, address) values ('WP-BAD1', 'Bad', 'Area', 'Addr');
  exception when insufficient_privilege then v_blocked := true;
  end;
  if not v_blocked then raise exception 'FAIL [F02]: technician created water point'; end if;

  v_blocked := false;
  begin
    perform public.assign_complaint_technician(v_c1_id, v_t1_id, null);
  exception when insufficient_privilege then v_blocked := true;
  end;
  if not v_blocked then raise exception 'FAIL [F04]: technician assigned complaint'; end if;
  reset role;

  -- 4. Manager reviews & assigns c1 to t1
  perform set_config('request.jwt.claims', json_build_object('sub', v_mgr_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_mgr_id::text, true);
  set local role authenticated;

  perform public.manager_update_complaint(v_c1_id, 'mark_under_review', null, null);
  perform public.manager_update_complaint(v_c1_id, 'set_priority', 'high', null);
  perform public.assign_complaint_technician(v_c1_id, v_t1_id, 'Inspect tap assembly.');
  reset role;

  -- 5. Tech 2 cannot see or update Tech 1's complaint
  perform set_config('request.jwt.claims', json_build_object('sub', v_t2_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_t2_id::text, true);
  set local role authenticated;

  select count(*) into v_count from public.complaints where id = v_c1_id;
  if v_count <> 0 then raise exception 'FAIL [F04]: tech 2 saw tech 1 job'; end if;

  v_blocked := false;
  begin
    perform public.technician_update_job(v_c1_id, 'start_work', null, null, null, null);
  exception when insufficient_privilege then v_blocked := true;
  end;
  if not v_blocked then raise exception 'FAIL [F04]: tech 2 updated tech 1 job'; end if;
  reset role;

  -- 6. Tech 1 starts work, resolves, CANNOT approve own repair
  perform set_config('request.jwt.claims', json_build_object('sub', v_t1_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_t1_id::text, true);
  set local role authenticated;

  select count(*) into v_count from public.complaints where id = v_c1_id;
  if v_count <> 1 then raise exception 'FAIL [F04]: tech 1 did not see assigned job'; end if;

  perform public.technician_update_job(v_c1_id, 'start_work', null, null, null, null);
  perform public.technician_update_job(v_c1_id, 'mark_resolved', 'Replaced washer and valve.', null, null, null);

  v_blocked := false;
  begin
    perform public.manager_update_complaint(v_c1_id, 'approve_verification', null, null);
  exception when insufficient_privilege then v_blocked := true;
  end;
  if not v_blocked then raise exception 'FAIL [F05]: technician verified own repair'; end if;
  reset role;

  -- 7. Manager approves verification & audit logs are immutable
  perform set_config('request.jwt.claims', json_build_object('sub', v_mgr_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_mgr_id::text, true);
  set local role authenticated;

  perform public.manager_update_complaint(v_c1_id, 'approve_verification', null, null);

  v_blocked := false;
  begin
    delete from public.activity_logs where complaint_id = v_c1_id;
  exception when insufficient_privilege then v_blocked := true;
  end;
  if not v_blocked then raise exception 'FAIL [F05]: manager deleted activity_logs'; end if;
  reset role;

  -- Even as postgres, update/delete trigger blocks audit mutation
  v_blocked := false;
  begin
    update public.activity_logs set summary = 'Tampered' where complaint_id = v_c1_id;
  exception when raise_exception then v_blocked := true;
  end;
  if not v_blocked then raise exception 'FAIL [F05]: activity_logs mutation trigger did not fire'; end if;

  raise notice '=== ALL F02-F06 RLS & WORKFLOW CHECKS PASSED ===';
end;
$$;

rollback;
