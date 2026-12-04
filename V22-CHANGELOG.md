# SMART KBU v22 — focused earthquake corrections

This update preserves the existing campus website, 3D campus assets, student features, UI, and Supabase tables.

## Fixed
- USGS events are now fully upserted on every sync, so revised magnitude, place, coordinates, depth, event time, source URL, and raw GeoJSON replace stale values.
- Existing event IDs are checked in batches before upsert so inserted/updated counters remain meaningful and automatic notifications are only considered for newly discovered events.
- Browser and Edge Function use the same 2,000 km USGS search ceiling.
- Extended-radius admin setting is capped at 2,000 km, and the v22 additive migration enforces the same ceiling in Supabase.
- Monitoring-zone labels and the no-events message use the configured radii instead of hard-coded 100/300/1,000 km values.
- Updated the floor-marker test to verify the current floor-plane placement implementation rather than an obsolete geometry-raycast implementation.
- Added tests for the USGS search-radius default and cap.

## Supabase action
Run `supabase/migrations/202612040001_usgs_radius_limit.sql` in the Supabase SQL Editor, then redeploy `earthquake-sync`.

No new secrets or API keys are required.
