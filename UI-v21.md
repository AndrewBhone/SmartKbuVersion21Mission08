# SMART KBU v21 – UI redesign only

Only the look changed. No 3D scene, data, login, Supabase, USGS, timetable or marker logic was touched
(the main 3D script in index.html is byte-for-byte identical to v20).

## New look
- Black + gray surfaces, thin borders, one soft shadow. No glow, no gradients, no neon cyan, no blur.
- Soft orange (`--pri`, #e3884c) appears only when something is pressed, selected or active
  (active tab, selected floor, selected map label, primary buttons, focus ring on a field).
- System font (San Francisco on iPhone, Roboto on Android, Segoe UI on Windows) instead of Orbitron/Inter.
  Normal sentence case, no wide letter-spacing.
- Emoji / odd glyphs in the top bar, login button and Smart Hub tabs are replaced by one set of simple line icons,
  so they look the same on iOS and Android.

## Android / iOS colour errors fixed
- Removed the global "liquid glass" rule that forced `color:white !important` on every button
  (white-on-white in light mode on phones).
- The interface is always dark, so it no longer changes with the phone's light/dark setting.
- `<meta name="color-scheme" content="dark">` stops Samsung / Chrome "force dark" from inverting colours.
- Solid surfaces instead of `backdrop-filter` blur (blur renders tinted or black on many Android GPUs).
- `color-mix()` replaced by plain colours (older Android WebViews dropped the whole rule).
- Hover effects only on devices that really hover (no stuck highlight after a tap).
- Autofill, search-field and input styling reset so Chrome Android / Safari draw the same fields.

## Change the orange
One line in the last `<style id="smartkbu-v21-ui">` block of index.html:
`--pri:#e3884c;` (plus `--pri-hi`, `--pri-lo` for hover / pressed).

Files changed: index.html, student/student.css, student/smart-services.css, student/earthquake-monitor.css,
student/smart-services.js (tab icons only), student/student-dashboard.js (login button icon only).
