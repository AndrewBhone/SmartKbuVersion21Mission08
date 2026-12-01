# SMART KBU — Earthquake Monitoring Implementation

## Current implementation

The Emergency Alert Center uses the official USGS Earthquake Catalog API as its only earthquake source.

- Public USGS GeoJSON query, no API key required.
- Last 30 days of reports within the configured KBU radius (default 1,000 km).
- Browser refresh interval: 60 seconds.
- Supabase Edge Function sync interval: five minutes when the supplied cron schedule is installed.
- Event map, event selection/details, source link, magnitude, depth, time, and distance from KBU.
- Stored events and direct live results are merged by the USGS event identifier.
- No generated or sample earthquake records.

## Operational limits

This is a live earthquake-reporting display, not an early-warning or prediction system. USGS reports may be delayed, revised, or removed. Monitoring circles are distance ranges only and are not official hazard classifications. Automatic campus alerts remain disabled until an authorized KBU administrator establishes and approves thresholds.

## Deployment

See `EARTHQUAKE-MONITORING-SETUP.md` for the database upgrade, Edge Function deployment, schedule, and verification steps.
