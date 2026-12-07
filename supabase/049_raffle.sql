-- PYTH BOMB · step 049: weekly RAFFLE (Solo this week, Odyssey next week)
-- Run in Supabase SQL Editor (after 048). Safe to run more than once.
--
-- HOW IT WORKS:
--  * players sign in with the SAME nick + password as Gift Rush (tables from 048).
--  * the game server (server/raffle.js) follows the run level by level and checks the time between levels.
--    When the player beats the last level, the SERVER calls raffle_enter with the secret (xmas_secret, from 048).
--  * one entry per player per event. Halls draws the winners from the list.
--
-- See who is in:   select * from public.raffle_entries_view where event = 'solo-xmas' order by at;
-- Draw 5 winners:  select nick from public.raffle_entries_view where event = 'solo-xmas' order by random() limit 5;
-- To undo: drop function public.raffle_enter, public.raffle_status, public.raffle_list; drop view public.raffle_entries_view; drop table public.raffle_entries;

create table if not exists public.raffle_entries (
  event text not null,
  player_id bigint not null references public.xmas_players(id) on delete cascade,
  secs int,                         -- how long the run took (first level -> last level), in seconds
  at timestamptz not null default now(),
  primary key (event, player_id)
);
alter table public.raffle_entries enable row level security;
revoke all on table public.raffle_entries from anon, authenticated;

-- handy for Halls in the SQL Editor (not exposed to the site)
create or replace view public.raffle_entries_view as
  select e.event, p.nick, e.secs, e.at from public.raffle_entries e join public.xmas_players p on p.id = e.player_id;
revoke all on public.raffle_entries_view from anon, authenticated;

-- ONLY the game server calls this (it knows the secret), after following the whole run.
create or replace function public.raffle_enter(p_secret text, p_token uuid, p_event text, p_secs int)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare v_id bigint; v_new boolean; v_n int;
begin
  if p_secret is null or p_secret <> (select secret from xmas_secret where id = 1) then
    return jsonb_build_object('error', 'not allowed');
  end if;
  v_id := xmas_player_of(p_token);
  if v_id is null then return jsonb_build_object('error', 'Signed out. Sign in again.'); end if;
  if p_event is null or length(p_event) > 40 then return jsonb_build_object('error', 'bad event'); end if;
  insert into raffle_entries (event, player_id, secs) values (p_event, v_id, p_secs)
    on conflict (event, player_id) do nothing;
  get diagnostics v_n = row_count;
  v_new := v_n > 0;
  select count(*) into v_n from raffle_entries where event = p_event;
  return jsonb_build_object('entered', true, 'new', v_new, 'count', v_n);
end $function$;
revoke all on function public.raffle_enter(text, uuid, text, int) from public;
grant execute on function public.raffle_enter(text, uuid, text, int) to anon, authenticated;

-- how many are in + am I in?  { count, me }
create or replace function public.raffle_status(p_event text, p_token uuid default null)
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare v_id bigint := case when p_token is null then null else xmas_player_of(p_token) end;
begin
  return jsonb_build_object(
    'count', (select count(*) from raffle_entries where event = p_event),
    'me', v_id is not null and exists (select 1 from raffle_entries where event = p_event and player_id = v_id));
end $function$;
grant execute on function public.raffle_status(text, uuid) to anon, authenticated;

-- everyone in the raffle (nicks only), first come first
create or replace function public.raffle_list(p_event text)
 returns jsonb language sql stable security definer set search_path to 'public'
as $$
  select coalesce(jsonb_agg(jsonb_build_object('nick', p.nick, 'at', e.at) order by e.at), '[]'::jsonb)
  from raffle_entries e join xmas_players p on p.id = e.player_id where e.event = p_event
$$;
grant execute on function public.raffle_list(text) to anon, authenticated;

select 'ok: raffle ready' as status;
