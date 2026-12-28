-- Reminders: ask people you share a room with to pray, or to read a chapter.
-- There is no free text, so a reminder can't carry a message, a link or a phone number.

create table if not exists public.dw_reminders (
  id bigint generated always as identity primary key,
  from_user uuid not null references auth.users (id) on delete cascade,
  to_user uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('pray', 'read')),
  passage text check (passage ~ '^[1-3]?[A-Za-z]{2,12}\.[0-9]{1,3}$'),      -- a chapter, like "Ps.23"
  done boolean not null default false,
  created_at timestamptz not null default now(),
  check ((kind = 'read') = (passage is not null)), check (from_user <> to_user)
);
create index if not exists dw_reminders_to_idx on public.dw_reminders (to_user, created_at desc);
create index if not exists dw_reminders_from_idx on public.dw_reminders (from_user, created_at desc);

-- whose reminders I turned off; my own id here means everyone's
create table if not exists public.dw_reminders_off (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  from_user uuid not null references auth.users (id) on delete cascade,
  primary key (user_id, from_user)
);
create index if not exists dw_reminders_off_from_idx on public.dw_reminders_off (from_user);

alter table public.dw_reminders enable row level security;
alter table public.dw_reminders_off enable row level security;
revoke all on public.dw_reminders, public.dw_reminders_off from public, anon, authenticated;
grant select on public.dw_reminders to authenticated;
grant update (done) on public.dw_reminders to authenticated;
grant select, insert, delete on public.dw_reminders_off to authenticated;

-- only the person reminded can see a reminder or mark it done; the sender isn't told whether they did
drop policy if exists "mine" on public.dw_reminders;
create policy "mine" on public.dw_reminders for select to authenticated using (to_user = (select auth.uid()));
drop policy if exists "mark mine" on public.dw_reminders;
create policy "mark mine" on public.dw_reminders for update to authenticated using (to_user = (select auth.uid())) with check (to_user = (select auth.uid()));
drop policy if exists "own choices" on public.dw_reminders_off;
create policy "own choices" on public.dw_reminders_off for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Sends to people I share a room with, each at most once every 3 hours from me, and 50 a day in all.
-- Gives back who it went to. Anyone left out had one lately or turned them off; which of the two isn't said.
create or replace function public.dw_remind(p_to uuid[], p_kind text, p_passage text default null) returns uuid[]
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); who text; sent uuid[]; begin
  if me is null then raise exception 'Sign in first.' using errcode = 'P0001'; end if;
  select name into who from dw_people where user_id = me;
  if who is null then raise exception 'Make your character first.' using errcode = 'P0001'; end if;
  if coalesce(cardinality(p_to), 0) not between 1 and 50 then raise exception 'Choose who to remind.' using errcode = 'P0001'; end if;
  if p_kind is null or p_kind not in ('pray', 'read') or (p_kind = 'read' and (p_passage is null or p_passage !~ '^[1-3]?[A-Za-z]{2,12}\.[0-9]{1,3}$')) then
    raise exception 'Choose a chapter, like Psalm 23.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('dw_remind:' || me::text, 0));   -- two taps at once can't both send
  delete from dw_reminders where from_user = me and created_at < now() - interval '30 days';
  if (select count(*) from dw_reminders where from_user = me and created_at > now() - interval '1 day') + cardinality(p_to) > 50 then
    raise exception 'That''s a lot of reminders for one day. Please try again tomorrow.' using errcode = 'P0001'; end if;
  with ok as (
    select distinct t.id from unnest(p_to) as t (id)
    where t.id <> me and dw_shares_room(t.id)
      and not exists (select 1 from dw_reminders_off o where o.user_id = t.id and o.from_user in (me, t.id))
      and not exists (select 1 from dw_reminders r where r.from_user = me and r.to_user = t.id and r.created_at > now() - interval '3 hours')
  ), put as (
    insert into dw_reminders (from_user, to_user, kind, passage)
    select me, id, p_kind, case when p_kind = 'read' then p_passage end from ok returning to_user
  ) select coalesce(array_agg(to_user), '{}') into sent from put;
  if cardinality(sent) > 0 then
    perform dw_push(sent, who, case p_kind when 'pray' then 'Reminded you to pray 🙏' else 'Reminded you to read the Bible 📖' end, '/#reminder', 'reminder-' || me);
  end if;
  return sent;
end $$;
revoke all on function public.dw_remind(uuid[], text, text) from public, anon;
grant execute on function public.dw_remind(uuid[], text, text) to authenticated;
