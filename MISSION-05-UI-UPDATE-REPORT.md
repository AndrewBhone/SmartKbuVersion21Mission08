# SMART KBU — Mission 05 UI Update

## Changes

- Replaced the always-expanded Safety Map toolbar with a compact floating `Safety` toggle.
- Safety building/floor selectors, legend, status and Add Marker controls are hidden until the toggle is opened.
- Marker information now uses explicit `display: none/block` visibility. The close button calls a dedicated close function, and Escape also closes the information panel.
- Added one-panel-at-a-time behaviour across the building information card, What can I do? drawer, Safety controls and marker information panel.
- Kept the marker form as a separate modal; opening it closes competing panels.
- Added phone-specific sizing and placement: compact bottom-right toggle, readable selector controls, a bounded marker information sheet, and a bottom-sheet form that respects safe areas and mobile viewport height.
- Preserved existing campus geometry, floor-based raycasting, outdoor ground raycasting, Supabase marker storage, role checks and Realtime subscription.

## Files changed

- `index.html` — panel behaviour, compact Safety toggle, close handling and responsive UI.
- `tests/floor-markers.test.js` — additional checks for collapsed controls, reliable information close behaviour, exclusive panels and phone layout.

## Validation

- `tests/floor-markers.test.js` — 29 checks passed.
- `tests/safety-map.test.js` — passed.
- `tests/emergency-center.test.js` — passed.
- `tests/smart-services.test.js` — passed.
- Inline JavaScript syntax checks — passed (3 inline script blocks).
- Browser/device interaction testing was not available in this environment. Please verify on an actual phone and desktop after deployment.

## Deployment

No SQL migration is required for this UI-only update. Deploy the contents of the existing project folder to the same Netlify site. Keep the current Supabase configuration and existing Mission 05 database migration.
