-- 0004: announcer display. A second read-only screen for the donation
-- announcer: donations ranked by amount, including the supporter's note,
-- with per-donation check-off so the announcer can mark each one announced.

-- Tracks donations the announcer has already called out.
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  memorial_id uuid not null references public.memorials (id) on delete cascade,
  donation_id uuid not null references public.donations (id) on delete cascade,
  announced_at timestamptz not null default now(),
  unique (donation_id)
);
create index announcements_memorial_idx on public.announcements (memorial_id);

alter table public.announcements enable row level security;

-- Ranked announcer board: donations for a memorial ordered by amount
-- (largest first), each flagged announced or not.
create or replace function public.get_announcer_board(p_token text)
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
        'today', coalesce(sum(amount) filter (where (created_at at time zone 'Africa/Accra')::date = (now() at time zone 'Africa/Accra')::date), 0),
        'announced', (select count(*) from public.announcements a where a.memorial_id = m.id),
        'pending', (select count(*) from public.donations d where d.memorial_id = m.id and d.status = 'valid'
                    and not exists (select 1 from public.announcements a where a.donation_id = d.id))
      ) from public.donations where memorial_id = m.id and status = 'valid'),
    'ranked', (select coalesce(json_agg(x order by x.amount desc, x.receipt_no desc), '[]'::json) from (
        select d.id, d.receipt_no, d.donor_name, d.donor_category, d.affiliation, d.amount, d.method,
               d.note, d.created_at, d.representative_id, d.rep_name,
               coalesce(d.recipient_name, case d.recipient_type when 'family' then 'Entire Family' else initcap(d.recipient_type) end) as recipient,
               a.announced_at
        from public.donations d
        left join public.announcements a on a.donation_id = d.id
        where d.memorial_id = m.id and d.status = 'valid'
        order by d.amount desc, d.receipt_no desc
        limit 200) x),
    'server_time', now()
  ) into v;
  return v;
end;
$$;

-- Mark / unmark a donation as announced (toggled by the announcer's check).
create or replace function public.announce_donation(p_token text, p_donation uuid, p_announce boolean)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  m public.memorials;
  d public.donations;
begin
  select * into m from public.memorials where display_token = p_token and status in ('approved', 'closed');
  if not found then raise exception 'Display link not available'; end if;
  select * into d from public.donations where id = p_donation and memorial_id = m.id;
  if not found or d.status <> 'valid' then raise exception 'Donation not found'; end if;
  if p_announce then
    insert into public.announcements (memorial_id, donation_id) values (m.id, p_donation)
    on conflict (donation_id) do nothing;
  else
    delete from public.announcements where donation_id = p_donation;
  end if;
  perform public._log(m.id, 'donation_announced',
    jsonb_build_object('receipt_no', d.receipt_no, 'donor', d.donor_name, 'amount', d.amount, 'announced', p_announce));
  return json_build_object('ok', true, 'announced', p_announce);
end;
$$;

revoke execute on function public.get_announcer_board(text) from public, anon;
grant execute on function public.get_announcer_board(text) to anon, authenticated;
revoke execute on function public.announce_donation(text, uuid, boolean) from public, anon;
grant execute on function public.announce_donation(text, uuid, boolean) to anon, authenticated;
