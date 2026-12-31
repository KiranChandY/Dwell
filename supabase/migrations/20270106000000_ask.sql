-- Counts the questions asked of the Bible helper, because each answer costs money. Only the number is kept, never the question.
create table if not exists public.dw_asks (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  n int not null default 1,
  primary key (user_id, day)
);
create index if not exists dw_asks_day on public.dw_asks (day);
alter table public.dw_asks enable row level security;   -- no policies: only the function below reaches it
revoke all on public.dw_asks from public, anon, authenticated;

-- Takes one question from today's: how many I have left, or -1 when mine are used up, -2 when everyone's are.
create or replace function public.dw_ask_take() returns int
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); mine int;
begin
  if exists (select 1 from dw_suspended where user_id = me) then return -1; end if;
  if me is null or not exists (select 1 from dw_people where user_id = me) then raise exception 'Make your character first.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext('dw_ask'));    -- one at a time, so the limits hold
  if coalesce((select n from dw_asks where user_id = me and day = current_date), 0) >= 15 then return -1; end if;
  if coalesce((select sum(n) from dw_asks where day = current_date), 0) >= 200 then return -2; end if;
  insert into dw_asks (user_id) values (me) on conflict (user_id, day) do update set n = dw_asks.n + 1 returning n into mine;
  return 15 - mine;
end $$;
revoke all on function public.dw_ask_take() from public, anon, authenticated;
grant execute on function public.dw_ask_take() to authenticated;
