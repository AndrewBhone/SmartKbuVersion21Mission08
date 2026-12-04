import test from 'node:test';
import assert from 'node:assert/strict';
import { haversine, zoneFor, searchRadiusFor } from '../supabase/functions/_shared/earthquake-geo.mjs';
const settings={local_radius_km:100,regional_radius_km:300,extended_radius_km:1000};
test('KBU centre has zero distance',()=>assert.equal(haversine(13.8039483,100.7394066,13.8039483,100.7394066),0));
test('Haversine distance is symmetric and positive',()=>{
  const d1=haversine(13.8039483,100.7394066,14.8039483,100.7394066);
  const d2=haversine(14.8039483,100.7394066,13.8039483,100.7394066);
  assert.ok(d1>110&&d1<112); assert.ok(Math.abs(d1-d2)<1e-9);
});
test('Monitoring boundaries are inclusive and ordered',()=>{
  assert.equal(zoneFor(100,settings),'local');
  assert.equal(zoneFor(100.01,settings),'regional');
  assert.equal(zoneFor(300,settings),'regional');
  assert.equal(zoneFor(300.01,settings),'extended');
  assert.equal(zoneFor(1000,settings),'extended');
  assert.equal(zoneFor(1000.01,settings),'outside');
});

test('USGS search radius defaults to 1,000 km and is capped at 2,000 km',()=>{
  assert.equal(searchRadiusFor({}),1000);
  assert.equal(searchRadiusFor({extended_radius_km:750}),750);
  assert.equal(searchRadiusFor({extended_radius_km:3000}),2000);
  assert.equal(searchRadiusFor({extended_radius_km:-5}),1000);
});
