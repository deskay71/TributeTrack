-- ---------------------------------------------------------------------------
-- 0006: supervisor tools — end another recorder's booth session
-- ---------------------------------------------------------------------------

-- A supervisor can end a specific recorder's active booth session (e. the
-- recorder stepped away). Other recorders' sessions are untouched, and the
-- family head can still force-end everyone from the dashboard.
create or replace function public.supervisor_end_session(p_token text, p_session_id uuid)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  s public.booth_sessions;
  t public.booth_sessions;
begin
  select * into s from public.booth_sessions
  where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex') and ended_at is null;
  if not found or not public.owns_memorial(s.memorial_id) then
    raise exception 'SESSION_ENDED: Your booth session has ended. Please sign in again with your PIN.';
  end if;
  if s.rep_role <> 'supervisor' then
    raise exception 'Only a supervisor can end another booth session.';
  end if;
  select * into t from public.booth_sessions
  where id = p_session_id and memorial_id = s.memorial_id and ended_at is null;
  if not found then
    return json_build_object('ok', false, 'error', 'That session is not active.');
  end if;
  if t.id = s.id then
    return json_build_object('ok', false, 'error', 'This is your own session.');
  end if;
  update public.booth_sessions set ended_at = now(), end_reason = 'supervisor_ended' where id = t.id;
  perform public._log(s.memorial_id, 'booth_session_force_ended',
    jsonb_build_object('session', t.id, 'ended_by', s.rep_name, 'ended_rep', t.rep_name), s.rep_name);
  return json_build_object('ok', true, 'ended', t.id, 'rep_name', t.rep_name);
end;
$$;
