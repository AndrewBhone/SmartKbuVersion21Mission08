# SMART KBU v19 – only the 3 requested fixes

Files changed: `index.html`, `student/earthquake-monitor.js`, `supabase/functions/earthquake-sync/index.ts`

1. **White buttons / white text (light mode, phones)** – new block `smartkbu-v19-color-and-zoom-fix` at the end of index.html.
   Native controls now follow the active theme (`color-scheme`), the dark-glass panels use dark native controls, the login /
   role / dashboard / destination panels use the same dark glass look as the Smart Hub on phones, and any control without its
   own colour inherits the panel text colour (zero-specificity safety net, so nothing existing is overridden).
2. **Emergency Alert Center showed one old event** – the list now reads the official USGS catalogue for the last 30 days within
   1,000 km of KBU (live, no key needed), merges it with stored events, drops anything older than 30 days, and refreshes every 5 minutes.
   The Edge Function uses the same 30-day query (redeploy it with `supabase functions deploy earthquake-sync` to also store the history).
3. **Zoom when typing** – all text fields are 16 px on touch screens (the cause of the auto-zoom), plus a small guard script that
   snaps the page back to normal scale when a field loses focus. Pinch-zoom is never disabled.
