-- Run once in the Neon SQL editor, after enabling Neon Auth and the Data API.
-- Each adult account sees only its own players.
create table players (
  id         uuid primary key,
  owner      text not null default auth.user_id(),
  name       text not null check (length(name) between 1 and 12),
  year       int  not null check (year between 1 and 6),
  completed  int[] not null default '{}' check (cardinality(completed) <= 25),
  unlocked   int[] not null default '{0}' check (cardinality(unlocked) <= 25),
  best       jsonb not null default '{}' check (pg_column_size(best) < 2000),
  stars      jsonb not null default '{}' check (pg_column_size(stars) < 2000),
  updated_at timestamptz not null default now()
);
create index on players (owner);
alter table players enable row level security;
create policy own_players on players for all to authenticated
  using (auth.user_id() = owner) with check (auth.user_id() = owner);
revoke all on players from anonymous;
grant select, insert, update, delete on players to authenticated;
