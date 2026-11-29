# SMART KBU v17 – mobile fixes (only what was requested)

1. **White screen on Android (day mode)** – the HDR daytime environment map (PMREM) renders pure white on many
   Android GPUs; night mode has no env map, which is why buildings only showed at night. Android now skips that map and
   gets equivalent ambient light from the hemisphere light instead. iPhone / desktop are unchanged.
2. **Info box** – shows one photo only (the thumbnails that shifted to the side are removed). On phones the close ✕ now
   stays inside the sheet.
3. **Phone top bar** – logo + clock on row 1, search on row 2, four equal tiles (Login · Smart Hub · What can I do? · View ▾)
   on row 3. Clock is inside the bar, View menu opens fully visible, nothing is clipped. Compact layout for tiny and landscape phones.
4. **Smart Hub / Campus Finder** – the four tabs were being squashed by the results list; header, tabs and footer can no longer shrink.
   Tabs are clear tiles, the search box is a single clean box, category chips and result buttons are bigger touch targets.
   Phone panels (info card, "What can I do?", Smart Hub) use the dark glass look so text stays readable in light mode.

Files changed: index.html only (CSS block `smartkbu-v17-mobile-polish` at the end, small edits to the lighting setup, `card()` and two button labels).
