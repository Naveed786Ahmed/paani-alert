-- RLS & Workflow Verification: F05 Verification & Append-Only Audit Trail
-- Runs inside BEGIN ... ROLLBACK so zero test records persist.
-- Execute as postgres in Supabase Dashboard SQL Editor.

begin;

do $$
declare
  v_mgr_id uuid := '55555555-5555-4555-8555-555555555501';
  v_t1_id  uuid := '55555555-5555-4555-8555-555555555502';
  v_t2_id  uuid := '55555555-5555-4555-8555-555555555503';
  v_wp_id  uuid;
  v_c_id   uuid;
  v_c_ref  text;
  v_hash   text := repeat('d', 64);
  v_status text;
  v_verified_by uuid;
  v_verified_at timestamptz;
  v_evidence_count integer;
  v_note_count integer;
  v_public_json jsonb;
  v_blocked boolean;
begin
  -- Seed synthetic accounts (rolled back at end)
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values
    (v_mgr_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f05-mgr@example.invalid', '', '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_t1_id,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f05-t1@example.invalid',  '', '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_t2_id,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f05-t2@example.invalid',  '', '{}'::jsonb, '{}'::jsonb, now(), now());

  insert into public.profiles (id, full_name, role) values
    (v_mgr_id, 'F05 Manager', 'manager'),
    (v_t1_id,  'F05 Tech 1',  'technician'),
    (v_t2_id,  'F05 Tech 2',  'technician');

  -- Manager creates water point
  perform set_config('request.jwt.claims', json_build_object('sub', v_mgr_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_mgr_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  set local role authenticated;
  insert into public.water_points (code, name, area, address, status, created_by)
  values ('WP-F05TEST', 'F05 Test Point', 'Test Area', 'Test Street 5', 'operational', v_mgr_id)
  returning id into v_wp_id;
  reset role;

  -- Citizen submits complaint
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', 'anon', true);
  set local role anon;
  select complaint_id, reference_code into v_c_id, v_c_ref
  from public.submit_public_complaint('WP-F05TEST', 'leakage_tap', 'Tap leaks continuously under pressure.', v_hash, null, null, null);
  reset role;

  -- Manager reviews and assigns to Tech 1
  perform set_config('request.jwt.claims', json_build_object('sub', v_mgr_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_mgr_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  set local role authenticated;
  perform public.manager_update_complaint(v_c_id, 'mark_under_review', null, null);
  perform public.assign_complaint_technician(v_c_id, v_t1_id, 'Check washer and thread.');
  reset role;

  -- Tech 1 starts work, adds note, attaches evidence metadata, marks Resolved
  perform set_config('request.jwt.claims', json_build_object('sub', v_t1_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_t1_id::text, true);
  set local role authenticated;
  perform public.technician_update_job(v_c_id, 'start_work', null, null, null, null);
  perform public.technician_update_job(v_c_id, 'add_inspection_note', 'Old gasket cracked.', null, null, null);
  perform public.technician_update_job(
    v_c_id, 'attach_evidence', null,
    'repairs/' || v_c_id::text || '/11111111-1111-4111-8111-111111111199.jpg',
    'image/jpeg', 12345
  );
  perform public.technician_update_job(v_c_id, 'mark_resolved', 'Initial gasket replaced.', null, null, null);
  reset role;

  -- 1. Reject verification requires mandatory reason
  perform set_config('request.jwt.claims', json_build_object('sub', v_mgr_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_mgr_id::text, true);
  set local role authenticated;
  v_blocked := false;
  begin
    perform public.manager_update_complaint(v_c_id, 'reject_verification', null, 'no');
  exception when invalid_parameter_value then v_blocked := true;
  end;
  if not v_blocked then raise exception 'FAIL [F05]: short rejection reason allowed'; end if;

  -- Reject verification with valid reason -> reopened, prior evidence & notes preserved
  perform public.manager_update_complaint(v_c_id, 'reject_verification', null, 'Photo is blurry; please re-check leak.');
  select status into v_status from public.complaints where id = v_c_id;
  if v_status <> 'reopened' then raise exception 'FAIL [F05]: expected reopened, got %', v_status; end if;
  select count(*) into v_evidence_count from public.complaint_evidence where complaint_id = v_c_id;
  if v_evidence_count <> 1 then raise exception 'FAIL [F05]: prior evidence was lost on rejection'; end if;
  select count(*) into v_note_count from public.complaint_updates where complaint_id = v_c_id and update_type = 'verification_rejection';
  if v_note_count <> 1 then raise exception 'FAIL [F05]: rejection reason update missing'; end if;
  reset role;

  -- 2. Tech 2 cannot view or continue Tech 1's reopened job
  perform set_config('request.jwt.claims', json_build_object('sub', v_t2_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_t2_id::text, true);
  set local role authenticated;
  v_blocked := false;
  begin
    perform public.technician_update_job(v_c_id, 'start_work', null, null, null, null);
  exception when insufficient_privilege then v_blocked := true;
  end;
  if not v_blocked then raise exception 'FAIL [F05]: tech 2 touched tech 1 reopened job'; end if;
  reset role;

  -- 3. Tech 1 continues reopened job, re-resolves, cannot approve own repair
  perform set_config('request.jwt.claims', json_build_object('sub', v_t1_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_t1_id::text, true);
  set local role authenticated;
  perform public.technician_update_job(v_c_id, 'start_work', null, null, null, null);
  perform public.technician_update_job(v_c_id, 'mark_resolved', 'Replaced entire tap assembly and confirmed dry.', null, null, null);

  v_blocked := false;
  begin
    perform public.manager_update_complaint(v_c_id, 'approve_verification', null, null);
  exception when insufficient_privilege then v_blocked := true;
  end;
  if not v_blocked then raise exception 'FAIL [F05]: technician approved own repair'; end if;
  reset role;

  -- 4. Manager approves -> verified_closed, duplicate approval fails
  perform set_config('request.jwt.claims', json_build_object('sub', v_mgr_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_mgr_id::text, true);
  set local role authenticated;
  perform public.manager_update_complaint(v_c_id, 'approve_verification', null, null);
  select status, verified_by, verified_at into v_status, v_verified_by, v_verified_at
  from public.complaints where id = v_c_id;
  if v_status <> 'verified_closed' or v_verified_by <> v_mgr_id or v_verified_at is null then
    raise exception 'FAIL [F05]: verification metadata incomplete';
  end if;

  v_blocked := false;
  begin
    perform public.manager_update_complaint(v_c_id, 'approve_verification', null, null);
  exception when invalid_parameter_value then v_blocked := true;
  end;
  if not v_blocked then raise exception 'FAIL [F05]: duplicate approval was allowed'; end if;
  reset role;

  -- 5. Public tracking does NOT expose private rejection reason, notes, evidence, or staff info
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', 'anon', true);
  set local role anon;
  select public.track_public_complaint(v_c_ref, v_hash) into v_public_json;
  if v_public_json::text like '%blurry%'
     or v_public_json::text like '%F05 Manager%'
     or v_public_json::text like '%F05 Tech%'
     or v_public_json::text like '%gasket%'
     or v_public_json::text like '%repairs/%' then
    raise exception 'FAIL [F05]: public tracking leaked private operational data';
  end if;
  reset role;

  -- 6. Audit logs cannot be mutated or deleted even by postgres
  v_blocked := false;
  begin
    update public.activity_logs set summary = 'Tampered' where complaint_id = v_c_id;
  exception when raise_exception then v_blocked := true;
  end;
  if not v_blocked then raise exception 'FAIL [F05]: activity_logs UPDATE not blocked'; end if;

  v_blocked := false;
  begin
    delete from public.activity_logs where complaint_id = v_c_id;
  exception when raise_exception then v_blocked := true;
  end;
  if not v_blocked then raise exception 'FAIL [F05]: activity_logs DELETE not blocked'; end if;

  raise notice '=== ALL F05 VERIFICATION & AUDIT CHECKS PASSED ===';
end;
$$;

rollback;
