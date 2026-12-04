export function haversine(lat1, lon1, lat2, lon2) {
  const r = Math.PI / 180;
  const p1 = lat1 * r, p2 = lat2 * r;
  const dp = (lat2 - lat1) * r, dl = (lon2 - lon1) * r;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
export function zoneFor(distanceKm, settings) {
  if (distanceKm <= Number(settings.local_radius_km)) return "local";
  if (distanceKm <= Number(settings.regional_radius_km)) return "regional";
  if (distanceKm <= Number(settings.extended_radius_km)) return "extended";
  return "outside";
}

// USGS FDSN maxradiuskm search range used by both browser and Edge Function.
export function searchRadiusFor(settings) {
  const configured = Number(settings?.extended_radius_km);
  return Math.min(Number.isFinite(configured) && configured > 0 ? configured : 1000, 2000);
}
