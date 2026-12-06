-- SPEC 07: puntajes y leaderboard (lectura e inserción públicas, sin update/delete)

create table public.scores (
  id          bigint generated always as identity primary key,
  game_id     text not null references public.games(id) on delete cascade,
  name        text not null check (name ~ '^[A-Z0-9 _-]{1,12}$' and name = btrim(name)),
  score       int  not null check (score between 0 and 9999999),
  created_at  timestamptz not null default now()
);

create index scores_game_rank_idx on public.scores (game_id, score desc, created_at asc);

alter table public.scores enable row level security;

create policy "scores_select_public" on public.scores
  for select to anon, authenticated using (true);

create policy "scores_insert_public" on public.scores
  for insert to anon, authenticated with check (true);

-- Mejor marca por (juego, nombre); empate → la más antigua. rank por juego.
create view public.leaderboard_best
with (security_invoker = true) as
select
  b.game_id,
  b.name,
  b.score,
  b.created_at,
  row_number() over (partition by b.game_id order by b.score desc, b.created_at asc) as rank
from (
  select distinct on (s.game_id, s.name) s.game_id, s.name, s.score, s.created_at
  from public.scores s
  order by s.game_id, s.name, s.score desc, s.created_at asc
) b;

-- best = max score, plays = partidas guardadas
create view public.game_stats
with (security_invoker = true) as
select s.game_id, max(s.score) as best, count(*) as plays
from public.scores s
group by s.game_id;

create function public.player_best(p_game_id text, p_name text)
returns table (score int, rank bigint, created_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select l.score, l.rank, l.created_at
  from public.leaderboard_best l
  where l.game_id = p_game_id and l.name = p_name;
$$;
