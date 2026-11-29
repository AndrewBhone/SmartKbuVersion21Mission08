-- SMART KBU — Mission 05: Floor-Based 3D Safety Markers
-- Backward-compatible migration. Run once in Supabase Dashboard -> SQL Editor.
-- Does NOT drop/recreate tables, rows, policies, authentication, or Realtime settings.

alter table public.safety_markers
  add column if not exists building_id text,
  add column if not exists floor integer,
  add column if not exists y double precision not null default 0.25;

-- Indoor markers always belong to a specific building and floor.
-- Outdoor/legacy markers keep building_id/floor NULL and retain their X/Z coordinates.
create index if not exists safety_markers_building_floor_idx
  on public.safety_markers (building_id, floor)
  where building_id is not null;

comment on column public.safety_markers.building_id is
  'SMART KBU 3D building key from PL/RECS (for example b1, b2, civ, ap1); NULL for outdoor markers.';
comment on column public.safety_markers.floor is
  'One-based floor number: 1 = Ground Floor, 2 = 1st Floor, etc.; NULL for outdoor markers.';
comment on column public.safety_markers.y is
  'World-space Three.js vertical coordinate. Existing outdoor markers default to 0.25.';

-- Existing RLS policies already permit SELECT to anon/authenticated and restrict
-- INSERT/UPDATE/DELETE to auth.jwt()->app_metadata->>role = admin.
-- Existing safety_markers Realtime publication is retained; no change is needed.
