# Admin and Student Safety Marker Visibility Fix

## Changes
- Admin and Student modes now use the same visibility behavior: every valid saved safety marker is visible, regardless of selected building or floor.
- Building and floor selectors remain available for choosing where Admin places a new marker; they no longer hide existing markers.
- Supabase marker loading now uses 500-row pages instead of a fixed 300-row limit, so records beyond the first page are also loaded.
- Existing realtime refresh, admin-only editing/placement, marker types, and database records are preserved.

## Database
No SQL migration is required. No Supabase tables, rows, or permissions were changed. No saved markers were deleted or modified.

## Validation
The dedicated all-marker visibility test, safety-map test, emergency-center test, and earthquake-distance test pass.
