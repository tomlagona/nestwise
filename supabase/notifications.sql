-- Nestwise notifications. Run in Supabase → SQL Editor after deploying the "notify" function.
-- Replace CRON_SECRET_HERE with the same value you saved as the function's CRON_SECRET secret.

alter table members add column if not exists notify_mode text not null default 'off' check (notify_mode in ('off','all','mine'));
alter table members add column if not exists notify_time text not null default '08:00';
alter table members add column if not exists tz text;
alter table members add column if not exists last_notified_on date;

create table if not exists push_subs (
  endpoint text primary key,
  member_id uuid not null references members on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table push_subs enable row level security;
grant select, insert, update, delete on push_subs to authenticated;
create policy "own push subs" on push_subs for all to authenticated
  using (member_id = auth.uid()) with check (member_id = auth.uid());

create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('nestwise-notify', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://hoahbcpbmhvoasmvouoh.supabase.co/functions/v1/notify',
    headers := '{"Content-Type": "application/json", "x-cron-secret": "CRON_SECRET_HERE"}'::jsonb,
    body := '{}'::jsonb
  );
$$);
