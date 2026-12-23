-- Money module. Separate from productivity: every table is prefixed money_.
-- Amounts are whole rupiah (bigint). Every row belongs to one user. RLS is on
-- with no policies, so the public API sees nothing; all access goes through the server.

create table money_settings (
  user_id text primary key references "user" ("id") on delete cascade,
  currency text not null default 'IDR' check (currency = 'IDR'),
  -- day of the month the allowance arrives (1 = calendar month)
  cycle_start_day smallint not null default 1 check (cycle_start_day between 1 and 28),
  -- expected income per cycle, optional (0 = not set)
  monthly_income bigint not null default 0 check (monthly_income >= 0),
  updated_at timestamptz not null default now()
);

create table money_wallets (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user" ("id") on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  kind text not null default 'cash' check (kind in ('cash', 'bank', 'ewallet', 'other')),
  opening_balance bigint not null default 0,
  archived boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index money_wallets_user_idx on money_wallets (user_id);

create table money_categories (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user" ("id") on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  kind text not null check (kind in ('expense', 'income')),
  -- a key from a fixed list in the app (see src/lib/money/icons.ts)
  icon text not null default 'circle' check (char_length(icon) <= 30),
  archived boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, kind, name)
);

create table money_goals (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user" ("id") on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  target_amount bigint not null check (target_amount > 0),
  deadline date,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index money_goals_user_idx on money_goals (user_id);

create table money_bills (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user" ("id") on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  amount bigint not null check (amount > 0),
  -- day of the month it is due; 29 to 31 fall on the last day of shorter months
  due_day smallint not null check (due_day between 1 and 31),
  category_id uuid references money_categories (id) on delete set null,
  wallet_id uuid references money_wallets (id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index money_bills_user_idx on money_bills (user_id);

-- One ledger for everything that moves money.
create table money_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user" ("id") on delete cascade,
  wallet_id uuid not null references money_wallets (id) on delete restrict,
  -- transfers only: the wallet the money goes into
  to_wallet_id uuid references money_wallets (id) on delete restrict,
  category_id uuid references money_categories (id) on delete set null,
  kind text not null check (kind in ('expense', 'income', 'transfer', 'saving')),
  amount bigint not null check (amount > 0),
  day date not null,
  note text check (note is null or char_length(note) <= 120),
  -- set when the expense paid a recurring bill
  bill_id uuid references money_bills (id) on delete set null,
  -- set when the money was put aside for a goal (kind = 'saving')
  goal_id uuid references money_goals (id) on delete restrict,
  created_at timestamptz not null default now(),
  check (kind <> 'transfer' or (to_wallet_id is not null and to_wallet_id <> wallet_id)),
  check (kind = 'transfer' or to_wallet_id is null),
  check (kind <> 'saving' or goal_id is not null),
  check (kind = 'saving' or goal_id is null),
  check (kind = 'expense' or bill_id is null),
  check (kind in ('expense', 'income') or category_id is null)
);
create index money_transactions_user_day_idx on money_transactions (user_id, day desc);
create index money_transactions_wallet_idx on money_transactions (wallet_id);
create index money_transactions_category_idx on money_transactions (category_id);
create index money_transactions_bill_idx on money_transactions (bill_id) where bill_id is not null;
create index money_transactions_goal_idx on money_transactions (goal_id) where goal_id is not null;

create table money_budgets (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user" ("id") on delete cascade,
  category_id uuid not null references money_categories (id) on delete cascade,
  monthly_limit bigint not null check (monthly_limit > 0),
  unique (user_id, category_id)
);

-- Debts are a simple list of IOUs. They do not change wallet balances.
create table money_debts (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user" ("id") on delete cascade,
  person text not null check (char_length(person) between 1 and 60),
  direction text not null check (direction in ('owed_to_me', 'i_owe')),
  amount bigint not null check (amount > 0),
  note text check (note is null or char_length(note) <= 120),
  due_date date,
  settled_at timestamptz,
  created_at timestamptz not null default now()
);
create index money_debts_user_idx on money_debts (user_id);

create table money_debt_payments (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user" ("id") on delete cascade,
  debt_id uuid not null references money_debts (id) on delete cascade,
  amount bigint not null check (amount > 0),
  day date not null,
  created_at timestamptz not null default now()
);
create index money_debt_payments_debt_idx on money_debt_payments (debt_id);

alter table money_settings enable row level security;
alter table money_wallets enable row level security;
alter table money_categories enable row level security;
alter table money_goals enable row level security;
alter table money_bills enable row level security;
alter table money_transactions enable row level security;
alter table money_budgets enable row level security;
alter table money_debts enable row level security;
alter table money_debt_payments enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on table money_settings, money_wallets, money_categories, money_goals, money_bills,
      money_transactions, money_budgets, money_debts, money_debt_payments from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on table money_settings, money_wallets, money_categories, money_goals, money_bills,
      money_transactions, money_budgets, money_debts, money_debt_payments from authenticated;
  end if;
end $$;
