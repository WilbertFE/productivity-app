-- Daily check-in: one row per day you showed up. Mood and energy are optional.
-- Same rules as every table: RLS on, no policies, all access goes through the server.

create table check_ins (
  user_id text not null references "user" ("id") on delete cascade,
  day date not null,
  mood smallint check (mood between 1 and 5),
  energy smallint check (energy between 1 and 5),
  note text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table check_ins enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on table check_ins from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on table check_ins from authenticated;
  end if;
end $$;
