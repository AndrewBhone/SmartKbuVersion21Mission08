# Earthquake map repair (v18 Map Fix)

## What changed
- Replaced the default OpenStreetMap tile URL with Esri World Street Map tiles.
- Kept Leaflet, the KBU monitoring coordinates, distance circles, event markers, and earthquake data logic unchanged.
- Added a visible map-tile error message if the basemap cannot load.
- Improved map width/height sizing and delayed Leaflet size recalculation for panels that become visible after opening.

## Why
The previous map used `https://{s}.tile.openstreetmap.org/...`. In the supplied screenshot the page was opened using `file://`, and the tile service returned HTTP 403 "Access blocked". Local-file pages do not send the same normal website Referer header as a deployed site. The new tile source avoids that particular OSM tile-server restriction.

## Notes
- Internet access is still required for map tiles.
- Esri attribution is kept visible on the map.
- The earthquake events still come only from the configured official data feeds; changing the map tiles does not create or modify earthquake records.
- Esri's World Street Map endpoint is a legacy raster service. Check Esri's current service lifecycle before long-term production deployment.
