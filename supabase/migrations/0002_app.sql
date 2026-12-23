-- App tables. Every row belongs to one user (user_id). All access goes through
-- the server; RLS is enabled with no policies so the public API sees nothing.

create table user_settings (
  user_id text primary key references "user" ("id") on delete cascade,
  -- null until the browser reports it on first sign-in
  timezone text,
  theme text not null default 'light' check (theme in ('light', 'dark', 'system')),
  -- { method, focusMin, breakMin, longBreakMin, rounds }
  timer jsonb not null default '{"method":"pomodoro","focusMin":25,"breakMin":5,"longBreakMin":15,"rounds":4}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table tasks (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user" ("id") on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  -- null = still in the dump; a date = planned for that day (at most 5 per day)
  day date,
  -- at most 3 per day, only for planned tasks
  is_priority boolean not null default false,
  -- time box (both or neither)
  start_at timestamptz,
  end_at timestamptz,
  done_at timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((start_at is null) = (end_at is null)),
  check (end_at is null or end_at > start_at),
  check (not is_priority or day is not null)
  -- Phase 2 adds weekly_goal_id here.
);
create index tasks_user_day_idx on tasks (user_id, day);

create table day_plans (
  user_id text not null references "user" ("id") on delete cascade,
  day date not null,
  minimum_day boolean not null default false,
  planned_at timestamptz,
  confirmed_at timestamptz,
  primary key (user_id, day)
);

create table habits (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user" ("id") on delete cascade,
  -- stable key for built-in behaviour, e.g. 'study' (timer) and 'plan_day' (confirm plan)
  key text,
  name text not null check (char_length(name) between 1 and 80),
  type text not null check (type in (
    'check', 'quantity', 'duration', 'weekly_count',
    'interval', 'sleep', 'limit', 'daily_ratio'
  )),
  target jsonb not null,
  -- smaller version used on a minimum day (core habits only)
  minimum jsonb,
  is_core boolean not null default false,
  sort_order integer not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index habits_user_key_idx on habits (user_id, key) where key is not null;
create index habits_user_idx on habits (user_id);

create table habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user" ("id") on delete cascade,
  habit_id uuid not null references habits (id) on delete cascade,
  day date not null,
  value numeric not null default 1,
  -- sleep: { bedTime: 'HH:mm', wakeTime: 'HH:mm' }
  data jsonb,
  source text not null default 'manual' check (source in ('manual', 'timer')),
  -- timer logs use '<session>:<round>' so a round is only ever added once
  session_ref text,
  created_at timestamptz not null default now()
);
create index habit_logs_user_day_idx on habit_logs (user_id, day);
create index habit_logs_habit_day_idx on habit_logs (habit_id, day);
create unique index habit_logs_session_ref_idx on habit_logs (habit_id, session_ref) where session_ref is not null;

create table focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user" ("id") on delete cascade,
  task_id uuid references tasks (id) on delete set null,
  method text not null default 'pomodoro',
  -- snapshot of the timer settings when the session started
  config jsonb not null,
  phase text not null default 'focus' check (phase in ('focus', 'break', 'long_break')),
  round integer not null default 1,
  phase_started_at timestamptz not null default now(),
  paused_at timestamptz,
  -- total time spent paused inside the current phase
  paused_ms bigint not null default 0,
  status text not null default 'running' check (status in ('running', 'paused', 'stopped')),
  created_at timestamptz not null default now(),
  ended_at timestamptz
);
create index focus_sessions_user_idx on focus_sessions (user_id, status);

-- XP is only ever added. The unique key makes every award happen once.
create table xp_events (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user" ("id") on delete cascade,
  kind text not null,
  ref text not null,
  amount integer not null check (amount > 0),
  day date not null,
  created_at timestamptz not null default now(),
  unique (user_id, kind, ref)
);
create index xp_events_user_day_idx on xp_events (user_id, day);

alter table user_settings enable row level security;
alter table tasks enable row level security;
alter table day_plans enable row level security;
alter table habits enable row level security;
alter table habit_logs enable row level security;
alter table focus_sessions enable row level security;
alter table xp_events enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on table user_settings, tasks, day_plans, habits, habit_logs, focus_sessions, xp_events from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on table user_settings, tasks, day_plans, habits, habit_logs, focus_sessions, xp_events from authenticated;
  end if;
end $$;
