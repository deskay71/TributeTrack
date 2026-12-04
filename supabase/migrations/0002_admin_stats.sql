-- Platform analytics for the administrator dashboard + live board ordering fix.

create or replace function public.admin_platform_stats()
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare v json;
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  select json_build_object(
    'memorials_by_status', (select coalesce(json_object_agg(status, n), '{}'::json) from (select status, count(*) n from memorials group by status) x),
    'users', (select count(*) from profiles where role = 'family'),
    'totals', (select json_build_object(
        'total', coalesce(sum(amount), 0), 'count', count(*),
        'cash', coalesce(sum(amount) filter (where method = 'cash'), 0),
        'momo', coalesce(sum(amount) filter (where method = 'momo'), 0),
        'bank', coalesce(sum(amount) filter (where method = 'bank'), 0),
        'today', coalesce(sum(amount) filter (where (created_at at time zone 'Africa/Accra')::date = (now() at time zone 'Africa/Accra')::date), 0),
        'today_count', count(*) filter (where (created_at at time zone 'Africa/Accra')::date = (now() at time zone 'Africa/Accra')::date))
      from donations where status = 'valid'),
    'voided', (select count(*) from donations where status = 'void'),
    'disbursed', (select coalesce(sum(amount), 0) from disbursements),
    'daily', (select coalesce(json_agg(x order by x.day), '[]'::json) from (
        select (created_at at time zone 'Africa/Accra')::date as day, sum(amount) as total, count(*) as count
        from donations where status = 'valid' and created_at > now() - interval '60 days'
        group by 1) x),
    'per_memorial', (select coalesce(json_agg(x), '[]'::json) from (
        select memorial_id, sum(amount) filter (where status = 'valid') as total,
               count(*) filter (where status = 'valid') as count, max(created_at) as last_at
        from donations group by memorial_id) x),
    'active_sessions', (select coalesce(json_agg(x), '[]'::json) from (
        select s.memorial_id, s.rep_name, s.started_at, s.last_seen_at, s.device_label, m.deceased_name
        from booth_sessions s join memorials m on m.id = s.memorial_id
        where s.ended_at is null and s.last_seen_at > now() - interval '10 minutes') x),
    'signups_30d', (select count(*) from profiles where created_at > now() - interval '30 days' and role = 'family')
  ) into v;
  return v;
end;
$$;

revoke execute on function public.admin_platform_stats() from public, anon;
grant execute on function public.admin_platform_stats() to authenticated;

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
    'recent', (select coalesce(json_agg(r order by r.receipt_no desc), '[]'::json) from (
        select receipt_no,
               case when m.display_show_names then donor_name else 'Supporter' end as donor_name,
               case when m.display_show_names then affiliation else null end as affiliation,
               amount, method, created_at,
               coalesce(recipient_name, case recipient_type when 'family' then 'Entire Family' else initcap(recipient_type) end) as recipient
        from public.donations where memorial_id = m.id and status = 'valid'
        order by receipt_no desc limit 12) r),
    'active_session', (select json_build_object('rep_name', rep_name, 'started_at', started_at)
        from public.booth_sessions where memorial_id = m.id and ended_at is null
        and last_seen_at > now() - interval '10 minutes' limit 1),
    'server_time', now()
  ) into v;
  return v;
end;
$$;
