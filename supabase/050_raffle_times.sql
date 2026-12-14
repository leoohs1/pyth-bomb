-- PYTH BOMB · step 050: LEADERBOARD of the weekly raffle (fastest clear of the 3 levels, per game)
-- Run in Supabase SQL Editor (after 049). Safe to run more than once.
--
-- HOW IT WORKS:
--  * the game server (server/raffle.js) already times every run it follows, from "start level 1" to "beat the last level".
--  * when a run is finished, the SERVER calls raffle_time with the secret: it keeps each player's BEST time per game
--    (event = 'hell-xmas' for Inferno Run, 'odyssey-xmas' for Pyth Odyssey), and counts how many runs they finished.
--  * the site reads the top of the list with raffle_board (nicks + times only). No prize, just for fun.
--
-- See it:   select p.nick, t.best_ms / 1000.0 as secs, t.runs from public.raffle_times t join public.xmas_players p on p.id = t.player_id where t.event = 'hell-xmas' order by t.best_ms;
-- To undo: drop function public.raffle_time, public.raffle_board; drop table public.raffle_times;

create table if not exists public.raffle_times (
  event text not null,
  player_id bigint not null references public.xmas_players(id) on delete cascade,
  best_ms int not null,              -- fastest finished run (first level -> last level), in milliseconds
  runs int not null default 1,       -- how many runs this player finished
  at timestamptz not null default now(), -- when the best time was made
  primary key (event, player_id)
);
alter table public.raffle_times enable row level security;
revoke all on table public.raffle_times from anon, authenticated;

-- ONLY the game server calls this (it knows the secret), after following the whole run.
create or replace function public.raffle_time(p_secret text, p_token uuid, p_event text, p_ms int)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare v_id bigint; v_old int; v_best int; v_rank int;
begin
  if p_secret is null or p_secret <> (select secret from xmas_secret where id = 1) then
    return jsonb_build_object('error', 'not allowed');
  end if;
  v_id := xmas_player_of(p_token);
  if v_id is null then return jsonb_build_object('error', 'Signed out. Sign in again.'); end if;
  if p_event is null or length(p_event) > 40 or p_ms is null or p_ms <= 0 then return jsonb_build_object('error', 'bad run'); end if;
  select best_ms into v_old from raffle_times where event = p_event and player_id = v_id;
  insert into raffle_times (event, player_id, best_ms) values (p_event, v_id, p_ms)
    on conflict (event, player_id) do update set
      runs = raffle_times.runs + 1,
      at = case when excluded.best_ms < raffle_times.best_ms then now() else raffle_times.at end,
      best_ms = least(raffle_times.best_ms, excluded.best_ms);
  select best_ms into v_best from raffle_times where event = p_event and player_id = v_id;
  select count(*) + 1 into v_rank from raffle_times where event = p_event and best_ms < v_best;
  return jsonb_build_object('ms', p_ms, 'best', v_best, 'rank', v_rank, 'record', v_old is null or p_ms < v_old);
end $function$;
revoke all on function public.raffle_time(text, uuid, text, int) from public;
grant execute on function public.raffle_time(text, uuid, text, int) to anon, authenticated;

-- the list for the site: top 100 (nick, best time, runs) + my own row if I'm signed in
create or replace function public.raffle_board(p_event text, p_token uuid default null)
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare v_id bigint := case when p_token is null then null else xmas_player_of(p_token) end; v_me jsonb;
begin
  if v_id is not null then
    select jsonb_build_object('rank', (select count(*) + 1 from raffle_times x where x.event = p_event and x.best_ms < t.best_ms), 'ms', t.best_ms, 'runs', t.runs)
      into v_me from raffle_times t where t.event = p_event and t.player_id = v_id;
  end if;
  return jsonb_build_object(
    'count', (select count(*) from raffle_times where event = p_event),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('nick', r.nick, 'ms', r.ms, 'runs', r.runs) order by r.ms, r.at) from (
      select p.nick, t.best_ms as ms, t.runs, t.at from raffle_times t join xmas_players p on p.id = t.player_id
      where t.event = p_event order by t.best_ms, t.at limit 100) r), '[]'::jsonb),
    'me', v_me);
end $function$;
grant execute on function public.raffle_board(text, uuid) to anon, authenticated;

select 'ok: raffle leaderboard ready' as status;
