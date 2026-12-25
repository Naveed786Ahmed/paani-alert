-- Migration: 20261225000002_f02_to_f06_operations.sql
-- Features: F02 Water Point Management, F03 Citizen Reporting & Tracking,
--           F04 Maintenance Operations, F05 Verification & Append-Only Audit Trail,
--           F06 Dashboard & Analytics Support, Private Storage Bucket & RLS.
-- Source: client-brief.md, TECH-REQUIREMENTS.md, specs/01-auth-and-access-control/
-- Preserves all F01 tables, policies, and private.is_manager() untouched.
-- Atomic execution: all-or-nothing inside BEGIN / COMMIT.

begin;

-- ============================================================================
-- 1. Additional private RLS helper functions (non-recursive, SECURITY DEFINER)
-- ============================================================================

create or replace function private.is_technician()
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
      and role = 'technician'
  );
$$;

alter function private.is_technician() owner to postgres;
revoke all on function private.is_technician() from public, anon;
grant execute on function private.is_technician() to authenticated;

create or replace function private.try_parse_uuid(p_value text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  return p_value::uuid;
exception when invalid_text_representation then
  return null;
end;
$$;

alter function private.try_parse_uuid(text) owner to postgres;
revoke all on function private.try_parse_uuid(text) from public, anon;
grant execute on function private.try_parse_uuid(text) to authenticated;

-- ============================================================================
-- 2. F02: public.water_points
-- ============================================================================

create table public.water_points (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9][A-Z0-9-]{2,24}$'),
  name text not null check (char_length(trim(name)) between 2 and 140),
  area text not null check (char_length(trim(area)) between 2 and 100),
  address text not null check (char_length(trim(address)) between 3 and 260),
  description text check (description is null or char_length(description) <= 600),
  latitude double precision check (latitude is null or (latitude >= -90 and latitude <= 90)),
  longitude double precision check (longitude is null or (longitude >= -180 and longitude <= 180)),
  status text not null default 'operational' check (
    status in ('operational', 'under_maintenance', 'non_operational', 'unknown')
  ),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint water_points_coords_pair check (
    (latitude is null and longitude is null) or (latitude is not null and longitude is not null)
  )
);

create index water_points_status_idx on public.water_points (status);
create index water_points_area_idx on public.water_points (lower(area));

create trigger water_points_set_updated_at
  before update on public.water_points
  for each row
  execute function public.set_updated_at();

-- ============================================================================
-- 3. F03/F04/F05: Core complaint & accountability tables
-- ============================================================================

create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique check (reference_code ~ '^PA-[0-9]{8}-[A-Z0-9]{6}$'),
  water_point_id uuid not null references public.water_points (id) on delete restrict,
  category text not null check (
    category in (
      'water_supply',
      'leakage_tap',
      'pump_electrical',
      'filtration',
      'water_quality',
      'sanitation',
      'other'
    )
  ),
  description text not null check (char_length(trim(description)) between 10 and 1000),
  status text not null default 'submitted' check (
    status in (
      'submitted',
      'under_review',
      'assigned',
      'in_progress',
      'resolved',
      'verified_closed',
      'rejected',
      'reopened'
    )
  ),
  priority text not null default 'medium' check (
    priority in ('low', 'medium', 'high', 'critical')
  ),
  assigned_technician_id uuid references public.profiles (id) on delete set null,
  is_potential_duplicate boolean not null default false,
  potential_duplicate_of_id uuid references public.complaints (id) on delete set null,
  duplicate_reviewed boolean not null default false,
  resolution_notes text check (resolution_notes is null or char_length(resolution_notes) <= 1500),
  rejection_reason text check (rejection_reason is null or char_length(rejection_reason) <= 1000),
  resolved_at timestamptz,
  verified_at timestamptz,
  verified_by uuid references public.profiles (id) on delete set null,
  reopened_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- DB-level guarantee: a technician can never verify/approve their own assigned repair.
  constraint complaints_no_self_verification check (
    verified_by is null
    or assigned_technician_id is null
    or verified_by <> assigned_technician_id
  )
);

create index complaints_water_point_idx on public.complaints (water_point_id);
create index complaints_status_idx on public.complaints (status);
create index complaints_priority_idx on public.complaints (priority);
create index complaints_category_idx on public.complaints (category);
create index complaints_assigned_tech_idx on public.complaints (assigned_technician_id);
create index complaints_created_at_idx on public.complaints (created_at desc);

create trigger complaints_set_updated_at
  before update on public.complaints
  for each row
  execute function public.set_updated_at();

-- Helper for non-recursive technician assignment checks (after complaints table exists)
create or replace function private.is_assigned_to_complaint(p_complaint_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.complaints
    where id = p_complaint_id
      and assigned_technician_id = (select auth.uid())
  );
$$;

