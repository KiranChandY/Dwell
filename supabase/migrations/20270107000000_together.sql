-- Things two or more friends do together: a shared flame, reading a book together, and verse cards. Never free text.
-- Friends are people who share a private room or community (dw_knows). Everything goes through the functions below;
-- nobody can read or write the tables themselves. (A community's garden is drawn from dw_prayed and needs nothing here.)

-- One flame for two people, a before b. It shows each of them whether the other prayed today, so it is lit only when both agree.
create table if not exists public.dw_flames (
  a uuid not null references auth.users (id) on delete cascade,
  b uuid not null references auth.users (id) on delete cascade,
  asked_by uuid not null,
  state text not null default 'asked' check (state in ('asked', 'lit', 'out')),
  quiet boolean not null default false,                -- the one who was asked put it away, or has nudges off: the asker isn't told
  asked_at timestamptz not null default now(),
  primary key (a, b), check (a < b), check (asked_by in (a, b))
);
create index if not exists dw_flames_b_idx on public.dw_flames (b);
-- the days each of them prayed while it was lit
create table if not exists public.dw_flame_days (
  a uuid not null, b uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,                                   -- the person's own date
  primary key (a, b, user_id, day), foreign key (a, b) references public.dw_flames (a, b) on delete cascade
);
create index if not exists dw_flame_days_user_idx on public.dw_flame_days (user_id);

create table if not exists public.dw_reads (
  id uuid primary key default gen_random_uuid(),
  book text not null, chapters int not null check (chapters between 1 and 150),
  made_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists dw_reads_made_by_idx on public.dw_reads (made_by);
create table if not exists public.dw_read_people (
  read_id uuid not null references public.dw_reads (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined boolean not null default false,
  quiet boolean not null default false,
  at int not null default 0,                           -- chapters finished, in order
  moved_at timestamptz not null default now(),
  primary key (read_id, user_id)
);
create index if not exists dw_read_people_user_idx on public.dw_read_people (user_id);

create table if not exists public.dw_cards (
  id bigint generated always as identity primary key,
  from_user uuid not null references auth.users (id) on delete cascade,
  to_user uuid not null references auth.users (id) on delete cascade,
  ref text not null check (ref ~ '^[1-3]?[A-Za-z]{2,12}\.[0-9]{1,3}\.[0-9]{1,3}$'),
  style int not null default 0 check (style between 0 and 3),
  seen boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists dw_cards_to_idx on public.dw_cards (to_user, id);
create index if not exists dw_cards_from_idx on public.dw_cards (from_user, created_at);

alter table public.dw_flames enable row level security; alter table public.dw_flame_days enable row level security;
alter table public.dw_reads enable row level security; alter table public.dw_read_people enable row level security; alter table public.dw_cards enable row level security;
revoke all on public.dw_flames, public.dw_flame_days, public.dw_reads, public.dw_read_people, public.dw_cards from public, anon, authenticated;

-- my name, if I may start something with friends (for the functions below only)
create or replace function public.dw_starter() returns text
language plpgsql stable security definer set search_path = public as $$
declare who text; begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = 'P0001'; end if;
  select name into who from dw_people where user_id = auth.uid();
  if who is null then raise exception 'Make your character first.' using errcode = 'P0001'; end if;
  if exists (select 1 from dw_suspended where user_id = auth.uid()) then raise exception 'This account can''t do that any more.' using errcode = 'P0001'; end if;
  return who;
end $$;
-- whether someone turned off everything like this from me
create or replace function public.dw_not_from_me(p_who uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from dw_reminders_off o where o.user_id = p_who and o.from_user in (auth.uid(), p_who));
$$;

-- ask: keep a flame with me? · yes / no: my answer to theirs · stop: put it out, for both.
-- Asking someone who already asked me lights it. After "no" the other keeps waiting; I can still light it later by asking.
create or replace function public.dw_flame(p_other uuid, p_do text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); who text; x uuid := least(auth.uid(), p_other); y uuid := greatest(auth.uid(), p_other); f dw_flames; off boolean; begin
  if me is null then raise exception 'Sign in first.' using errcode = 'P0001'; end if;
  if p_other is null or p_other = me or p_do is null or p_do not in ('ask', 'yes', 'no', 'stop') then raise exception 'Choose a friend.' using errcode = 'P0001'; end if;
  if p_do in ('ask', 'yes') then who := dw_starter(); end if;
  perform pg_advisory_xact_lock(hashtextextended('dw_flame:' || me::text, 0));
  select * into f from dw_flames where a = x and b = y for update;
  if p_do = 'stop' then update dw_flames set state = 'out' where a = x and b = y; delete from dw_flame_days where a = x and b = y; return; end if;
  if p_do = 'no' then update dw_flames set quiet = true where a = x and b = y and state = 'asked' and asked_by <> me; return; end if;
  if not dw_knows(p_other) then raise exception 'You can only do this with someone you share a private room or community with.' using errcode = 'P0001'; end if;
  if f.state = 'asked' and f.asked_by <> me then
    delete from dw_flame_days where a = x and b = y;
    update dw_flames set state = 'lit', quiet = false where a = x and b = y;
    if not dw_not_from_me(p_other) then perform dw_push(array[p_other], who, 'Lit a flame with you 🔥', '/#reminder', 'flame-' || me); end if;
    return;
  end if;
  if p_do = 'yes' or f.state in ('asked', 'lit') then return; end if;   -- their question was taken back, or it is there already
  if (select count(*) from dw_flames where me in (a, b) and state <> 'out') >= 30 then raise exception 'That''s as many flames as one person can keep.' using errcode = 'P0001'; end if;
  if (select count(*) from dw_flames where asked_by = me and asked_at > now() - interval '1 day') >= 20 then raise exception 'That''s a lot for one day. Please try again tomorrow.' using errcode = 'P0001'; end if;
  off := dw_not_from_me(p_other) or coalesce(f.asked_by = me and f.quiet, false);
  insert into dw_flames (a, b, asked_by, quiet) values (x, y, me, off)
    on conflict (a, b) do update set state = 'asked', asked_by = me, quiet = off, asked_at = now();
  -- asked, taken back and asked again: heard once a week at most
  if not off and (f.a is null or f.asked_at < now() - interval '7 days') then perform dw_push(array[p_other], who, 'Asked you to keep a flame together 🔥', '/#reminder', 'flame-' || me); end if;
end $$;

-- I prayed on this day of mine: it goes to every flame I keep. Counts only if there is a prayer of mine around that day.
create or replace function public.dw_tend(p_day date) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); begin
  if me is null or p_day is null or p_day not between current_date - 1 and current_date + 1 then return; end if;
  if not exists (select 1 from dw_alone where user_id = me and day = p_day)
    and not exists (select 1 from dw_prayed where user_id = me and created_at >= (p_day::timestamp - interval '14 hours') at time zone 'UTC' and created_at < (p_day::timestamp + interval '36 hours') at time zone 'UTC') then return; end if;
  insert into dw_flame_days (a, b, user_id, day) select a, b, me, p_day from dw_flames where me in (a, b) and state = 'lit' on conflict do nothing;
end $$;

-- how many chapters each book has
create or replace function public.dw_chapters(p_book text) returns int language sql immutable set search_path = '' as $$
  select ('{"Gen":50,"Exod":40,"Lev":27,"Num":36,"Deut":34,"Josh":24,"Judg":21,"Ruth":4,"1Sam":31,"2Sam":24,"1Kgs":22,"2Kgs":25,"1Chr":29,"2Chr":36,"Ezra":10,"Neh":13,"Esth":10,"Job":42,"Ps":150,"Prov":31,"Eccl":12,"Song":8,"Isa":66,"Jer":52,"Lam":5,"Ezek":48,"Dan":12,"Hos":14,"Joel":3,"Amos":9,"Obad":1,"Jonah":4,"Mic":7,"Nah":3,"Hab":3,"Zeph":3,"Hag":2,"Zech":14,"Mal":4,"Matt":28,"Mark":16,"Luke":24,"John":21,"Acts":28,"Rom":16,"1Cor":16,"2Cor":13,"Gal":6,"Eph":6,"Phil":4,"Col":4,"1Thess":5,"2Thess":3,"1Tim":6,"2Tim":4,"Titus":3,"Phlm":1,"Heb":13,"Jas":5,"1Pet":5,"2Pet":3,"1John":5,"2John":1,"3John":1,"Jude":1,"Rev":22}'::jsonb ->> p_book)::int;
$$;

create or replace function public.dw_read_start(p_book text, p_to uuid[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); who text := dw_starter(); n int := dw_chapters(p_book); rid uuid; heard uuid[]; begin
  if n is null then raise exception 'Choose a book.' using errcode = 'P0001'; end if;
  if coalesce(cardinality(p_to), 0) not between 1 and 11 then raise exception 'Choose up to 11 friends.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('dw_read:' || me::text, 0));
  if (select count(*) from dw_read_people p join dw_reads r on r.id = p.read_id where p.user_id = me and p.joined and p.at < r.chapters) >= 10 then
    raise exception 'You''re reading 10 books already. Finish or leave one first.' using errcode = 'P0001'; end if;
  if (select count(*) from dw_reads where made_by = me and created_at > now() - interval '1 day') >= 10 then raise exception 'That''s a lot for one day. Please try again tomorrow.' using errcode = 'P0001'; end if;
  if not exists (select 1 from unnest(p_to) t (id) where t.id <> me and dw_knows(t.id)) then raise exception 'You can only do this with someone you share a private room or community with.' using errcode = 'P0001'; end if;
  insert into dw_reads (book, chapters, made_by) values (p_book, n, me) returning id into rid;
  insert into dw_read_people (read_id, user_id, joined) values (rid, me, true);
  with put as (insert into dw_read_people (read_id, user_id, quiet) select distinct rid, t.id, dw_not_from_me(t.id) from unnest(p_to) t (id) where t.id <> me and dw_knows(t.id) returning user_id, quiet)
    select coalesce(array_agg(user_id) filter (where not quiet), '{}') into heard from put;
  if cardinality(heard) > 0 then perform dw_push(heard, who, 'Asked you to read a book of the Bible together 📖', '/#reminder', 'read-' || me); end if;
  return rid;
end $$;

-- yes: I'm in · no, or leaving later: I'm out of it. The last one out ends it.
create or replace function public.dw_read_answer(p_read uuid, p_yes boolean) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); begin
  perform 1 from dw_reads where id = p_read for update;
  if p_yes then update dw_read_people set joined = true, quiet = false, moved_at = now() where read_id = p_read and user_id = me and not joined;
  else delete from dw_read_people where read_id = p_read and user_id = me;
    if not exists (select 1 from dw_read_people where read_id = p_read and joined) then delete from dw_reads where id = p_read and not exists (select 1 from dw_read_people where read_id = p_read and joined); end if;
  end if;
end $$;

-- I finished this chapter, the next one along
create or replace function public.dw_read_step(p_read uuid, p_chapter int) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); r dw_reads; who text; others uuid[]; begin
  select * into r from dw_reads where id = p_read;
  update dw_read_people set at = p_chapter, moved_at = now() where read_id = p_read and user_id = me and joined and at = p_chapter - 1 and p_chapter <= r.chapters;
  if not found or p_chapter < r.chapters then return; end if;
  select name into who from dw_people where user_id = me;
  select array_agg(user_id) into others from dw_read_people where read_id = p_read and joined and user_id <> me and not dw_not_from_me(user_id);
  if others is not null then perform dw_push(others, who, 'Finished the book you’re reading together 🎉', '/#reminder', 'read-' || me); end if;
end $$;

-- a verse on a card: 30 a day, 5 of them to one person. Someone who turned nudges off doesn't get it, and the sender isn't told.
create or replace function public.dw_card_send(p_to uuid, p_ref text, p_style int default 0) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); who text := dw_starter(); begin
  if p_to is null or p_to = me or not dw_knows(p_to) then raise exception 'You can only send cards to someone you share a private room or community with.' using errcode = 'P0001'; end if;
  if p_ref is null or p_ref !~ '^[1-3]?[A-Za-z]{2,12}\.[0-9]{1,3}\.[0-9]{1,3}$' or split_part(p_ref, '.', 2)::int not between 1 and coalesce(dw_chapters(split_part(p_ref, '.', 1)), 0) or split_part(p_ref, '.', 3)::int not between 1 and 176 then raise exception 'Choose a verse, like John 3:16.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('dw_card:' || me::text, 0));
  if dw_not_from_me(p_to) then return; end if;
  if (select count(*) from dw_cards where from_user = me and created_at > now() - interval '1 day') >= 30 then raise exception 'That''s a lot of cards for one day. Please try again tomorrow.' using errcode = 'P0001'; end if;
  if (select count(*) from dw_cards where from_user = me and to_user = p_to and created_at > now() - interval '1 day') >= 5 then raise exception 'You''ve sent them 5 cards today. Please try again tomorrow.' using errcode = 'P0001'; end if;
  insert into dw_cards (from_user, to_user, ref, style) values (me, p_to, p_ref, coalesce(p_style, 0));
  perform dw_push(array[p_to], who, 'Sent you a verse 💌', '/#reminder', 'card-' || me);
end $$;
create or replace function public.dw_card_done(p_id bigint, p_keep boolean) returns void
language sql security definer set search_path = public as $$
  update dw_cards set seen = true where id = p_id and to_user = auth.uid() and p_keep;
  delete from dw_cards where id = p_id and to_user = auth.uid() and not p_keep;
$$;

-- All of mine in one go. p_today is my own date. A flame shows only while the two are still friends.
create or replace function public.dw_together(p_today date) returns jsonb
language sql stable security definer set search_path = public as $$
  with f as (select x.*, case when x.a = auth.uid() then x.b else x.a end as other from dw_flames x where auth.uid() in (x.a, x.b) and x.state <> 'out'),
  mine as (select r.*, p.joined, p.at, p.quiet, p.moved_at from dw_reads r join dw_read_people p on p.read_id = r.id where p.user_id = auth.uid() and (p.joined or not p.quiet))
  select jsonb_build_object(
    'flames', (select coalesce(jsonb_agg(jsonb_build_object('other', f.other, 'state', case when f.state = 'lit' then 'lit' when f.asked_by = auth.uid() then 'waiting' else 'asked' end, 'asked_at', f.asked_at,
        'days', (select count(*) from dw_flame_days m join dw_flame_days t on (t.a, t.b, t.day) = (m.a, m.b, m.day) and t.user_id = f.other where m.a = f.a and m.b = f.b and m.user_id = auth.uid()),
        'mine', (select coalesce(jsonb_agg(d.day order by d.day), '[]') from dw_flame_days d where d.a = f.a and d.b = f.b and d.user_id = auth.uid() and d.day > p_today - 7),
        'theirs', (select coalesce(jsonb_agg(d.day order by d.day), '[]') from dw_flame_days d where d.a = f.a and d.b = f.b and d.user_id = f.other and d.day > p_today - 7)) order by f.asked_at), '[]')
      from f where dw_knows(f.other) and not (f.state = 'asked' and f.asked_by <> auth.uid() and f.quiet)),
    'reads', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'book', m.book, 'chapters', m.chapters, 'joined', m.joined, 'at', m.at, 'made_by', m.made_by, 'created_at', m.created_at,
        'people', (select coalesce(jsonb_agg(jsonb_build_object('user_id', p.user_id, 'name', w.name, 'avatar', w.avatar, 'look', w.look, 'joined', p.joined, 'at', p.at) order by p.at desc, p.moved_at), '[]')
          from dw_read_people p join dw_people w on w.user_id = p.user_id where p.read_id = m.id and (p.joined or m.made_by = auth.uid()))) order by m.created_at), '[]')
      from mine m where not (m.joined and m.moved_at < now() - interval '7 days' and not exists (select 1 from dw_read_people p where p.read_id = m.id and p.joined and p.at < m.chapters))),
    'cards', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'ref', c.ref, 'style', c.style, 'seen', c.seen, 'created_at', c.created_at, 'from', jsonb_build_object('user_id', c.from_user, 'name', w.name, 'avatar', w.avatar, 'look', w.look)) order by c.id desc), '[]')
      from (select * from dw_cards where to_user = auth.uid() order by id desc limit 100) c join dw_people w on w.user_id = c.from_user));
$$;

revoke all on function public.dw_starter(), public.dw_not_from_me(uuid), public.dw_chapters(text), public.dw_flame(uuid, text), public.dw_tend(date), public.dw_read_start(text, uuid[]), public.dw_read_answer(uuid, boolean),
  public.dw_read_step(uuid, int), public.dw_card_send(uuid, text, int), public.dw_card_done(bigint, boolean), public.dw_together(date) from public, anon, authenticated;
grant execute on function public.dw_flame(uuid, text), public.dw_tend(date), public.dw_read_start(text, uuid[]), public.dw_read_answer(uuid, boolean),
  public.dw_read_step(uuid, int), public.dw_card_send(uuid, text, int), public.dw_card_done(bigint, boolean), public.dw_together(date) to authenticated;
