-- Weekly review: one row per week (Monday date). It keeps the written summary
-- (from the AI helper or the built-in basic one), how many times the AI was asked,
-- and one line of your own. The numbers themselves are never stored: they are
-- worked out from your tasks, habits and goals each time the page opens.
-- Same rules as every table: RLS on, no policies, all access goes through the server.

create table weekly_reviews (
  user_id text not null references "user" ("id") on delete cascade,
  week_start date not null,
  summary jsonb,
  summary_source text check (summary_source in ('gemini', 'basic')),
  summary_at timestamptz,
  -- times the AI helper was asked about this week (the app stops at 5 to protect a free quota)
  ai_runs integer not null default 0 check (ai_runs >= 0),
  note text check (note is null or char_length(note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, week_start),
  check ((summary is null) = (summary_source is null)),
  -- the Monday rule is kept by the app; this just stops obvious nonsense
  check (extract(isodow from week_start) = 1)
);

alter table weekly_reviews enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on table weekly_reviews from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on table weekly_reviews from authenticated;
  end if;
end $$;
