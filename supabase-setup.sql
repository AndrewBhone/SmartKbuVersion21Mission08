-- SMART KBU shared Safety Map markers
-- Run this in Supabase Dashboard -> SQL Editor.

create table if not exists public.safety_markers (
  id text primary key,
  type text not null check (type in ('safe', 'danger', 'assembly', 'info')),
  title varchar(70) not null,
  details varchar(400) not null,
  x double precision not null,
  z double precision not null,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null
);

create index if not exists safety_markers_created_at_idx
  on public.safety_markers (created_at desc);

alter table public.safety_markers enable row level security;

grant select on public.safety_markers to anon, authenticated;
grant insert, update, delete on public.safety_markers to authenticated;

drop policy if exists "Anyone can view safety markers" on public.safety_markers;
create policy "Anyone can view safety markers"
  on public.safety_markers for select
  to anon, authenticated
  using (true);

drop policy if exists "Only admins can insert safety markers" on public.safety_markers;
create policy "Only admins can insert safety markers"
  on public.safety_markers for insert
  to authenticated
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Only admins can update safety markers" on public.safety_markers;
create policy "Only admins can update safety markers"
  on public.safety_markers for update
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Only admins can delete safety markers" on public.safety_markers;
create policy "Only admins can delete safety markers"
  on public.safety_markers for delete
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Enable Supabase Realtime for this table (safe to run more than once).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'safety_markers'
  ) then
    alter publication supabase_realtime add table public.safety_markers;
  end if;
end $$;

-- After creating your admin account in Authentication -> Users, replace the email
-- below with that exact email and run this separately to grant admin authority:
-- update auth.users
-- set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
-- where email = 'YOUR_ADMIN_EMAIL_HERE';

-- SMART KBU shared Emergency Center alerts (v2)
-- Run this migration in Supabase Dashboard -> SQL Editor.
create table if not exists public.emergency_alerts (
  id text primary key,
  type text not null check (type in ('flood', 'fire', 'earthquake', 'general')),
  title varchar(90) not null,
  location_id varchar(50),
  location_name varchar(100) not null default 'Campus location not specified',
  severity text not null default 'warning' check (severity in ('info', 'warning', 'critical')),
  details varchar(500) not null default '',
  status text not null default 'active' check (status in ('active', 'resolved', 'cancelled')),
  source varchar(80) not null default 'Admin manual',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null
);
create index if not exists emergency_alerts_created_at_idx on public.emergency_alerts (created_at desc);
create index if not exists emergency_alerts_status_idx on public.emergency_alerts (status);
alter table public.emergency_alerts enable row level security;
grant select on public.emergency_alerts to anon, authenticated;
grant insert, update, delete on public.emergency_alerts to authenticated;
drop policy if exists "Anyone can view campus emergency alerts" on public.emergency_alerts;
create policy "Anyone can view campus emergency alerts" on public.emergency_alerts for select to anon, authenticated using (true);
drop policy if exists "Only admins can publish emergency alerts" on public.emergency_alerts;
create policy "Only admins can publish emergency alerts" on public.emergency_alerts for insert to authenticated with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "Only admins can update emergency alerts" on public.emergency_alerts;
create policy "Only admins can update emergency alerts" on public.emergency_alerts for update to authenticated using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin') with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "Only admins can delete emergency alerts" on public.emergency_alerts;
create policy "Only admins can delete emergency alerts" on public.emergency_alerts for delete to authenticated using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='emergency_alerts') then
    alter publication supabase_realtime add table public.emergency_alerts;
  end if;
end $$;
