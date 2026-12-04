import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const edge = fs.readFileSync(new URL('../supabase/functions/earthquake-sync/index.ts', import.meta.url), 'utf8');
const browser = fs.readFileSync(new URL('../student/earthquake-monitor.js', import.meta.url), 'utf8');
const migration = fs.readFileSync(new URL('../supabase/migrations/202612040001_usgs_radius_limit.sql', import.meta.url), 'utf8');

test('Edge sync imports and uses the shared USGS search-radius cap', () => {
  assert.match(edge, /searchRadiusFor/);
  assert.match(edge, /r = searchRadiusFor\(s\)/);
});

test('Existing USGS events are upserted with their full revised payload', () => {
  assert.match(edge, /earthquake_events"\)\.upsert\(batch,\{onConflict:"event_key"\}\)/);
  assert.match(edge, /raw_payload:f/);
  assert.doesNotMatch(edge, /ignoreDuplicates:true\}\)\.select\("event_key"\)/);
});

test('Browser labels and map circles use the configured, capped radius', () => {
  assert.match(browser, /function zoneLabel\(z\)/);
  assert.match(browser, /Extended · \$\{radiusLabel\(settings&&settings\.regional_radius_km/);
  assert.match(browser, /Math\.min\(Number\(s\.extended_radius_km\|\|1000\),2000\)\*1000/);
  assert.match(browser, /max="2000"/);
});

test('Radius migration preserves tables and earthquake history', () => {
  assert.match(migration, /least\(extended_radius_km, 2000\)/);
  assert.match(migration, /check \(extended_radius_km <= 2000\)/);
  assert.doesNotMatch(migration, /^\s*(drop table|truncate table|delete from public\.earthquake_events)/im);
});
