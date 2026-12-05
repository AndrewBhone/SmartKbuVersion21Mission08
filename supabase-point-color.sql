-- SMART KBU — Point color (v32)
-- Additive and safe to run more than once. Run in Supabase Dashboard -> SQL Editor.
-- Existing points keep their normal marker-type color (color stays empty).

alter table public.safety_markers
  add column if not exists color text;

alter table public.safety_markers drop constraint if exists safety_markers_color_check;
alter table public.safety_markers
  add constraint safety_markers_color_check
  check (color is null or color ~ '^#[0-9a-fA-F]{6}$');
