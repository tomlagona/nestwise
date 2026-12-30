-- Nestwise database. Paste all of this into Supabase → SQL Editor → New query → Run.

create table if not exists members (
  id uuid primary key references auth.users on delete cascade,
  name text not null,
  joined_at timestamptz not null default now()
);

create table if not exists areas (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort int not null default 0
);

create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  area_id uuid not null references areas on delete cascade,
  name text not null,
  every int not null default 1 check (every > 0),
  unit text not null default 'week' check (unit in ('day','week','month')),
  months int[],                       -- null = all year, else 1..12
  est_min int,
  snooze_until date,
  assignee uuid references members on delete set null,
  notes text,
  start_on date,
  due_on date,                        -- due date set by hand; cleared when next done
  created_at timestamptz not null default now()
);

create table if not exists completions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks on delete cascade,
  member_id uuid references members on delete set null,
  done_at timestamptz not null default now(),
  minutes int,
  timed boolean not null default false,
  skipped boolean not null default false
);
create index if not exists completions_task_idx on completions (task_id, done_at desc);

create table if not exists vacations (
  id uuid primary key default gen_random_uuid(),
  start_on date not null,
  back_on date not null,              -- last day away; chores resume the day after
  created_by uuid references members on delete set null,
  created_at timestamptz not null default now()
);

-- Newer Supabase projects don't grant table access automatically.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;

-- Only signed-in household accounts can read or write.
-- (Turn OFF "Allow new users to sign up" so the only accounts are the ones you create.)
alter table members enable row level security;
alter table areas enable row level security;
alter table tasks enable row level security;
alter table completions enable row level security;
alter table vacations enable row level security;

create policy "household read members" on members for select to authenticated using (true);
create policy "own member row insert" on members for insert to authenticated with check (id = auth.uid());
create policy "own member row update" on members for update to authenticated using (id = auth.uid());

create policy "household areas" on areas for all to authenticated using (true) with check (true);
create policy "household tasks" on tasks for all to authenticated using (true) with check (true);
create policy "household completions" on completions for all to authenticated using (true) with check (true);
create policy "household vacations" on vacations for all to authenticated using (true) with check (true);

-- Live sync between phones
alter publication supabase_realtime add table members, areas, tasks, completions, vacations;
