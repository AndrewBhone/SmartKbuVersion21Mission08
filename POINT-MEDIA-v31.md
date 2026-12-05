# v31 — Point photo + chat link

**Added only:** optional photo and optional LINE / Messenger / Telegram link on map points.

## Setup (once)
1. Supabase → SQL Editor → run `supabase-point-media.sql` (additive; safe to re-run).
2. Deploy the site files as usual.

## Admin
Add or edit a point → fill **Photo** (optional) and **Chat link** (optional).
- LINE: paste `line.me` / `lin.ee` link, or type `@shopname`.
- Messenger: paste `m.me` / Facebook page link, or the page username.
- Telegram: paste `t.me` link, or `@username`.
Pasting a link auto-selects the app. Photos are resized in the browser (max 1280 px) before upload.

## Students and guests
Tap a point → name, photo (tap to enlarge), details and a **Chat on LINE / Messenger / Telegram** button that opens the chat directly.
Points with no photo or link look exactly as before.

## Changed files
`index.html` (additions only), `tests/floor-markers.test.js` (one regex updated for the new column list).
New: `supabase-point-media.sql`, `tests/point-media.test.js`, this file.

## v32 — Point color
Admin picks a color per point (Auto, 10 presets, or custom). Run `supabase-point-color.sql` once. Auto = old marker-type color.