alter function private.is_assigned_to_complaint(uuid) owner to postgres;
revoke all on function private.is_assigned_to_complaint(uuid) from public, anon;
grant execute on function private.is_assigned_to_complaint(uuid) to authenticated;

create or replace function private.is_water_point_assigned_to_me(p_water_point_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.complaints
    where water_point_id = p_water_point_id
      and assigned_technician_id = (select auth.uid())
  );
$$;

alter function private.is_water_point_assigned_to_me(uuid) owner to postgres;
revoke all on function private.is_water_point_assigned_to_me(uuid) from public, anon;
grant execute on function private.is_water_point_assigned_to_me(uuid) to authenticated;

-- Private hashed citizen tracking tokens (never exposed to browser/roles directly)
create table public.complaint_tracking_tokens (
  complaint_id uuid primary key references public.complaints (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);

-- Assignment history
create table public.complaint_assignments (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  technician_id uuid not null references public.profiles (id) on delete restrict,
  assigned_by uuid not null references public.profiles (id) on delete restrict,
  note text check (note is null or char_length(note) <= 500),
  is_active boolean not null default true,
  assigned_at timestamptz not null default now(),
  ended_at timestamptz
);

create index complaint_assignments_complaint_idx on public.complaint_assignments (complaint_id, assigned_at desc);
create index complaint_assignments_tech_idx on public.complaint_assignments (technician_id, is_active);

-- Notes and work updates
create table public.complaint_updates (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete restrict,
  author_role text not null check (author_role in ('manager', 'technician')),
  update_type text not null check (
    update_type in (
      'inspection_note',
      'progress_update',
      'resolution_note',
      'verification_rejection',
      'reopen_reason',
      'intake_rejection',
      'manager_note'
    )
  ),
  note text not null check (char_length(trim(note)) between 1 and 1500),
  created_at timestamptz not null default now()
);

create index complaint_updates_complaint_idx on public.complaint_updates (complaint_id, created_at desc);

-- Private evidence metadata (files stored in private Supabase Storage bucket)
create table public.complaint_evidence (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  storage_path text not null unique,
  evidence_type text not null check (evidence_type in ('fault_photo', 'repair_evidence')),
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  file_size_bytes integer not null check (file_size_bytes > 0 and file_size_bytes <= 5242880),
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index complaint_evidence_complaint_idx on public.complaint_evidence (complaint_id, created_at desc);

-- Append-only activity / audit log
create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  event_type text not null check (
    event_type in (
      'complaint_submitted',
      'complaint_reviewed',
      'priority_changed',
      'duplicate_flagged',
      'duplicate_cleared',
      'technician_assigned',
      'assignment_changed',
      'work_started',
      'inspection_note_added',
      'progress_updated',
      'evidence_uploaded',
      'work_marked_resolved',
      'resolution_approved',
      'resolution_rejected',
      'complaint_reopened',
      'complaint_rejected'
    )
  ),
  actor_id uuid references public.profiles (id) on delete set null,
  actor_role text not null check (actor_role in ('citizen', 'manager', 'technician')),
  is_public boolean not null default false,
  summary text not null check (char_length(trim(summary)) between 1 and 500),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index activity_logs_complaint_idx on public.activity_logs (complaint_id, created_at asc);
create index activity_logs_event_idx on public.activity_logs (event_type);

-- Enforce strict immutability of historical audit logs
create or replace function private.prevent_audit_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'activity_logs is append-only and cannot be modified or deleted';
end;
$$;

alter function private.prevent_audit_mutation() owner to postgres;
revoke all on function private.prevent_audit_mutation() from public, anon, authenticated;

create trigger activity_logs_immutable
  before update or delete on public.activity_logs
  for each row
  execute function private.prevent_audit_mutation();

-- ============================================================================
-- 4. Enable RLS & Lock Down Direct Table Privileges
-- ============================================================================

-- water_points
alter table public.water_points enable row level security;
revoke all on table public.water_points from public, anon;
revoke delete on table public.water_points from authenticated;
grant select, insert, update on table public.water_points to authenticated;

create policy "water_points_select_manager"
  on public.water_points for select to authenticated
  using ((select private.is_manager()));

create policy "water_points_select_assigned_technician"
  on public.water_points for select to authenticated
  using ((select private.is_water_point_assigned_to_me(id)));

create policy "water_points_insert_manager"
  on public.water_points for insert to authenticated
  with check ((select private.is_manager()) and (created_by is null or created_by = (select auth.uid())));

create policy "water_points_update_manager"
  on public.water_points for update to authenticated
  using ((select private.is_manager()))
  with check ((select private.is_manager()));

-- complaints (mutations go exclusively through validated SECURITY DEFINER RPCs)
alter table public.complaints enable row level security;
revoke all on table public.complaints from public, anon;
revoke insert, update, delete on table public.complaints from authenticated;
grant select on table public.complaints to authenticated;

create policy "complaints_select_manager"
  on public.complaints for select to authenticated
  using ((select private.is_manager()));

create policy "complaints_select_assigned_technician"
  on public.complaints for select to authenticated
  using (assigned_technician_id = (select auth.uid()) and (select private.is_technician()));

-- complaint_tracking_tokens (completely locked from direct API access)
alter table public.complaint_tracking_tokens enable row level security;
revoke all on table public.complaint_tracking_tokens from public, anon, authenticated;

-- complaint_assignments (read-only for managers & assigned tech; writes via RPC)
alter table public.complaint_assignments enable row level security;
revoke all on table public.complaint_assignments from public, anon;
revoke insert, update, delete on table public.complaint_assignments from authenticated;
grant select on table public.complaint_assignments to authenticated;

create policy "assignments_select_manager"
  on public.complaint_assignments for select to authenticated
  using ((select private.is_manager()));

create policy "assignments_select_own_technician"
  on public.complaint_assignments for select to authenticated
  using (technician_id = (select auth.uid()) and (select private.is_technician()));

-- complaint_updates (read for manager & assigned tech; writes via RPC)
alter table public.complaint_updates enable row level security;
revoke all on table public.complaint_updates from public, anon;
revoke insert, update, delete on table public.complaint_updates from authenticated;
grant select on table public.complaint_updates to authenticated;

create policy "updates_select_manager"
  on public.complaint_updates for select to authenticated
  using ((select private.is_manager()));

create policy "updates_select_assigned_technician"
  on public.complaint_updates for select to authenticated
  using ((select private.is_assigned_to_complaint(complaint_id)));

-- complaint_evidence (read for manager & assigned tech; writes via RPC)
alter table public.complaint_evidence enable row level security;
revoke all on table public.complaint_evidence from public, anon;
revoke insert, update, delete on table public.complaint_evidence from authenticated;
grant select on table public.complaint_evidence to authenticated;

create policy "evidence_select_manager"
  on public.complaint_evidence for select to authenticated
  using ((select private.is_manager()));

create policy "evidence_select_assigned_technician"
  on public.complaint_evidence for select to authenticated
  using ((select private.is_assigned_to_complaint(complaint_id)));

-- activity_logs (append-only; read for manager & assigned tech; writes via RPC)
alter table public.activity_logs enable row level security;
revoke all on table public.activity_logs from public, anon;
revoke insert, update, delete on table public.activity_logs from authenticated;
grant select on table public.activity_logs to authenticated;

create policy "activity_logs_select_manager"
  on public.activity_logs for select to authenticated
  using ((select private.is_manager()));

create policy "activity_logs_select_assigned_technician"
  on public.activity_logs for select to authenticated
  using ((select private.is_assigned_to_complaint(complaint_id)));

-- ============================================================================
-- 5. Public Citizen RPCs (no auth required, strictly scoped outputs)
-- ============================================================================

create or replace function public.get_public_water_point(p_identifier text)
returns table (
  id uuid,
  code text,
  name text,
  area text,
  address text,
  description text,
  status text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    wp.id,
    wp.code,
    wp.name,
    wp.area,
    wp.address,
    wp.description,
    wp.status
  from public.water_points wp
  where wp.id = private.try_parse_uuid(trim(coalesce(p_identifier, '')))
     or upper(wp.code) = upper(trim(coalesce(p_identifier, '')))
  limit 1;
$$;

alter function public.get_public_water_point(text) owner to postgres;
revoke all on function public.get_public_water_point(text) from public;
grant execute on function public.get_public_water_point(text) to anon, authenticated;

create or replace function public.submit_public_complaint(
  p_water_point_identifier text,
  p_category text,
  p_description text,
  p_tracking_token_hash text,
  p_photo_path text default null,
  p_photo_mime text default null,
  p_photo_size integer default null
)
returns table (
  complaint_id uuid,
  reference_code text,
  status text,
  is_potential_duplicate boolean,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_wp_id uuid;
  v_wp_code text;
  v_desc text;
  v_ref text;
  v_suffix text;
  v_attempt integer := 0;
  v_dup_id uuid;
  v_complaint_id uuid;
  v_created_at timestamptz;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_idx integer;
  v_raw_bytes bytea;
  i integer;
begin
  select wp.id, wp.code
    into v_wp_id, v_wp_code
  from public.water_points wp
  where wp.id = private.try_parse_uuid(trim(coalesce(p_water_point_identifier, '')))
     or upper(wp.code) = upper(trim(coalesce(p_water_point_identifier, '')))
  limit 1;

  if v_wp_id is null then
    raise exception 'Water point not found' using errcode = 'P0002';
  end if;

  if p_category not in (
    'water_supply', 'leakage_tap', 'pump_electrical',
    'filtration', 'water_quality', 'sanitation', 'other'
  ) then
    raise exception 'Invalid complaint category' using errcode = '22023';
  end if;

  v_desc := trim(coalesce(p_description, ''));
  if char_length(v_desc) < 10 or char_length(v_desc) > 1000 then
    raise exception 'Description must be between 10 and 1000 characters' using errcode = '22023';
  end if;

  if p_tracking_token_hash is null or p_tracking_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid tracking credential hash' using errcode = '22023';
  end if;

  if p_photo_path is not null then
    if p_photo_path !~ '^submissions/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$' then
      raise exception 'Invalid photo storage path' using errcode = '22023';
    end if;
    if p_photo_mime not in ('image/jpeg', 'image/png', 'image/webp') then
      raise exception 'Invalid photo type' using errcode = '22023';
    end if;
    if p_photo_size is null or p_photo_size <= 0 or p_photo_size > 5242880 then
      raise exception 'Invalid photo size' using errcode = '22023';
    end if;
  end if;

  -- Detect possible open duplicate at same water point & category (flag only, never auto-merge)
  select c.id
    into v_dup_id
  from public.complaints c
  where c.water_point_id = v_wp_id
    and c.category = p_category
    and c.status in ('submitted', 'under_review', 'assigned', 'in_progress', 'reopened')
    and c.created_at >= now() - interval '14 days'
  order by c.created_at desc
  limit 1;

  -- Generate unique human-friendly reference code: PA-YYYYMMDD-XXXXXX
  loop
    v_attempt := v_attempt + 1;
    v_raw_bytes := extensions.gen_random_bytes(6);
    v_suffix := '';
    for i in 0..5 loop
      v_idx := (get_byte(v_raw_bytes, i) % char_length(v_alphabet)) + 1;
      v_suffix := v_suffix || substr(v_alphabet, v_idx, 1);
    end loop;
    v_ref := 'PA-' || to_char(now() at time zone 'UTC', 'YYYYMMDD') || '-' || v_suffix;
    exit when not exists (select 1 from public.complaints where complaints.reference_code = v_ref);
    if v_attempt >= 10 then
      raise exception 'Unable to allocate unique reference code';
    end if;
  end loop;

  insert into public.complaints (
    reference_code,
    water_point_id,
    category,
    description,
    status,
    priority,
    is_potential_duplicate,
    potential_duplicate_of_id
  ) values (
    v_ref,
    v_wp_id,
    p_category,
    v_desc,
    'submitted',
    'medium',
    v_dup_id is not null,
    v_dup_id
  )
  returning id, complaints.created_at
    into v_complaint_id, v_created_at;

  insert into public.complaint_tracking_tokens (complaint_id, token_hash)
  values (v_complaint_id, p_tracking_token_hash);

  if p_photo_path is not null then
    insert into public.complaint_evidence (
      complaint_id,
      storage_path,
      evidence_type,
      mime_type,
      file_size_bytes,
      uploaded_by
    ) values (
      v_complaint_id,
      p_photo_path,
      'fault_photo',
      p_photo_mime,
      p_photo_size,
      null
    );
  end if;

  insert into public.activity_logs (
    complaint_id,
    event_type,
    actor_id,
    actor_role,
    is_public,
    summary,
    metadata
  ) values (
    v_complaint_id,
    'complaint_submitted',
    null,
    'citizen',
    true,
    'Complaint submitted via public water-point reporting page.',
    jsonb_build_object(
      'water_point_code', v_wp_code,
      'category', p_category,
      'has_photo', p_photo_path is not null
    )
  );

  if v_dup_id is not null then
    insert into public.activity_logs (
      complaint_id,
      event_type,
      actor_id,
      actor_role,
      is_public,
      summary,
      metadata
    ) values (
      v_complaint_id,
      'duplicate_flagged',
      null,
      'citizen',
      false,
      'Automatically flagged as a possible duplicate for manager review.',
      jsonb_build_object('matched_complaint_id', v_dup_id)
    );
  end if;

  return query
  select v_complaint_id, v_ref, 'submitted'::text, (v_dup_id is not null), v_created_at;
end;
$$;

alter function public.submit_public_complaint(text, text, text, text, text, text, integer) owner to postgres;
revoke all on function public.submit_public_complaint(text, text, text, text, text, text, integer) from public;
grant execute on function public.submit_public_complaint(text, text, text, text, text, text, integer) to anon, authenticated;

-- Citizen complaint tracking (requires BOTH reference code and matching SHA-256 token hash)
create or replace function public.track_public_complaint(
  p_reference_code text,
  p_tracking_token_hash text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if p_reference_code is null or trim(p_reference_code) = '' then
    return null;
  end if;
  if p_tracking_token_hash is null or p_tracking_token_hash !~ '^[0-9a-f]{64}$' then
    return null;
  end if;

  select jsonb_build_object(
    'reference_code', c.reference_code,
    'category', c.category,
    'description', c.description,
    'status', c.status,
    'priority', c.priority,
    'created_at', c.created_at,
    'updated_at', c.updated_at,
    'water_point', jsonb_build_object(
      'code', wp.code,
      'name', wp.name,
      'area', wp.area,
      'address', wp.address
    ),
    'timeline', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'event_type', al.event_type,
          'summary', al.summary,
          'created_at', al.created_at
        )
        order by al.created_at asc
      )
      from public.activity_logs al
      where al.complaint_id = c.id
        and al.is_public = true
    ), '[]'::jsonb)
  )
  into v_result
  from public.complaints c
  join public.complaint_tracking_tokens ct on ct.complaint_id = c.id
  join public.water_points wp on wp.id = c.water_point_id
  where upper(c.reference_code) = upper(trim(p_reference_code))
    and ct.token_hash = p_tracking_token_hash
  limit 1;

  return v_result;
end;
$$;

alter function public.track_public_complaint(text, text) owner to postgres;
revoke all on function public.track_public_complaint(text, text) from public;
grant execute on function public.track_public_complaint(text, text) to anon, authenticated;

-- ============================================================================
-- 6. Authenticated Staff Workflow RPCs (atomic, server-derived actor, validated)
-- ============================================================================

-- Manager: review complaint / update priority / manage duplicate flag
create or replace function public.manager_update_complaint(
  p_complaint_id uuid,
  p_action text,
  p_priority text default null,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_c public.complaints%rowtype;
  v_note text;
begin
  if not (select private.is_manager()) then
    raise exception 'Manager permission required' using errcode = '42501';
  end if;

  select * into v_c from public.complaints where id = p_complaint_id for update;
  if not found then
    raise exception 'Complaint not found' using errcode = 'P0002';
  end if;

  if p_action = 'mark_under_review' then
    if v_c.status not in ('submitted', 'reopened') then
      raise exception 'Invalid status transition from % to under_review', v_c.status using errcode = '22023';
    end if;
    update public.complaints set status = 'under_review' where id = p_complaint_id;
    insert into public.activity_logs (complaint_id, event_type, actor_id, actor_role, is_public, summary, metadata)
    values (
      p_complaint_id, 'complaint_reviewed', v_actor_id, 'manager', true,
      'Complaint moved under review by operations.',
      jsonb_build_object('from_status', v_c.status, 'to_status', 'under_review')
    );

  elsif p_action = 'set_priority' then
    if p_priority not in ('low', 'medium', 'high', 'critical') then
      raise exception 'Invalid priority value' using errcode = '22023';
    end if;
    if v_c.priority <> p_priority then
      update public.complaints set priority = p_priority where id = p_complaint_id;
      insert into public.activity_logs (complaint_id, event_type, actor_id, actor_role, is_public, summary, metadata)
      values (
        p_complaint_id, 'priority_changed', v_actor_id, 'manager', false,
        'Priority updated from ' || v_c.priority || ' to ' || p_priority || '.',
        jsonb_build_object('from_priority', v_c.priority, 'to_priority', p_priority)
      );
    end if;

  elsif p_action = 'clear_duplicate' then
    update public.complaints
      set is_potential_duplicate = false, duplicate_reviewed = true
    where id = p_complaint_id;
    insert into public.activity_logs (complaint_id, event_type, actor_id, actor_role, is_public, summary, metadata)
    values (
      p_complaint_id, 'duplicate_cleared', v_actor_id, 'manager', false,
      'Manager reviewed and cleared possible duplicate flag.', '{}'::jsonb
    );

  elsif p_action = 'flag_duplicate' then
    update public.complaints
      set is_potential_duplicate = true, duplicate_reviewed = true
    where id = p_complaint_id;
    insert into public.activity_logs (complaint_id, event_type, actor_id, actor_role, is_public, summary, metadata)
    values (
      p_complaint_id, 'duplicate_flagged', v_actor_id, 'manager', false,
      'Manager flagged complaint as a possible duplicate for review.', '{}'::jsonb
    );

  elsif p_action = 'reject_intake' then
    if v_c.status not in ('submitted', 'under_review', 'reopened') then
      raise exception 'Cannot reject complaint at intake from status %', v_c.status using errcode = '22023';
    end if;
    v_note := trim(coalesce(p_reason, ''));
    if char_length(v_note) < 5 or char_length(v_note) > 1000 then
      raise exception 'A rejection reason (5-1000 characters) is required' using errcode = '22023';
    end if;
    update public.complaints
      set status = 'rejected', rejection_reason = v_note
    where id = p_complaint_id;
    insert into public.complaint_updates (complaint_id, author_id, author_role, update_type, note)
    values (p_complaint_id, v_actor_id, 'manager', 'intake_rejection', v_note);
    insert into public.activity_logs (complaint_id, event_type, actor_id, actor_role, is_public, summary, metadata)
    values (
      p_complaint_id, 'complaint_rejected', v_actor_id, 'manager', true,
      'Complaint was reviewed and closed as invalid or unsupported.',
      jsonb_build_object('from_status', v_c.status, 'to_status', 'rejected')
    );

  elsif p_action = 'approve_verification' then
    if v_c.status <> 'resolved' then
      raise exception 'Only resolved complaints can be verified and closed' using errcode = '22023';
    end if;
    if v_c.assigned_technician_id is not null and v_c.assigned_technician_id = v_actor_id then
      raise exception 'Cannot verify your own assigned repair' using errcode = '42501';
    end if;
    update public.complaints
      set status = 'verified_closed', verified_at = now(), verified_by = v_actor_id
    where id = p_complaint_id;
    insert into public.activity_logs (complaint_id, event_type, actor_id, actor_role, is_public, summary, metadata)
    values (
      p_complaint_id, 'resolution_approved', v_actor_id, 'manager', true,
      'Repair verified and approved by manager. Complaint closed.',
      jsonb_build_object('from_status', v_c.status, 'to_status', 'verified_closed')
    );

  elsif p_action = 'reject_verification' then
    if v_c.status <> 'resolved' then
      raise exception 'Only resolved complaints can have verification rejected' using errcode = '22023';
    end if;
    v_note := trim(coalesce(p_reason, ''));
    if char_length(v_note) < 5 or char_length(v_note) > 1000 then
      raise exception 'A reason (5-1000 characters) is required when rejecting repair verification' using errcode = '22023';
    end if;
    update public.complaints
      set status = 'reopened', rejection_reason = v_note, reopened_at = now(), resolved_at = null
    where id = p_complaint_id;
    insert into public.complaint_updates (complaint_id, author_id, author_role, update_type, note)
    values (p_complaint_id, v_actor_id, 'manager', 'verification_rejection', v_note);
    insert into public.activity_logs (complaint_id, event_type, actor_id, actor_role, is_public, summary, metadata)
    values (
      p_complaint_id, 'resolution_rejected', v_actor_id, 'manager', true,
      'Repair verification was rejected and returned for follow-up work.',
      jsonb_build_object('from_status', v_c.status, 'to_status', 'reopened')
    );

  elsif p_action = 'reopen' then
    if v_c.status not in ('resolved', 'verified_closed', 'rejected') then
      raise exception 'Cannot reopen complaint from status %', v_c.status using errcode = '22023';
    end if;
    v_note := trim(coalesce(p_reason, ''));
    if char_length(v_note) < 5 or char_length(v_note) > 1000 then
      raise exception 'A reason (5-1000 characters) is required to reopen a complaint' using errcode = '22023';
    end if;
    update public.complaints
      set status = 'reopened', reopened_at = now(), verified_at = null, verified_by = null, resolved_at = null
    where id = p_complaint_id;
    insert into public.complaint_updates (complaint_id, author_id, author_role, update_type, note)
    values (p_complaint_id, v_actor_id, 'manager', 'reopen_reason', v_note);
    insert into public.activity_logs (complaint_id, event_type, actor_id, actor_role, is_public, summary, metadata)
    values (
      p_complaint_id, 'complaint_reopened', v_actor_id, 'manager', true,
      'Complaint reopened for further maintenance review.',
      jsonb_build_object('from_status', v_c.status, 'to_status', 'reopened')
    );

  elsif p_action = 'add_note' then
    v_note := trim(coalesce(p_reason, ''));
    if char_length(v_note) < 2 or char_length(v_note) > 1500 then
      raise exception 'Note must be between 2 and 1500 characters' using errcode = '22023';
    end if;
    insert into public.complaint_updates (complaint_id, author_id, author_role, update_type, note)
    values (p_complaint_id, v_actor_id, 'manager', 'manager_note', v_note);
    insert into public.activity_logs (complaint_id, event_type, actor_id, actor_role, is_public, summary, metadata)
    values (
      p_complaint_id, 'progress_updated', v_actor_id, 'manager', false,
      'Manager added an operational note.', '{}'::jsonb
    );

  else
    raise exception 'Unsupported manager action: %', p_action using errcode = '22023';
  end if;

  return jsonb_build_object('ok', true, 'complaint_id', p_complaint_id);
end;
$$;

alter function public.manager_update_complaint(uuid, text, text, text) owner to postgres;
revoke all on function public.manager_update_complaint(uuid, text, text, text) from public, anon;
grant execute on function public.manager_update_complaint(uuid, text, text, text) to authenticated;

-- Manager: assign or reassign a technician
create or replace function public.assign_complaint_technician(
  p_complaint_id uuid,
  p_technician_id uuid,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_c public.complaints%rowtype;
  v_tech_name text;
  v_is_reassign boolean;
  v_next_status text;
  v_clean_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  if not (select private.is_manager()) then
    raise exception 'Manager permission required' using errcode = '42501';
  end if;

  select * into v_c from public.complaints where id = p_complaint_id for update;
  if not found then
    raise exception 'Complaint not found' using errcode = 'P0002';
  end if;

  if v_c.status in ('verified_closed', 'rejected') then
    raise exception 'Cannot assign a technician to a closed or rejected complaint' using errcode = '22023';
  end if;

  select full_name into v_tech_name
  from public.profiles
  where id = p_technician_id
    and role = 'technician';

  if v_tech_name is null then
    raise exception 'Selected user is not a valid technician' using errcode = '22023';
  end if;

  v_is_reassign := (v_c.assigned_technician_id is not null and v_c.assigned_technician_id <> p_technician_id);
  v_next_status := case
    when v_c.status in ('submitted', 'under_review', 'reopened') then 'assigned'
    else v_c.status
  end;

  update public.complaint_assignments
    set is_active = false, ended_at = now()
  where complaint_id = p_complaint_id and is_active = true;

  insert into public.complaint_assignments (complaint_id, technician_id, assigned_by, note, is_active)
  values (p_complaint_id, p_technician_id, v_actor_id, v_clean_note, true);

  update public.complaints
    set assigned_technician_id = p_technician_id,
        status = v_next_status
  where id = p_complaint_id;

  insert into public.activity_logs (complaint_id, event_type, actor_id, actor_role, is_public, summary, metadata)
  values (
    p_complaint_id,
    case when v_is_reassign then 'assignment_changed' else 'technician_assigned' end,
    v_actor_id,
    'manager',
    true,
    case
      when v_is_reassign then 'Complaint reassigned to a technician.'
      else 'Complaint assigned to a technician for inspection.'
    end,
    jsonb_build_object(
      'from_status', v_c.status,
      'to_status', v_next_status,
      'technician_name', v_tech_name,
      'technician_id', p_technician_id
    )
  );

  return jsonb_build_object('ok', true, 'complaint_id', p_complaint_id, 'status', v_next_status);
end;
$$;

alter function public.assign_complaint_technician(uuid, uuid, text) owner to postgres;
revoke all on function public.assign_complaint_technician(uuid, uuid, text) from public, anon;
grant execute on function public.assign_complaint_technician(uuid, uuid, text) to authenticated;

-- Technician: start work, record notes, attach repair evidence, or mark resolved
create or replace function public.technician_update_job(
  p_complaint_id uuid,
  p_action text,
  p_note text default null,
  p_storage_path text default null,
  p_mime_type text default null,
  p_file_size integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_c public.complaints%rowtype;
  v_note text := trim(coalesce(p_note, ''));
begin
  if not (select private.is_technician()) then
    raise exception 'Technician permission required' using errcode = '42501';
  end if;

  select * into v_c from public.complaints where id = p_complaint_id for update;
  if not found then
    raise exception 'Assigned job not found' using errcode = 'P0002';
  end if;

  if v_c.assigned_technician_id is distinct from v_actor_id then
    raise exception 'You can only update jobs assigned to you' using errcode = '42501';
  end if;

  if p_action = 'start_work' then
    if v_c.status not in ('assigned', 'reopened') then
      raise exception 'Cannot start work from status %', v_c.status using errcode = '22023';
    end if;
    update public.complaints set status = 'in_progress' where id = p_complaint_id;
    insert into public.activity_logs (complaint_id, event_type, actor_id, actor_role, is_public, summary, metadata)
    values (
      p_complaint_id, 'work_started', v_actor_id, 'technician', true,
      'Technician started inspection and repair work.',
      jsonb_build_object('from_status', v_c.status, 'to_status', 'in_progress')
    );

  elsif p_action = 'add_inspection_note' then
    if v_c.status not in ('assigned', 'in_progress', 'reopened') then
      raise exception 'Cannot add inspection notes in status %', v_c.status using errcode = '22023';
    end if;
    if char_length(v_note) < 3 or char_length(v_note) > 1500 then
      raise exception 'Inspection note must be between 3 and 1500 characters' using errcode = '22023';
    end if;
    insert into public.complaint_updates (complaint_id, author_id, author_role, update_type, note)
    values (p_complaint_id, v_actor_id, 'technician', 'inspection_note', v_note);
    insert into public.activity_logs (complaint_id, event_type, actor_id, actor_role, is_public, summary, metadata)
    values (
      p_complaint_id, 'inspection_note_added', v_actor_id, 'technician', false,
      'Technician recorded inspection findings.', '{}'::jsonb
    );

  elsif p_action = 'add_progress_note' then
    if v_c.status not in ('assigned', 'in_progress', 'reopened') then
      raise exception 'Cannot add progress notes in status %', v_c.status using errcode = '22023';
    end if;
    if char_length(v_note) < 3 or char_length(v_note) > 1500 then
      raise exception 'Progress note must be between 3 and 1500 characters' using errcode = '22023';
    end if;
    insert into public.complaint_updates (complaint_id, author_id, author_role, update_type, note)
    values (p_complaint_id, v_actor_id, 'technician', 'progress_update', v_note);
    insert into public.activity_logs (complaint_id, event_type, actor_id, actor_role, is_public, summary, metadata)
    values (
      p_complaint_id, 'progress_updated', v_actor_id, 'technician', false,
      'Technician posted a repair progress update.', '{}'::jsonb
    );

  elsif p_action = 'attach_evidence' then
    if v_c.status not in ('assigned', 'in_progress', 'reopened') then
      raise exception 'Cannot upload evidence in status %', v_c.status using errcode = '22023';
    end if;
    if p_storage_path is null or p_storage_path !~ ('^repairs/' || p_complaint_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$') then
      raise exception 'Invalid repair evidence storage path' using errcode = '22023';
    end if;
    if p_mime_type not in ('image/jpeg', 'image/png', 'image/webp') then
      raise exception 'Invalid image type' using errcode = '22023';
    end if;
    if p_file_size is null or p_file_size <= 0 or p_file_size > 5242880 then
      raise exception 'Invalid file size' using errcode = '22023';
    end if;
    insert into public.complaint_evidence (complaint_id, storage_path, evidence_type, mime_type, file_size_bytes, uploaded_by)
    values (p_complaint_id, p_storage_path, 'repair_evidence', p_mime_type, p_file_size, v_actor_id);
    insert into public.activity_logs (complaint_id, event_type, actor_id, actor_role, is_public, summary, metadata)
    values (
      p_complaint_id, 'evidence_uploaded', v_actor_id, 'technician', false,
      'Technician uploaded repair photo evidence.',
      jsonb_build_object('mime_type', p_mime_type)
    );

  elsif p_action = 'mark_resolved' then
    if v_c.status not in ('in_progress', 'reopened') then
      raise exception 'Job must be in progress (or reopened) before marking resolved' using errcode = '22023';
    end if;
    if char_length(v_note) < 5 or char_length(v_note) > 1500 then
      raise exception 'Resolution notes (5-1500 characters) are required' using errcode = '22023';
    end if;
    update public.complaints
      set status = 'resolved', resolution_notes = v_note, resolved_at = now()
    where id = p_complaint_id;
    insert into public.complaint_updates (complaint_id, author_id, author_role, update_type, note)
    values (p_complaint_id, v_actor_id, 'technician', 'resolution_note', v_note);
    insert into public.activity_logs (complaint_id, event_type, actor_id, actor_role, is_public, summary, metadata)
    values (
      p_complaint_id, 'work_marked_resolved', v_actor_id, 'technician', true,
      'Repair marked as resolved and submitted for manager verification.',
      jsonb_build_object('from_status', v_c.status, 'to_status', 'resolved')
    );

  else
    raise exception 'Unsupported technician action: %', p_action using errcode = '22023';
  end if;

  return jsonb_build_object('ok', true, 'complaint_id', p_complaint_id);
end;
$$;

alter function public.technician_update_job(uuid, text, text, text, text, integer) owner to postgres;
revoke all on function public.technician_update_job(uuid, text, text, text, text, integer) from public, anon;
grant execute on function public.technician_update_job(uuid, text, text, text, text, integer) to authenticated;

-- ============================================================================
-- 7. Private Storage Bucket & Strict Storage RLS Policies
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'complaint-evidence',
  'complaint-evidence',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- Citizens (and staff using public form) may upload ONLY into submissions/<uuid>/<uuid>.<ext>
-- Zero SELECT/UPDATE/DELETE for anon — no listing, reading, or overwriting!
create policy "evidence_anon_upload_submissions"
  on storage.objects for insert
  to anon, authenticated
  with check (
    bucket_id = 'complaint-evidence'
    and name ~ '^submissions/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$'
  );

-- Assigned technicians may upload ONLY into repairs/<assigned_complaint_id>/<uuid>.<ext>
create policy "evidence_tech_upload_assigned"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'complaint-evidence'
    and (select private.is_technician())
    and name ~ '^repairs/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$'
    and (select private.is_assigned_to_complaint(private.try_parse_uuid(split_part(name, '/', 2))))
  );

-- Managers can read (and generate short-lived signed URLs for) all objects in complaint-evidence
create policy "evidence_manager_select_all"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'complaint-evidence'
    and (select private.is_manager())
  );

-- Assigned technicians can read objects registered to their assigned complaints only
create policy "evidence_tech_select_assigned"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'complaint-evidence'
    and (select private.is_technician())
    and exists (
      select 1
      from public.complaint_evidence ce
      join public.complaints c on c.id = ce.complaint_id
      where ce.storage_path = storage.objects.name
        and c.assigned_technician_id = (select auth.uid())
    )
  );

notify pgrst, 'reload schema';

commit;
