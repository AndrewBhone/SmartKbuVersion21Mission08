# Earthquake monitoring implementation report

Added an integrated live earthquake monitoring section, Supabase migration, ingestion Edge Function, scheduled sync SQL and setup documentation. Existing campus geometry and models were not changed.

## Validation status
- ZIP project structure inspected.
- TMD official catalogue confirms DailySeismicEvent v1.00 and coverage description. Endpoint reference is `https://data.tmd.go.th/api/DailySeismicEvent/v1/`; a live response could not be retrieved during implementation, so TMD credentials/payload verification remains outstanding.
- USGS official GeoJSON summary schema verified.
- Browser JavaScript syntax and project tests must be run before deployment.
- Supabase migration/function/schedule are deployment artifacts; they are not deployed by editing this ZIP.

See `EARTHQUAKE-MONITORING-SETUP.md` for required deployment steps and test checklist.
