-- PYTH BOMB · step 048: Gift Rush weekly event (nick + password, weekly leaderboard)
-- Run in Supabase SQL Editor. Safe to run more than once.
--
-- WHAT IT DOES
--  * Players pick a nick + password (no e-mail). The password is stored only as a bcrypt hash (pgcrypto),
--    never in plain text. 8 wrong passwords in a row lock that nick for 10 minutes.
--  * Each week (Monday 00:00 UTC to Sunday 23:59 UTC) everybody flies the same city. The leaderboard keeps
--    each player's BEST score of the week.
--  * Scores are NOT sent by the phone. The game server (Railway) replays the run from the recorded
--    controls, and only then records the score with a secret only the server knows (XMAS_SECRET).
--
-- AFTER RUNNING: the last query shows one line, "secret". Copy it into Railway → the game server →
-- Variables → new variable XMAS_SECRET = <that value>, then let Railway redeploy. Don't share it.
-- (If it ever leaks: update public.xmas_secret set secret = encode(extensions.gen_random_bytes(24),'hex');
--  then copy the new value into Railway again.)
--
-- To undo everything:
--   drop function if exists public.xmas_login, public.xmas_me, public.xmas_logout, public.xmas_record, public.xmas_board;
--   drop table if exists public.xmas_runs, public.xmas_scores, public.xmas_sessions, public.xmas_players, public.xmas_secret;

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.xmas_players (
  id bigint generated always as identity primary key,
  nick text not null,
  nick_key text not null unique,          -- lower(nick): "Halls" and "halls" are the same player
  pass_hash text not null,
  fails int not null default 0,
  fail_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.xmas_sessions (
  token uuid primary key default gen_random_uuid(),
  player_id bigint not null references public.xmas_players(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '60 days'
);
create index if not exists xmas_sessions_player on public.xmas_sessions(player_id);

create table if not exists public.xmas_scores (
  week date not null,
  player_id bigint not null references public.xmas_players(id) on delete cascade,
  best int not null,
  gifts int not null default 0,
  dist int not null default 0,
  night int not null default 1,
  plays int not null default 1,
  updated_at timestamptz not null default now(), -- when the best was set (ties: who got there first wins)
  primary key (week, player_id)
);
create index if not exists xmas_scores_rank on public.xmas_scores(week, best desc, updated_at);

create table if not exists public.xmas_runs (    -- every checked run (to look into odd scores later)
  id bigint generated always as identity primary key,
  week date not null,
  player_id bigint not null references public.xmas_players(id) on delete cascade,
  score int not null, gifts int not null, dist int not null, night int not null,
  created_at timestamptz not null default now()
);
create index if not exists xmas_runs_player on public.xmas_runs(player_id, created_at desc);

create table if not exists public.xmas_secret (
  id int primary key default 1 check (id = 1),
  secret text not null default encode(extensions.gen_random_bytes(24), 'hex')
);
insert into public.xmas_secret (id) values (1) on conflict (id) do nothing;

-- nobody reads or writes these tables from the browser; only through the functions below
alter table public.xmas_players enable row level security;
alter table public.xmas_sessions enable row level security;
alter table public.xmas_scores enable row level security;
alter table public.xmas_runs enable row level security;
alter table public.xmas_secret enable row level security;
revoke all on table public.xmas_players, public.xmas_sessions, public.xmas_scores, public.xmas_runs, public.xmas_secret from anon, authenticated;

-- current event week (Monday, UTC)
create or replace function public.xmas_week_now()
 returns date language sql stable set search_path to 'public'
as $$ select date_trunc('week', now() at time zone 'utc')::date $$;

-- top 5 + how many players + my position (used by xmas_board and xmas_record)
create or replace function public.xmas_board_of(p_week date, p_player bigint)
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare
  v_top jsonb; v_n int; v_me xmas_scores; v_rank int;
begin
  select coalesce(jsonb_agg(jsonb_build_object('nick', t.nick, 'best', t.best, 'gifts', t.gifts, 'night', t.night) order by t.best desc, t.updated_at), '[]'::jsonb)
    into v_top
    from (select p.nick, s.best, s.gifts, s.night, s.updated_at from xmas_scores s join xmas_players p on p.id = s.player_id
          where s.week = p_week order by s.best desc, s.updated_at limit 5) t;
  select count(*) into v_n from xmas_scores where week = p_week;
  if p_player is not null then
    select * into v_me from xmas_scores where week = p_week and player_id = p_player;
    if v_me.player_id is not null then
      select 1 + count(*) into v_rank from xmas_scores
        where week = p_week and (best > v_me.best or (best = v_me.best and updated_at < v_me.updated_at));
    end if;
  end if;
  return jsonb_build_object('week', p_week, 'top', v_top, 'players', v_n,
    'me', case when v_rank is null then null else jsonb_build_object('rank', v_rank, 'best', v_me.best, 'plays', v_me.plays) end);
end $function$;
revoke all on function public.xmas_board_of(date, bigint) from public, anon, authenticated;

create or replace function public.xmas_player_of(p_token uuid)
 returns bigint language sql stable security definer set search_path to 'public'
as $$ select player_id from xmas_sessions where token = p_token and expires_at > now() $$;
revoke all on function public.xmas_player_of(uuid) from public, anon, authenticated;

-- sign in (or create the nick if it is new). Returns { token, nick, created } or { error }.
create or replace function public.xmas_login(p_nick text, p_pass text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_nick text := btrim(coalesce(p_nick, ''));
  v_p xmas_players;
  v_token uuid;
  v_created boolean := false;
begin
  if v_nick !~ '^[A-Za-z0-9_.-]{3,16}$' then
    return jsonb_build_object('error', 'Nick: 3 to 16 letters, numbers, _ . or -');
  end if;
  if length(coalesce(p_pass, '')) < 6 or length(p_pass) > 64 then
    return jsonb_build_object('error', 'Password: 6 to 64 characters');
  end if;
  select * into v_p from xmas_players where nick_key = lower(v_nick) for update;
  if v_p.id is null then
    insert into xmas_players (nick, nick_key, pass_hash)
      values (v_nick, lower(v_nick), extensions.crypt(p_pass, extensions.gen_salt('bf', 8)))
      on conflict (nick_key) do nothing
      returning * into v_p;
    if v_p.id is null then return jsonb_build_object('error', 'That nick was just taken, try again'); end if;
    v_created := true;
  else
    if v_p.fails >= 8 and v_p.fail_at > now() - interval '10 minutes' then
      return jsonb_build_object('error', 'Too many wrong passwords. Wait 10 minutes.');
    end if;
    if v_p.pass_hash <> extensions.crypt(p_pass, v_p.pass_hash) then
      update xmas_players set fails = case when fail_at < now() - interval '10 minutes' then 1 else fails + 1 end, fail_at = now()
        where id = v_p.id;
      return jsonb_build_object('error', 'Wrong password for this nick (or the nick is taken)');
    end if;
    update xmas_players set fails = 0, fail_at = null where id = v_p.id;
  end if;
  delete from xmas_sessions where player_id = v_p.id and expires_at < now();
  insert into xmas_sessions (player_id) values (v_p.id) returning token into v_token;
  return jsonb_build_object('token', v_token, 'nick', v_p.nick, 'created', v_created);
end $function$;

create or replace function public.xmas_me(p_token uuid)
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare v_id bigint := xmas_player_of(p_token); v_nick text;
begin
  if v_id is null then return jsonb_build_object('error', 'signed out'); end if;
  select nick into v_nick from xmas_players where id = v_id;
  return jsonb_build_object('nick', v_nick);
end $function$;

create or replace function public.xmas_logout(p_token uuid)
 returns void language sql security definer set search_path to 'public'
as $$ delete from xmas_sessions where token = p_token $$;

-- leaderboard for the menu: top 5, number of players, and my position if signed in
create or replace function public.xmas_board(p_week date default null, p_token uuid default null)
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
begin
  return xmas_board_of(coalesce(p_week, xmas_week_now()), case when p_token is null then null else xmas_player_of(p_token) end)
    || jsonb_build_object('now', now());
end $function$;

-- ONLY the game server calls this, after replaying the run. Keeps the best score of the week.
create or replace function public.xmas_record(p_secret text, p_token uuid, p_week date,
  p_score int, p_gifts int, p_dist int, p_night int)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_id bigint;
  v_now date := xmas_week_now();
  v_old int;
  v_best boolean := false;
begin
  if p_secret is null or p_secret <> (select secret from xmas_secret where id = 1) then
    return jsonb_build_object('error', 'not allowed');
  end if;
  v_id := xmas_player_of(p_token);
  if v_id is null then return jsonb_build_object('error', 'Signed out. Sign in again.'); end if;
  -- the run must be from this week (or from last week if it ended in the first 15 minutes of the new one)
  if not (p_week = v_now or (p_week = v_now - 7 and now() < (v_now::timestamp at time zone 'utc') + interval '15 minutes')) then
    return jsonb_build_object('error', 'This week''s event is over');
  end if;
  if p_score < 0 or p_score > 10000000 then return jsonb_build_object('error', 'bad score'); end if;

  insert into xmas_runs (week, player_id, score, gifts, dist, night) values (p_week, v_id, p_score, p_gifts, p_dist, p_night);
  select best into v_old from xmas_scores where week = p_week and player_id = v_id for update;
  if v_old is null then
    insert into xmas_scores (week, player_id, best, gifts, dist, night) values (p_week, v_id, p_score, p_gifts, p_dist, p_night);
    v_best := true;
  elsif p_score > v_old then
    update xmas_scores set best = p_score, gifts = p_gifts, dist = p_dist, night = p_night, plays = plays + 1, updated_at = now()
      where week = p_week and player_id = v_id;
    v_best := true;
  else
    update xmas_scores set plays = plays + 1 where week = p_week and player_id = v_id;
  end if;
  return xmas_board_of(p_week, v_id) || jsonb_build_object('score', p_score, 'new_best', v_best, 'old_best', v_old);
end $function$;

grant execute on function public.xmas_login(text, text), public.xmas_me(uuid), public.xmas_logout(uuid),
  public.xmas_board(date, uuid), public.xmas_record(text, uuid, date, int, int, int, int), public.xmas_week_now()
  to anon, authenticated;

-- copy this value into Railway as XMAS_SECRET
select secret from public.xmas_secret where id = 1;
