# SMART KBU — Mission 05 Implementation Report

## Implemented
- Added an administrator building selector using the existing `PL` / `RECS` building registry.
- Added a floor selector derived from each existing building's configured `RECS[id].fl` value.
- Preserved the project's existing floor numbering: database floor `1` is Ground Floor, `2` is 1st Floor, etc.
- Added building-only Three.js raycasting for indoor placement. Placement requires a real hit on the selected building geometry, checks the hit against the selected floor's vertical interval, ignores the temporary floor-highlight overlay, and converts the accepted point through the building group's local/world transforms.
- Indoor marker rows now store world `x`, `y`, `z`, `building_id`, and `floor`. Outdoor markers keep the old ground-plane placement and have NULL `building_id` / `floor`.
- Students see only the selected building/floor's indoor markers. The campus overview shows outdoor markers. Single-floor buildings automatically show their one floor when selected.
- Preserved the four existing marker categories and colours. Added admin edit and delete actions; editing descriptive fields does not change saved coordinates.
- Preserved the existing Supabase client, authentication, admin metadata check, RLS policies, and Realtime channel.

## Modified files
1. `index.html` — floor-aware admin controls, raycast placement, 3D marker coordinates, floor filtering, and edit flow; existing 3D model and campus construction code retained.
2. `README.md` — Mission 05 workflow, migration instructions, floor-number convention, test commands, and known model-data limitation.
3. `tests/safety-map.test.js` — updated the expected admin control label from the old “Add map marker” text to “Add Marker”.

## New files
1. `supabase-mission-05-floor-markers.sql` — additive migration for `building_id`, `floor`, and `y`, plus a building/floor index.
2. `tests/floor-markers.test.js` — checks the new floor placement, coordinate, filtering, permissions integration, and migration requirements.
3. `MISSION-05-IMPLEMENTATION-REPORT.md` — this report.

## Offline test results
- `tests/emergency-center.test.js` — PASS
- `tests/floor-markers.test.js` — PASS
- `tests/safety-map.test.js` — PASS
- `tests/smart-services.test.js` — PASS
- Node syntax check of all non-empty inline JavaScript blocks in `index.html` — PASS

## Deployment requirement
Run `supabase-mission-05-floor-markers.sql` in the existing Supabase project's SQL Editor before deploying the updated website. This is an additive migration and does not drop or recreate the existing marker table or its rows.

## Limitations / validation still required
- The v16 building registry currently defines APDI Building 1 (`ap1`) as one floor (`fl: 1`, `fh: 8.15`). The implementation therefore exposes only Ground Floor for APDI Building 1. Do not add more APDI floors until their real floor boundaries/heights are verified in the source model.
- Offline source tests cannot verify a live Supabase login, database migration execution, cross-device Realtime delivery, or actual camera-dependent raycast placement in the deployed browser. Those require the user's Supabase project and browser/device sessions.
- The placement raycast intentionally rejects clicks that do not hit the selected building geometry at the selected floor height. This is deliberate: a rejected click is safer than saving a guessed interior coordinate.
