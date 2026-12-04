-- TributeTrack initial schema
-- Funeral donation management and accountability platform.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Profiles (one per auth user). Login is username + password; the username is
-- mapped to a synthetic email address on the client.
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  display_name text,
  phone text,
  role text not null default 'family' check (role in ('admin', 'family')),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username, display_name, phone)
  values (
    new.id,
    lower(coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1))),
    nullif(new.raw_user_meta_data ->> 'display_name', ''),
    nullif(new.raw_user_meta_data ->> 'phone', '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (select 1 from public.profiles where username = lower(trim(p_username)));
$$;

-- ---------------------------------------------------------------------------
-- Memorials (the deceased's profile). Requires admin approval before use.
-- ---------------------------------------------------------------------------
create table public.memorials (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  deceased_name text not null check (length(trim(deceased_name)) > 1),
  title_line text not null default 'The Entire Family Of The Late',
  age int check (age between 0 and 130),
  date_of_birth date,
  date_of_death date,
  burial_start date not null,
  burial_end date not null,
  location text,
  family_contact_name text,
  family_contact_phone text,
  photo_path text,
  secondary_photo_path text,
  receipt_message text not null default 'May God Bless You For Your Kind Contributions',
  currency text not null default 'GHS',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'suspended', 'closed')),
  review_note text,
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id),
  display_token text not null unique default encode(extensions.gen_random_bytes(12), 'hex'),
  display_show_names boolean not null default true,
  receipt_seq int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint burial_window check (burial_end >= burial_start and burial_end - burial_start <= 2)
);

create index memorials_owner_idx on public.memorials (owner_id);
create index memorials_status_idx on public.memorials (status);

create or replace function public.owns_memorial(p_memorial uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.memorials where id = p_memorial and owner_id = auth.uid());
$$;

-- Beneficiaries: the people a donation can be directed "To" (spouse, children...)
create table public.memorial_beneficiaries (
  id uuid primary key default gen_random_uuid(),
  memorial_id uuid not null references public.memorials (id) on delete cascade,
  name text not null,
  relationship text not null default 'relative'
    check (relationship in ('spouse', 'child', 'sibling', 'parent', 'grandchild', 'relative', 'other')),
  created_at timestamptz not null default now()
);
create index beneficiaries_memorial_idx on public.memorial_beneficiaries (memorial_id);

