-- SMART KBU Earthquake Monitoring — additive migration
-- Safe to run on the existing project. Does not drop or rewrite existing tables.

create table if not exists public.earthquake_events (
  event_key text primary key,
  source_code text not null check (source_code in ('TMD','USGS')),
  source_event_id text not null,
  magnitude double precision,
  place text not null default 'Location not supplied by source',
  latitude double precision not null,
  longitude double precision not null,
  depth_km double precision,
  occurred_at timestamptz not null,
  source_url text,
  distance_km double precision not null,
  monitoring_zone text not null check (monitoring_zone in ('local','regional','extended','outside')),
  raw_payload jsonb not null default '{}'::jsonb,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique(source_code, source_event_id)
);
create index if not exists earthquake_events_occurred_at_idx on public.earthquake_events (occurred_at desc);
create index if not exists earthquake_events_zone_distance_idx on public.earthquake_events (monitoring_zone, distance_km);

create table if not exists public.earthquake_sources (
  source_code text primary key check (source_code in ('TMD','USGS')),
  connection_status text not null default 'unknown' check (connection_status in ('unknown','connected','error','not_configured')),
  last_attempt_at timestamptz,
  last_success_at timestamptz,
  last_error text,
  events_received integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.earthquake_settings (
  id boolean primary key default true check (id),
  kbu_latitude double precision not null default 13.8039483,
  kbu_longitude double precision not null default 100.7394066,
  local_radius_km double precision not null default 100 check (local_radius_km > 0),
  regional_radius_km double precision not null default 300 check (regional_radius_km > local_radius_km),
  extended_radius_km double precision not null default 1000 check (extended_radius_km > regional_radius_km),
  auto_alert_enabled boolean not null default false,
  local_min_magnitude double precision,
  regional_min_magnitude double precision,
  extended_min_magnitude double precision,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
insert into public.earthquake_settings (id) values (true) on conflict (id) do nothing;

create table if not exists public.earthquake_alerts (
  id bigint generated always as identity primary key,
  event_key text not null references public.earthquake_events(event_key) on delete cascade,
  zone text not null check (zone in ('local','regional','extended')),
  magnitude double precision,
  distance_km double precision not null,
  message text not null,
  status text not null default 'new' check (status in ('new','acknowledged','dismissed')),
  created_at timestamptz not null default now(),
  unique(event_key)
);

create table if not exists public.earthquake_notifications (
  id bigint generated always as identity primary key,
  event_key text not null references public.earthquake_events(event_key) on delete cascade,
  notification_type text not null default 'nearby_earthquake',
  title text not null,
  message text not null,
  zone text not null check (zone in ('local','regional','extended')),
  created_at timestamptz not null default now(),
  unique(event_key, notification_type)
);

alter table public.earthquake_events enable row level security;
alter table public.earthquake_sources enable row level security;
alter table public.earthquake_settings enable row level security;
alter table public.earthquake_alerts enable row level security;
alter table public.earthquake_notifications enable row level security;

grant select on public.earthquake_events, public.earthquake_sources, public.earthquake_settings, public.earthquake_alerts, public.earthquake_notifications to anon, authenticated;
grant update on public.earthquake_settings to authenticated;
grant update on public.earthquake_alerts to authenticated;

drop policy if exists "Public can read earthquake events" on public.earthquake_events;
create policy "Public can read earthquake events" on public.earthquake_events for select to anon, authenticated using (true);
drop policy if exists "Public can read earthquake source status" on public.earthquake_sources;
create policy "Public can read earthquake source status" on public.earthquake_sources for select to anon, authenticated using (true);
drop policy if exists "Public can read earthquake settings" on public.earthquake_settings;
create policy "Public can read earthquake settings" on public.earthquake_settings for select to anon, authenticated using (true);
drop policy if exists "Admins can update earthquake settings" on public.earthquake_settings;
create policy "Admins can update earthquake settings" on public.earthquake_settings for update to authenticated using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin') with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "Public can read earthquake alerts" on public.earthquake_alerts;
create policy "Public can read earthquake alerts" on public.earthquake_alerts for select to anon, authenticated using (true);
drop policy if exists "Admins can update earthquake alerts" on public.earthquake_alerts;
create policy "Admins can update earthquake alerts" on public.earthquake_alerts for update to authenticated using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin') with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "Public can read earthquake notifications" on public.earthquake_notifications;
create policy "Public can read earthquake notifications" on public.earthquake_notifications for select to anon, authenticated using (true);

-- Only the Edge Function (service role) writes source events, source health and automatic notifications.
-- No anon/authenticated INSERT policies are intentionally created.

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='earthquake_events') then alter publication supabase_realtime add table public.earthquake_events; end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='earthquake_sources') then alter publication supabase_realtime add table public.earthquake_sources; end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='earthquake_notifications') then alter publication supabase_realtime add table public.earthquake_notifications; end if;
end $$;
