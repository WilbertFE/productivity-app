-- Goals: monthly goals (at most 3 active, enforced by the app) and weekly goals
-- that are steps toward one monthly goal. Every goal is SMART: a clear outcome,
-- a number with a unit, and a deadline. Progress is a list of small changes, so
-- the current value is start_value plus their sum and the history comes for free.
-- Same rules as every table: RLS on, no policies, all access goes through the server.

create table goals (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user" ("id") on delete cascade,
  level text not null check (level in ('monthly', 'weekly')),
  -- a weekly goal belongs to one monthly goal; a monthly goal has no parent
  parent_id uuid references goals (id) on delete restrict,
  -- Specific: the outcome in words
  title text not null check (char_length(title) between 5 and 120),
  -- Measurable: a number and what it counts. Start above target means "go down".
  metric_unit text not null check (char_length(metric_unit) between 1 and 20),
  target_value numeric(12, 2) not null check (target_value > 0),
  start_value numeric(12, 2) not null default 0,
  -- Time-bound
  deadline date not null,
  -- Relevant: one line on why it matters
  why text check (why is null or char_length(why) <= 200),
  -- Achievable: hours a week you expect to give it
  effort_hours_per_week numeric(4, 1) check (effort_hours_per_week is null or effort_hours_per_week between 0 and 80),
  -- Eisenhower: important is picked by hand; urgent comes from the deadline unless overridden
  important boolean not null default true,
  urgent_override boolean,
  status text not null default 'active' check (status in ('active', 'achieved', 'dropped')),
  achieved_at timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  check ((level = 'monthly') = (parent_id is null)),
  check (target_value <> start_value),
  check (status = 'achieved' or achieved_at is null)
);
create index goals_user_idx on goals (user_id, status);
create index goals_parent_idx on goals (parent_id);

create table goal_progress (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references goals (id) on delete cascade,
  user_id text not null references "user" ("id") on delete cascade,
  day date not null,
  -- a change to the current value; negative to correct a mistake
  amount numeric(12, 2) not null check (amount <> 0),
  note text check (note is null or char_length(note) <= 120),
  created_at timestamptz not null default now()
);
create index goal_progress_goal_idx on goal_progress (goal_id, day);
create index goal_progress_user_day_idx on goal_progress (user_id, day);

-- A daily task can be one small step toward a weekly goal.
alter table tasks add column weekly_goal_id uuid references goals (id) on delete set null;
create index tasks_goal_idx on tasks (weekly_goal_id);

alter table goals enable row level security;
alter table goal_progress enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on table goals, goal_progress from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on table goals, goal_progress from authenticated;
  end if;
end $$;
