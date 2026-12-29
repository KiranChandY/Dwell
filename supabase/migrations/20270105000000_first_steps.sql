-- For someone new: praying alone with the day's psalm counts towards the streak, and an invite says what it is for before signing in.

-- the days I prayed with the psalm; no one else can see them
create table if not exists public.dw_alone (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,                                   -- the person's own date, which can be a day either side of the server's
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.dw_alone enable row level security;
revoke all on public.dw_alone from public, anon, authenticated;
grant select on public.dw_alone to authenticated;
grant insert (day) on public.dw_alone to authenticated;
drop policy if exists "mine" on public.dw_alone;
create policy "mine" on public.dw_alone for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "today" on public.dw_alone;
create policy "today" on public.dw_alone for insert to authenticated with check (user_id = (select auth.uid()) and day between current_date - 1 and current_date + 1);

-- What an invite link is for, to whoever holds the link, signed in or not: only the name, the kind, and who leads it.
create or replace function public.dw_invite_card(p_code text)
returns table (name text, kind text, is_group boolean, host_name text, host_look jsonb, closed boolean)
language sql stable security definer set search_path = public as $$
  select r.name, r.kind, r.is_group, p.name, p.look, r.ended or r.locked
  from dw_rooms r left join dw_people p on p.user_id = r.host where r.code = upper(btrim(p_code));
$$;
revoke all on function public.dw_invite_card(text) from public, anon, authenticated;
grant execute on function public.dw_invite_card(text) to anon, authenticated;
