-- Vacation mode: while a vacation runs, every chore's clock is paused.
create table if not exists vacations (
  id uuid primary key default gen_random_uuid(),
  start_on date not null,
  back_on date not null,              -- last day away; chores resume the day after
  created_by uuid references members on delete set null,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on vacations to authenticated;
grant all on vacations to service_role;
alter table vacations enable row level security;
create policy "household vacations" on vacations for all to authenticated using (true) with check (true);
alter publication supabase_realtime add table vacations;