-- Representatives: family members allowed to operate the donation booth.
create table public.representatives (
  id uuid primary key default gen_random_uuid(),
  memorial_id uuid not null references public.memorials (id) on delete cascade,
  full_name text not null,
  phone text,
  relationship text,
  role text not null default 'recorder' check (role in ('recorder', 'supervisor')),
  pin_hash text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index reps_memorial_idx on public.representatives (memorial_id);

-- Booth sessions: only one active session (one operator) per memorial.
create table public.booth_sessions (
  id uuid primary key default gen_random_uuid(),
  memorial_id uuid not null references public.memorials (id) on delete cascade,
  representative_id uuid not null references public.representatives (id) on delete cascade,
  rep_name text not null,
  rep_role text not null,
  token_hash text not null unique,
  device_label text,
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  ended_at timestamptz,
  end_reason text
);
create unique index booth_one_active_session on public.booth_sessions (memorial_id) where ended_at is null;
create index booth_sessions_memorial_idx on public.booth_sessions (memorial_id, started_at desc);

-- Donations
create table public.donations (
  id uuid primary key default gen_random_uuid(),
  memorial_id uuid not null references public.memorials (id) on delete cascade,
  receipt_no int not null,
  donor_name text not null,
  donor_phone text,
  donor_category text not null default 'individual'
    check (donor_category in ('individual', 'family', 'group', 'church', 'company', 'association', 'other')),
  affiliation text,
  recipient_type text not null default 'family'
    check (recipient_type in ('family', 'spouse', 'child', 'sibling', 'parent', 'grandchild', 'relative', 'other')),
  recipient_name text,
  amount numeric(12, 2) not null check (amount > 0),
  method text not null check (method in ('cash', 'momo', 'bank')),
  provider text,
  account_number text,
  transaction_id text,
  note text,
  representative_id uuid references public.representatives (id) on delete set null,
  rep_name text,
  session_id uuid references public.booth_sessions (id) on delete set null,
  recorded_by uuid references public.profiles (id) on delete set null,
  status text not null default 'valid' check (status in ('valid', 'void')),
  void_reason text,
  voided_at timestamptz,
  voided_by_name text,
  print_count int not null default 0,
  created_at timestamptz not null default now(),
  unique (memorial_id, receipt_no)
);
create index donations_memorial_idx on public.donations (memorial_id, created_at desc);

-- Disbursements (expenses paid out of collections)
create table public.disbursements (
  id uuid primary key default gen_random_uuid(),
  memorial_id uuid not null references public.memorials (id) on delete cascade,
  description text not null,
  category text not null default 'other'
    check (category in ('mortuary', 'funeral_home', 'coffin', 'catering', 'canopies_chairs', 'music_sound',
                        'printing', 'transport', 'church', 'venue', 'refreshments', 'other')),
  payee text,
  amount numeric(12, 2) not null check (amount > 0),
  method text not null default 'cash' check (method in ('cash', 'momo', 'bank', 'cheque')),
  reference text,
  spent_on date not null default current_date,
  recorded_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index disbursements_memorial_idx on public.disbursements (memorial_id, spent_on desc);

-- Activity log (audit trail)
create table public.activity_logs (
  id bigint generated always as identity primary key,
  memorial_id uuid references public.memorials (id) on delete cascade,
  actor_user uuid references public.profiles (id) on delete set null,
  actor_name text,
  session_id uuid references public.booth_sessions (id) on delete set null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index activity_memorial_idx on public.activity_logs (memorial_id, created_at desc);
create index activity_created_idx on public.activity_logs (created_at desc);

create or replace function public._username()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select username from public.profiles where id = auth.uid();
$$;

create or replace function public._log(p_memorial uuid, p_action text, p_details jsonb default '{}'::jsonb,
                                        p_actor_name text default null, p_session uuid default null)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.activity_logs (memorial_id, actor_user, actor_name, session_id, action, details)
  values (p_memorial, auth.uid(), coalesce(p_actor_name, public._username()), p_session, p_action, coalesce(p_details, '{}'::jsonb));
$$;

-- ---------------------------------------------------------------------------
-- Memorial guards and triggers
-- ---------------------------------------------------------------------------
create or replace function public.memorials_before_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if not public.is_admin() then
      new.owner_id := auth.uid();
      new.status := 'pending';
      new.review_note := null;
      new.reviewed_at := null;
      new.reviewed_by := null;
      new.receipt_seq := 0;
    end if;
  else
    new.updated_at := now();
  end if;
  return new;
end;
$$;

create trigger memorials_before_write
before insert or update on public.memorials
for each row execute function public.memorials_before_write();

create or replace function public.memorials_after_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform public._log(new.id, 'memorial_created', jsonb_build_object('deceased_name', new.deceased_name));
  elsif new.status is distinct from old.status then
    perform public._log(new.id, 'memorial_status_changed',
      jsonb_build_object('from', old.status, 'to', new.status, 'note', new.review_note));
  elsif new.receipt_seq is distinct from old.receipt_seq then
    null; -- counter updates are logged with the donation
  else
    perform public._log(new.id, 'memorial_updated', '{}'::jsonb);
  end if;
  return new;
end;
$$;

create trigger memorials_after_write
after insert or update on public.memorials
for each row execute function public.memorials_after_write();

create or replace function public.disbursements_after_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform public._log(new.memorial_id, 'disbursement_added',
      jsonb_build_object('description', new.description, 'amount', new.amount, 'category', new.category));
    return new;
  else
    perform public._log(old.memorial_id, 'disbursement_deleted',
      jsonb_build_object('description', old.description, 'amount', old.amount));
    return old;
  end if;
end;
$$;

create trigger disbursements_after_write
after insert or delete on public.disbursements
for each row execute function public.disbursements_after_write();

create or replace function public.beneficiaries_after_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform public._log(new.memorial_id, 'beneficiary_added', jsonb_build_object('name', new.name, 'relationship', new.relationship));
    return new;
  else
    perform public._log(old.memorial_id, 'beneficiary_removed', jsonb_build_object('name', old.name));
    return old;
  end if;
end;
$$;

create trigger beneficiaries_after_write
after insert or delete on public.memorial_beneficiaries
for each row execute function public.beneficiaries_after_write();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.memorials enable row level security;
alter table public.memorial_beneficiaries enable row level security;
alter table public.representatives enable row level security;
alter table public.booth_sessions enable row level security;
alter table public.donations enable row level security;
alter table public.disbursements enable row level security;
alter table public.activity_logs enable row level security;

create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy memorials_select on public.memorials for select to authenticated
  using (owner_id = auth.uid() or public.is_admin());
create policy memorials_insert on public.memorials for insert to authenticated
  with check (owner_id = auth.uid() or public.is_admin());
create policy memorials_update on public.memorials for update to authenticated
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());
create policy memorials_delete on public.memorials for delete to authenticated
  using (public.is_admin() or (owner_id = auth.uid() and status in ('pending', 'rejected')));

create policy beneficiaries_select on public.memorial_beneficiaries for select to authenticated
  using (public.owns_memorial(memorial_id) or public.is_admin());
create policy beneficiaries_insert on public.memorial_beneficiaries for insert to authenticated
  with check (public.owns_memorial(memorial_id));
create policy beneficiaries_delete on public.memorial_beneficiaries for delete to authenticated
  using (public.owns_memorial(memorial_id));

create policy reps_select on public.representatives for select to authenticated
  using (public.owns_memorial(memorial_id) or public.is_admin());

create policy sessions_select on public.booth_sessions for select to authenticated
  using (public.owns_memorial(memorial_id) or public.is_admin());

create policy donations_select on public.donations for select to authenticated
  using (public.owns_memorial(memorial_id) or public.is_admin());

create policy disbursements_select on public.disbursements for select to authenticated
  using (public.owns_memorial(memorial_id) or public.is_admin());
create policy disbursements_insert on public.disbursements for insert to authenticated
  with check (public.owns_memorial(memorial_id)
              and exists (select 1 from public.memorials m where m.id = memorial_id and m.status in ('approved', 'closed')));
create policy disbursements_delete on public.disbursements for delete to authenticated
  using (public.owns_memorial(memorial_id));

create policy activity_select on public.activity_logs for select to authenticated
  using (public.is_admin() or (memorial_id is not null and public.owns_memorial(memorial_id)));

-- Explicit privileges (column-level where needed)
revoke all on all tables in schema public from anon;
revoke all on all tables in schema public from authenticated;

grant select on public.profiles to authenticated;
grant update (display_name, phone) on public.profiles to authenticated;

grant select, insert, delete on public.memorials to authenticated;
grant update (deceased_name, title_line, age, date_of_birth, date_of_death, burial_start, burial_end, location,
              family_contact_name, family_contact_phone, photo_path, secondary_photo_path, receipt_message,
              display_show_names) on public.memorials to authenticated;

grant select, insert, delete on public.memorial_beneficiaries to authenticated;
grant select (id, memorial_id, full_name, phone, relationship, role, active, created_at) on public.representatives to authenticated;
grant select on public.booth_sessions to authenticated;
grant select on public.donations to authenticated;
grant select, insert, delete on public.disbursements to authenticated;
grant select on public.activity_logs to authenticated;

-- ---------------------------------------------------------------------------
-- RPC: representatives
-- ---------------------------------------------------------------------------
create or replace function public.create_representative(p_memorial uuid, p_full_name text, p_phone text,
                                                         p_relationship text, p_role text, p_pin text)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare v_id uuid;
begin
  if not public.owns_memorial(p_memorial) then raise exception 'Not authorised for this memorial'; end if;
  if p_pin !~ '^[0-9]{4,6}$' then raise exception 'PIN must be 4 to 6 digits'; end if;
  if coalesce(trim(p_full_name), '') = '' then raise exception 'Name is required'; end if;
  insert into public.representatives (memorial_id, full_name, phone, relationship, role, pin_hash)
  values (p_memorial, trim(p_full_name), nullif(trim(p_phone), ''), nullif(trim(p_relationship), ''),
          coalesce(p_role, 'recorder'), crypt(p_pin, gen_salt('bf')))
  returning id into v_id;
  perform public._log(p_memorial, 'representative_added', jsonb_build_object('name', p_full_name, 'role', p_role));
  return v_id;
end;
$$;

create or replace function public.update_representative(p_rep uuid, p_full_name text, p_phone text,
                                                         p_relationship text, p_role text, p_active boolean,
                                                         p_pin text default null)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare r public.representatives;
begin
  select * into r from public.representatives where id = p_rep;
  if not found or not public.owns_memorial(r.memorial_id) then raise exception 'Not authorised'; end if;
  if p_pin is not null and p_pin <> '' and p_pin !~ '^[0-9]{4,6}$' then raise exception 'PIN must be 4 to 6 digits'; end if;
  update public.representatives set
    full_name = coalesce(nullif(trim(p_full_name), ''), full_name),
    phone = nullif(trim(p_phone), ''),
    relationship = nullif(trim(p_relationship), ''),
    role = coalesce(p_role, role),
    active = coalesce(p_active, active),
    pin_hash = case when coalesce(p_pin, '') <> '' then crypt(p_pin, gen_salt('bf')) else pin_hash end
  where id = p_rep;
  if p_active = false then
    update public.booth_sessions set ended_at = now(), end_reason = 'representative_disabled'
    where representative_id = p_rep and ended_at is null;
  end if;
  perform public._log(r.memorial_id, 'representative_updated',
    jsonb_build_object('name', coalesce(nullif(trim(p_full_name), ''), r.full_name), 'role', p_role, 'active', p_active,
                       'pin_changed', coalesce(p_pin, '') <> ''));
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: booth sessions
-- ---------------------------------------------------------------------------
create or replace function public.start_booth_session(p_memorial uuid, p_rep uuid, p_pin text, p_device text default null)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  m public.memorials;
  r public.representatives;
  act public.booth_sessions;
  v_token text;
  v_id uuid;
begin
  select * into m from public.memorials where id = p_memorial for update;
  if not found or (m.owner_id <> auth.uid()) then
    return json_build_object('ok', false, 'error', 'You are not authorised for this memorial.');
  end if;
  if m.status <> 'approved' then
    return json_build_object('ok', false, 'error', 'This memorial is not active. Current status: ' || m.status || '.');
  end if;
  select * into r from public.representatives where id = p_rep and memorial_id = p_memorial and active;
  if not found then
    return json_build_object('ok', false, 'error', 'Representative not found or disabled.');
  end if;
  if r.pin_hash <> crypt(p_pin, r.pin_hash) then
    perform public._log(p_memorial, 'booth_pin_failed', jsonb_build_object('representative', r.full_name, 'device', p_device), r.full_name);
    return json_build_object('ok', false, 'error', 'Incorrect PIN.');
  end if;

  -- release sessions that have been silent for more than 10 minutes
  update public.booth_sessions set ended_at = now(), end_reason = 'timeout'
  where memorial_id = p_memorial and ended_at is null and last_seen_at < now() - interval '10 minutes';

  select * into act from public.booth_sessions where memorial_id = p_memorial and ended_at is null limit 1;
  if found then
    if act.representative_id = p_rep and act.device_label is not distinct from p_device then
      -- same operator on the same device: take over seamlessly
      update public.booth_sessions set ended_at = now(), end_reason = 'resumed' where id = act.id;
    else
      perform public._log(p_memorial, 'booth_session_blocked',
        jsonb_build_object('requested_by', r.full_name, 'active_operator', act.rep_name, 'device', p_device), r.full_name);
      return json_build_object('ok', false, 'busy', true,
        'error', act.rep_name || ' is currently recording donations (since ' ||
                 to_char(act.started_at at time zone 'Africa/Accra', 'HH24:MI') ||
                 coalesce(' on ' || act.device_label, '') || '). Only one person can record at a time.');
    end if;
  end if;

  v_token := encode(gen_random_bytes(24), 'hex');
  insert into public.booth_sessions (memorial_id, representative_id, rep_name, rep_role, token_hash, device_label)
  values (p_memorial, p_rep, r.full_name, r.role, encode(digest(v_token, 'sha256'), 'hex'), p_device)
  returning id into v_id;

  perform public._log(p_memorial, 'booth_session_started', jsonb_build_object('device', p_device), r.full_name, v_id);

  return json_build_object('ok', true, 'session_id', v_id, 'token', v_token,
                           'rep_id', r.id, 'rep_name', r.full_name, 'rep_role', r.role);
end;
$$;

create or replace function public._session_for_token(p_token text)
returns public.booth_sessions
language plpgsql
security definer
set search_path = public, extensions
as $$
declare s public.booth_sessions;
begin
  select * into s from public.booth_sessions
  where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex') and ended_at is null;
  if not found then
    raise exception 'SESSION_ENDED: Your booth session has ended. Please sign in again with your PIN.';
  end if;
  if not public.owns_memorial(s.memorial_id) then
    raise exception 'Not authorised for this memorial';
  end if;
  return s;
end;
$$;

create or replace function public.booth_heartbeat(p_token text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare s public.booth_sessions;
begin
  select * into s from public.booth_sessions
  where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex');
  if not found or s.ended_at is not null or not public.owns_memorial(s.memorial_id) then
    return json_build_object('active', false, 'reason', coalesce(s.end_reason, 'ended'));
  end if;
  update public.booth_sessions set last_seen_at = now() where id = s.id;
  return json_build_object('active', true);
end;
$$;

create or replace function public.end_booth_session(p_token text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare s public.booth_sessions;
begin
  select * into s from public.booth_sessions
  where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex') and ended_at is null;
  if not found then return; end if;
  if not public.owns_memorial(s.memorial_id) then raise exception 'Not authorised'; end if;
  update public.booth_sessions set ended_at = now(), end_reason = 'signed_out' where id = s.id;
  perform public._log(s.memorial_id, 'booth_session_ended', '{}'::jsonb, s.rep_name, s.id);
end;
$$;

create or replace function public.force_end_sessions(p_memorial uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare v_count int;
begin
  if not (public.owns_memorial(p_memorial) or public.is_admin()) then raise exception 'Not authorised'; end if;
  update public.booth_sessions set ended_at = now(), end_reason = 'force_ended'
  where memorial_id = p_memorial and ended_at is null;
  get diagnostics v_count = row_count;
  perform public._log(p_memorial, 'booth_session_force_ended', jsonb_build_object('sessions', v_count));
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: donations
-- ---------------------------------------------------------------------------
create or replace function public.record_donation(
  p_token text,
  p_donor_name text,
  p_donor_phone text,
  p_donor_category text,
  p_affiliation text,
  p_recipient_type text,
  p_recipient_name text,
  p_amount numeric,
  p_method text,
  p_provider text default null,
  p_account_number text default null,
  p_transaction_id text default null,
  p_note text default null
)
returns public.donations
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  s public.booth_sessions;
  m public.memorials;
  v_seq int;
  d public.donations;
begin
  s := public._session_for_token(p_token);
  select * into m from public.memorials where id = s.memorial_id for update;
  if m.status <> 'approved' then raise exception 'This memorial is not accepting donations (status: %).', m.status; end if;
  if coalesce(trim(p_donor_name), '') = '' then raise exception 'Donor or group name is required.'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Amount must be greater than zero.'; end if;
  if p_method not in ('cash', 'momo', 'bank') then raise exception 'Invalid payment method.'; end if;
  if p_method in ('momo', 'bank') then
    if coalesce(trim(p_transaction_id), '') = '' then raise exception 'Transaction ID is required for Mobile Money and bank contributions.'; end if;
    if coalesce(trim(p_account_number), '') = '' then raise exception 'The sending account or wallet number is required for Mobile Money and bank contributions.'; end if;
  end if;

  update public.memorials set receipt_seq = receipt_seq + 1 where id = m.id returning receipt_seq into v_seq;

  insert into public.donations (memorial_id, receipt_no, donor_name, donor_phone, donor_category, affiliation,
    recipient_type, recipient_name, amount, method, provider, account_number, transaction_id, note,
    representative_id, rep_name, session_id, recorded_by)
  values (m.id, v_seq, trim(p_donor_name), nullif(trim(p_donor_phone), ''), coalesce(p_donor_category, 'individual'),
    nullif(trim(p_affiliation), ''), coalesce(p_recipient_type, 'family'), nullif(trim(p_recipient_name), ''),
    round(p_amount, 2), p_method,
    case when p_method = 'cash' then null else nullif(trim(p_provider), '') end,
    case when p_method = 'cash' then null else nullif(trim(p_account_number), '') end,
    case when p_method = 'cash' then null else nullif(trim(p_transaction_id), '') end,
    nullif(trim(p_note), ''), s.representative_id, s.rep_name, s.id, auth.uid())
  returning * into d;

  update public.booth_sessions set last_seen_at = now() where id = s.id;
  perform public._log(m.id, 'donation_recorded',
    jsonb_build_object('receipt_no', v_seq, 'donor', d.donor_name, 'amount', d.amount, 'method', d.method),
    s.rep_name, s.id);
  return d;
end;
$$;

create or replace function public.void_donation(p_donation uuid, p_reason text, p_token text default null)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  d public.donations;
  s public.booth_sessions;
  v_actor text;
begin
  select * into d from public.donations where id = p_donation;
  if not found then raise exception 'Donation not found'; end if;
  if d.status = 'void' then raise exception 'This donation is already void.'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'A reason is required to void a donation.'; end if;
  if p_token is not null then
    s := public._session_for_token(p_token);
    if s.memorial_id <> d.memorial_id then raise exception 'Not authorised'; end if;
    if s.rep_role <> 'supervisor' then raise exception 'Only a supervisor can void donations at the booth.'; end if;
    v_actor := s.rep_name;
  else
    if not (public.owns_memorial(d.memorial_id) or public.is_admin()) then raise exception 'Not authorised'; end if;
    v_actor := public._username();
  end if;
  update public.donations set status = 'void', void_reason = trim(p_reason), voided_at = now(), voided_by_name = v_actor
  where id = p_donation;
  perform public._log(d.memorial_id, 'donation_voided',
    jsonb_build_object('receipt_no', d.receipt_no, 'donor', d.donor_name, 'amount', d.amount, 'reason', p_reason),
    v_actor, s.id);
end;
$$;

create or replace function public.mark_receipt_printed(p_donation uuid, p_actor text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare d public.donations;
begin
  select * into d from public.donations where id = p_donation;
  if not found or not (public.owns_memorial(d.memorial_id) or public.is_admin()) then raise exception 'Not authorised'; end if;
  update public.donations set print_count = print_count + 1 where id = p_donation;
  perform public._log(d.memorial_id, case when d.print_count = 0 then 'receipt_printed' else 'receipt_reprinted' end,
    jsonb_build_object('receipt_no', d.receipt_no, 'donor', d.donor_name), p_actor);
end;
$$;

create or replace function public.log_event(p_memorial uuid, p_action text, p_details jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_memorial is not null and not (public.owns_memorial(p_memorial) or public.is_admin()) then
    raise exception 'Not authorised';
  end if;
  if p_action !~ '^[a-z_]{3,48}$' then raise exception 'Invalid action'; end if;
  perform public._log(p_memorial, p_action, p_details);
end;
$$;

create or replace function public.regenerate_display_token(p_memorial uuid)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare v text;
begin
  if not (public.owns_memorial(p_memorial) or public.is_admin()) then raise exception 'Not authorised'; end if;
  v := encode(gen_random_bytes(12), 'hex');
  update public.memorials set display_token = v where id = p_memorial;
  perform public._log(p_memorial, 'display_link_regenerated', '{}'::jsonb);
  return v;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: public live display (mirror screen) — read-only via secret token
-- ---------------------------------------------------------------------------
create or replace function public.get_live_board(p_token text)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  m public.memorials;
  v json;
begin
  select * into m from public.memorials where display_token = p_token and status in ('approved', 'closed');
  if not found then return null; end if;

  select json_build_object(
    'memorial', json_build_object(
      'id', m.id, 'deceased_name', m.deceased_name, 'title_line', m.title_line, 'age', m.age,
      'burial_start', m.burial_start, 'burial_end', m.burial_end, 'location', m.location,
      'photo_path', m.photo_path, 'currency', m.currency, 'status', m.status),
    'totals', (select json_build_object(
        'total', coalesce(sum(amount), 0), 'count', count(*),
        'cash', coalesce(sum(amount) filter (where method = 'cash'), 0),
        'momo', coalesce(sum(amount) filter (where method = 'momo'), 0),
        'bank', coalesce(sum(amount) filter (where method = 'bank'), 0),
        'today', coalesce(sum(amount) filter (where (created_at at time zone 'Africa/Accra')::date = (now() at time zone 'Africa/Accra')::date), 0))
      from public.donations where memorial_id = m.id and status = 'valid'),
    'disbursed', (select coalesce(sum(amount), 0) from public.disbursements where memorial_id = m.id),
    'by_recipient', (select coalesce(json_agg(x order by x.total desc), '[]'::json) from (
        select coalesce(recipient_name, case recipient_type when 'family' then 'Entire Family' else initcap(recipient_type) end) as label,
               sum(amount) as total, count(*) as count
        from public.donations where memorial_id = m.id and status = 'valid'
        group by 1) x),
    'recent', (select coalesce(json_agg(r), '[]'::json) from (
        select receipt_no,
               case when m.display_show_names then donor_name else 'Supporter' end as donor_name,
               case when m.display_show_names then affiliation else null end as affiliation,
               amount, method, created_at,
               coalesce(recipient_name, case recipient_type when 'family' then 'Entire Family' else initcap(recipient_type) end) as recipient
        from public.donations where memorial_id = m.id and status = 'valid'
        order by created_at desc limit 12) r),
    'active_session', (select json_build_object('rep_name', rep_name, 'started_at', started_at)
        from public.booth_sessions where memorial_id = m.id and ended_at is null
        and last_seen_at > now() - interval '10 minutes' limit 1),
    'server_time', now()
  ) into v;
  return v;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: admin
-- ---------------------------------------------------------------------------
create or replace function public.admin_set_memorial_status(p_memorial uuid, p_status text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  if p_status not in ('pending', 'approved', 'rejected', 'suspended', 'closed') then raise exception 'Invalid status'; end if;
  update public.memorials set status = p_status, review_note = nullif(trim(p_note), ''), reviewed_at = now(), reviewed_by = auth.uid()
  where id = p_memorial;
  if p_status in ('suspended', 'rejected', 'closed') then
    update public.booth_sessions set ended_at = now(), end_reason = 'memorial_' || p_status
    where memorial_id = p_memorial and ended_at is null;
  end if;
end;
$$;

create or replace function public.close_memorial(p_memorial uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.owns_memorial(p_memorial) then raise exception 'Not authorised'; end if;
  update public.memorials set status = 'closed' where id = p_memorial and status = 'approved';
  update public.booth_sessions set ended_at = now(), end_reason = 'memorial_closed'
  where memorial_id = p_memorial and ended_at is null;
end;
$$;

create or replace function public.admin_reset_password(p_user uuid, p_password text)
returns void
language plpgsql
security definer
set search_path = public, extensions, auth
as $$
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  if length(coalesce(p_password, '')) < 8 then raise exception 'Password must be at least 8 characters'; end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now() where id = p_user;
  perform public._log(null, 'admin_password_reset',
    jsonb_build_object('user', (select username from public.profiles where id = p_user)));
end;
$$;

-- Function privileges
revoke execute on all functions in schema public from public, anon;
grant execute on function public.username_available(text) to anon, authenticated;
grant execute on function public.get_live_board(text) to anon, authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.owns_memorial(uuid) to authenticated;
grant execute on function public.create_representative(uuid, text, text, text, text, text) to authenticated;
grant execute on function public.update_representative(uuid, text, text, text, text, boolean, text) to authenticated;
grant execute on function public.start_booth_session(uuid, uuid, text, text) to authenticated;
grant execute on function public.booth_heartbeat(text) to authenticated;
grant execute on function public.end_booth_session(text) to authenticated;
grant execute on function public.force_end_sessions(uuid) to authenticated;
grant execute on function public.record_donation(text, text, text, text, text, text, text, numeric, text, text, text, text, text) to authenticated;
grant execute on function public.void_donation(uuid, text, text) to authenticated;
grant execute on function public.mark_receipt_printed(uuid, text) to authenticated;
grant execute on function public.log_event(uuid, text, jsonb) to authenticated;
grant execute on function public.regenerate_display_token(uuid) to authenticated;
grant execute on function public.admin_set_memorial_status(uuid, text, text) to authenticated;
grant execute on function public.close_memorial(uuid) to authenticated;
grant execute on function public.admin_reset_password(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.donations, public.disbursements, public.booth_sessions, public.memorials;

-- ---------------------------------------------------------------------------
-- Storage: memorial photos (public read, owner-scoped writes)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('memorial-photos', 'memorial-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "memorial photos upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'memorial-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "memorial photos update" on storage.objects for update to authenticated
  using (bucket_id = 'memorial-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "memorial photos delete" on storage.objects for delete to authenticated
  using (bucket_id = 'memorial-photos' and (storage.foldername(name))[1] = auth.uid()::text);
