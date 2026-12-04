-- ---------------------------------------------------------------------------
-- 0005: multiple simultaneous recorders + PIN verify for idle re-lock
-- ---------------------------------------------------------------------------

-- Allow several active booth sessions per memorial (one per recorder device).
drop index if exists booth_one_active_session;
create index booth_sessions_memorial_active_idx on public.booth_sessions (memorial_id) where ended_at is null;

-- start_booth_session: no longer blocks a second recorder. The same
-- representative on the same device still resumes their own session
-- seamlessly; anyone else starts a new session in parallel.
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

  -- same operator on the same device: take over that session seamlessly
  select * into act from public.booth_sessions
  where memorial_id = p_memorial and ended_at is null
    and representative_id = p_rep and device_label is not distinct from p_device
  limit 1;
  if found then
    update public.booth_sessions set ended_at = now(), end_reason = 'resumed' where id = act.id;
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

-- verify_booth_pin: used when the booth portal is idle for over 5 minutes.
-- The session is NOT ended on timeout; entering the correct PIN resumes
-- the same session for the same recorder.
create or replace function public.verify_booth_pin(p_token text, p_pin text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  s public.booth_sessions;
  r public.representatives;
begin
  select * into s from public.booth_sessions
  where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex') and ended_at is null;
  if not found or not public.owns_memorial(s.memorial_id) then
    raise exception 'SESSION_ENDED: Your booth session has ended. Please sign in again with your PIN.';
  end if;
  select * into r from public.representatives where id = s.representative_id;
  if r.pin_hash is null or r.pin_hash <> crypt(p_pin, r.pin_hash) then
    perform public._log(s.memorial_id, 'booth_pin_failed', jsonb_build_object('representative', s.rep_name, 'phase', 'idle_unlock'), s.rep_name);
    return json_build_object('ok', false, 'error', 'Incorrect PIN.');
  end if;
  update public.booth_sessions set last_seen_at = now() where id = s.id;
  perform public._log(s.memorial_id, 'booth_pin_verified', jsonb_build_object('phase', 'idle_unlock'), s.rep_name);
  return json_build_object('ok', true, 'rep_id', s.representative_id, 'rep_name', s.rep_name, 'rep_role', s.rep_role);
end;
$$;
