# SMART KBU — Live Earthquake Monitoring (USGS only)

## What this version does

- Uses the official **USGS Earthquake Catalog API** as the only earthquake data source.
- Displays real earthquake reports from the last 30 days within the configured KBU monitoring radius (default 1,000 km).
- Fetches the public USGS feed directly in the Emergency Alert Center and refreshes it every 60 seconds.
- The Supabase Edge Function independently syncs the same USGS catalog into the database on the configured schedule (the included schedule is every five minutes).
- Merges live browser results with stored records, de-duplicates events, plots them on the map, and shows magnitude, time, depth, distance, and the original USGS event link.
- Does not generate sample earthquakes or claim to provide earthquake prediction or early warning.

## Data source

USGS official earthquake catalog:
https://earthquake.usgs.gov/fdsnws/event/1/

Live query: GeoJSON, last 30 days, newest first, within the configured maximum radius of KBU. USGS is a public service; no API key or TMD credentials are required.

The catalog is updated as reports are received. Some events may be delayed, revised, or removed by USGS. The monitor is a reporting and situational-awareness tool, **not** an earthquake early-warning system.

## 1. Apply the database migration

For an existing v19 deployment, run this file in Supabase Dashboard → SQL Editor:

`supabase/migrations/202612010001_usgs_only.sql`

It removes the retired TMD source row and TMD-origin event records, then restricts source status and event tables to USGS only. TMD event records are deleted intentionally as part of retiring that integration.

For a brand-new database, run the original migration first:

`supabase/migrations/202611280001_earthquake_monitoring.sql`

That original migration has also been updated to allow USGS only. Do not run both migrations on a brand-new database unless the first one created the tables; the second is an upgrade migration for an existing schema.

## v22 radius consistency migration

For an existing deployment, run `supabase/migrations/202612040001_usgs_radius_limit.sql` in Supabase SQL Editor before deploying the updated function. It only caps the configured extended radius at 2,000 km and adds a validation constraint; it does not delete earthquake history.

The browser and Edge Function now use the same 2,000 km maximum. Zone labels show the configured boundaries instead of fixed 100/300/1,000 km text.

## 2. Deploy the USGS-only Edge Function

From the project folder:

```bash
supabase functions deploy earthquake-sync
```

Required Supabase secrets are supplied by Supabase:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`

Set only the private sync secret:

```bash
supabase secrets set EARTHQUAKE_SYNC_SECRET=YOUR_LONG_RANDOM_SECRET
```

No TMD credentials or other source API keys are needed. Never place the service-role key or sync secret in `index.html` or browser JavaScript.

## 3. Schedule database synchronization

Enable `pg_cron` and `pg_net` in Supabase Database → Extensions. Store the same secret in Supabase Vault as `earthquake_sync_secret`, then run:

`supabase/schedule-earthquake-sync.sql`

The included schedule runs every five minutes. The Emergency Center's browser feed independently refreshes every 60 seconds, so visitors can see current USGS catalog results even between database syncs.

## 4. Monitoring and safety

- Default KBU centre: `13.8039483, 100.7394066`.
- Default monitoring zones: 100 km, 300 km, and 1,000 km.
- Distance zones are informational ranges, not danger ratings.
- Automatic notifications remain disabled unless authorized administrators configure a policy.
- Do not use this site to issue evacuation orders or replace official instructions from Thai authorities and KBU.
- During shaking: Drop, Cover, and Hold On.

## 5. Verify

1. Apply the migration.
2. Deploy `earthquake-sync`.
3. Run a manual sync using the secret header, or wait for the scheduled run.
4. Open Emergency Alert Center with an internet connection.
5. Confirm the USGS source shows connected after a successful response.
6. Confirm recent reports appear, selecting one opens its details, and its original-source link opens the USGS event page.
7. Confirm the display refreshes automatically every 60 seconds.
8. Confirm no TMD source/status is shown and no TMD credentials are required.
