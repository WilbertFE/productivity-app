-- Task reminders by web push. Only adds columns and a table; existing rows keep
-- all their data.

-- Minutes before the time box to notify (null = off). reminded_at marks it sent.
alter table tasks add column remind_minutes integer default 30 check (remind_minutes in (30, 60));
alter table tasks add column reminded_at timestamptz;
create index tasks_reminder_idx on tasks (start_at) where reminded_at is null and done_at is null;

-- One row per device that asked for notifications.
create table push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user" ("id") on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on push_subscriptions (user_id);

alter table push_subscriptions enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on table push_subscriptions from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on table push_subscriptions from authenticated;
  end if;
end $$;
