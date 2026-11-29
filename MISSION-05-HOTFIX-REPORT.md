# SMART KBU Mission 05 — UI and Outdoor Placement Hotfix

## Issues addressed

1. **Marker information panel obstructed the 3D campus view.** The panel is now a smaller, scrollable floating card positioned in the lower-right map area, offset from the existing building details card and safety toolbar. It retains the close, edit, and delete actions.
2. **Building/floor dropdown options were unreadable.** The Safety Map selectors and their native options now use an explicit dark background, light text, and a dark color scheme, including focus styling.
3. **Outdoor garden placement was unreliable.** Outdoor placement now raycasts the actual campus grass mesh (`gm`) first and the surrounding ground mesh (`out`) second. The saved Y coordinate follows the actual hit surface plus a small pin offset, rather than assuming a flat y=0 plane.

## Additional correctness fix

Hidden markers from other building floors are filtered out of marker hit-testing as well as being visually hidden. This prevents an invisible marker from another floor from opening its information panel when clicked.

## How to place outdoor markers

1. Sign in as an authorized admin.
2. In the Safety Map Building selector, choose **Outdoor / Campus**.
3. Click **＋ Add Marker**.
4. Click a garden, lawn, or other visible campus ground surface.
5. Enter the marker details and save.

For indoor markers, choose a building and floor as before. Outdoor mode and indoor floor mode remain separate.

## Modified files in this hotfix

- `index.html` — information panel layout, selector option styling, outdoor ground raycasting, outdoor marker height, and hidden-marker hit-test filtering.
- `tests/floor-markers.test.js` — added regression checks for the three reported issues and hidden marker hit-testing.

No building geometry, 3D models, camera setup, Supabase schema, authentication, role checks, Realtime subscription, or marker table was changed by this hotfix. No additional SQL migration is required for this hotfix; continue using the Mission 05 migration already supplied.

## Verification performed

- All four existing/new Node test files were run successfully: Emergency Center, floor markers, Safety Map, and Smart Services.
- The three inline JavaScript blocks in `index.html` passed `node --check` syntax validation.
- ZIP integrity was checked after packaging.

## Not verified in this environment

A live browser session against the user's deployed Netlify site and Supabase project was not available. Therefore real multi-device Realtime behavior, actual browser rendering of native dropdowns, and physical click placement on the deployed campus scene still require user-side verification.
