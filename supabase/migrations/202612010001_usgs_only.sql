-- SMART KBU: remove the retired TMD integration and keep USGS as the only feed.
-- Existing TMD-only records are removed because the requested source has been retired.
begin;

delete from public.earthquake_events where source_code = 'TMD';
delete from public.earthquake_sources where source_code = 'TMD';

alter table public.earthquake_events
  drop constraint if exists earthquake_events_source_code_check;
alter table public.earthquake_events
  add constraint earthquake_events_source_code_check check (source_code = 'USGS');

alter table public.earthquake_sources
  drop constraint if exists earthquake_sources_source_code_check;
alter table public.earthquake_sources
  add constraint earthquake_sources_source_code_check check (source_code = 'USGS');

commit;
