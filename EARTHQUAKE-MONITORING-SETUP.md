# SMART KBU — Earthquake Monitoring Setup

## What this update adds
- A live earthquake monitor inside the existing Smart Hub → Emergency tab.
- TMD DailySeismicEvent and USGS real-time GeoJSON ingestion code.
- KBU centre: `13.8039483, 100.7394066`.
- Default distance circles: 100 km, 300 km, 1,000 km.
- Event distance and zone calculation in the backend.
- Duplicate-safe event keys and one notification per event.
- Source connection status, last successful sync, and administrator threshold settings.
- Additive Supabase migration and scheduled Edge Function setup.

No synthetic earthquake records are inserted. If TMD is not configured or either source fails, its status is shown instead of placeholder events.

## Official source verification
- TMD's official API catalogue lists `DailySeismicEvent` v1.00 and describes it as reports for Thailand, nearby regions and worldwide events: https://data.tmd.go.th/api/index1.php
- The catalogue's DailySeismicEvent reference resolves to `https://data.tmd.go.th/api/DailySeismicEvent/v1/`. The TMD endpoint did not return a retrievable response during this implementation review, so a successful live TMD payload test is still required before calling that integration verified.
- The documented query format used by this function is `?uid=...&ukey=...&format=json`. The function validates the response shape and marks TMD as an error if it cannot recognize the response; it does not import guessed data.
- USGS official summary GeoJSON feed: https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson
- USGS GeoJSON fields are read from `FeatureCollection.features[]`, `properties.mag/place/time/url`, and `geometry.coordinates` in `[longitude, latitude, depth_km]` order. USGS feeds are updated about once per minute according to the official feed documentation: https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php

## 1. Run the database migration
In Supabase Dashboard → SQL Editor, run:
`supabase/migrations/202611280001_earthquake_monitoring.sql`

This migration is additive. It does not delete or modify the existing `emergency_alerts`, `safety_markers`, or student tables. RLS permits public read access to earthquake information. Only the service-role Edge Function writes source events and notifications. Settings updates require an authenticated JWT whose server-controlled `app_metadata.role` is `admin`.

## 2. Deploy the Edge Function
Install/use the Supabase CLI and link the existing project. Then deploy:

```bash
supabase functions deploy earthquake-sync
```

Set secrets (never put these in `index.html`):

```bash
supabase secrets set TMD_UID=YOUR_TMD_UID TMD_UKEY=YOUR_TMD_UKEY EARTHQUAKE_SYNC_SECRET=YOUR_LONG_RANDOM_SECRET
```

The project URL and service role key are supplied to the Edge Function by Supabase. Do not expose the service role key in browser code.

TMD credentials are not included in this ZIP. The public TMD catalogue identifies the API, but its live response could not be fetched in this review. Obtain/confirm valid TMD credentials and test the real response. Until then, TMD status should show `not configured` or `error`.

## 3. Schedule automatic synchronization
Enable `pg_cron` and `pg_net` in Supabase Database → Extensions. Add a Vault secret named `earthquake_sync_secret` with the same value as `EARTHQUAKE_SYNC_SECRET`.

Then run `supabase/schedule-earthquake-sync.sql`. It schedules a five-minute sync. You can adjust the cron expression after considering upstream source update cadence and your Supabase plan limits.

You can also manually test the function from a secure environment with an HTTP POST to:
`https://rblamsobpketfkuenesr.supabase.co/functions/v1/earthquake-sync`
with header `x-earthquake-sync-secret: YOUR_LONG_RANDOM_SECRET`.

## 4. Admin settings
Open Smart Hub → Emergency while signed in as a Supabase-authorized administrator. The Earthquake Monitoring section includes distance boundaries and per-zone minimum magnitude thresholds.

Automatic notifications are OFF by default. Set each threshold and enable notifications only after KBU agrees on an alert policy. This prevents an arbitrary magnitude/distance threshold from being mistaken for an official emergency criterion. The distance rings are monitoring ranges only.

## 5. Verification checklist
- [ ] Apply the SQL migration; verify all five earthquake tables exist.
- [ ] Deploy the Edge Function and set secrets.
- [ ] Verify USGS status becomes `connected` and source records have a successful timestamp.
- [ ] Verify TMD status becomes `connected` only after a real authenticated TMD request returns a recognized payload.
- [ ] Confirm `earthquake_events` contain source IDs, original-source URLs, timestamps, coordinates, depth and magnitude when provided.
- [ ] Compare distance calculations against a known Haversine calculation.
- [ ] Invoke sync twice; confirm event keys and notification unique constraints prevent duplicates.
- [ ] Configure a test threshold only after agreeing an operational policy; verify only new qualifying events create notifications.
- [ ] Verify anon users cannot insert/update/delete events or notifications.
- [ ] Verify only JWT app_metadata role `admin` can update settings.
- [ ] Test phone and desktop layouts, map tile availability, source outages and Realtime.

## Important limitations
- The function polls USGS's past-day summary feed. A report may be revised by USGS; this implementation avoids duplicate new-event alerts but does not yet implement full event-revision reconciliation.
- TMD's DailySeismicEvent is a daily report API, not a guaranteed immediate feed. The system is not an earthquake early-warning or prediction service.
- The current Edge Function uses the TMD field aliases observed in public TMD data examples (`DateTimeUTC`, `Depth`, `Latitude`, `Longitude`, `Magnitude`, `OriginThai`, `TitleThai`) and checks alternate common casing. The actual live response schema must be confirmed with the credentials supplied by the project owner. Unrecognized payloads fail visibly rather than fabricating events.
- The existing emergency manual-announcement workflow remains separate. Only authorized university personnel should publish evacuation or all-clear instructions.
- Existing Emergency Center UI checks a local role marker for presentation, but database writes are protected by Supabase JWT RLS. Keep admin authority server-controlled in `app_metadata`; do not rely on localStorage for authorization.
