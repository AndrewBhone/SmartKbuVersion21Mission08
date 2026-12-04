-- SMART KBU v22: keep the configured extended zone within the USGS query ceiling.
-- Additive settings-only migration; does not drop tables or delete earthquake history.
begin;

update public.earthquake_settings
set extended_radius_km = least(extended_radius_km, 2000),
    updated_at = now()
where extended_radius_km > 2000;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'earthquake_settings_extended_radius_max_check'
      and conrelid = 'public.earthquake_settings'::regclass
  ) then
    alter table public.earthquake_settings
      add constraint earthquake_settings_extended_radius_max_check
      check (extended_radius_km <= 2000);
  end if;
end $$;

commit;
