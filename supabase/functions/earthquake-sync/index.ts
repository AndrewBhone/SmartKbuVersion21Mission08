// SMART KBU earthquake ingestion. Deploy as Supabase Edge Function: earthquake-sync.
// Secrets required: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, EARTHQUAKE_SYNC_SECRET. USGS is public and needs no API key.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { haversine, zoneFor, searchRadiusFor } from "../_shared/earthquake-geo.mjs";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-earthquake-sync-secret", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const KBU = { lat: 13.8039483, lon: 100.7394066 };
// Last 30 days within 1,000 km of KBU (the 24-hour feed used before only ever held one or two Thai events).
function usgsUrl(s:any) {
  const since = new Date(Date.now() - 30*864e5).toISOString().slice(0,19);
  const lat = Number(s?.kbu_latitude)||13.8039483, lon = Number(s?.kbu_longitude)||100.7394066, r = searchRadiusFor(s);
  return `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&orderby=time&limit=500&latitude=${lat}&longitude=${lon}&maxradiuskm=${r}&eventtype=earthquake&starttime=${since}`;
}
function json(body: unknown, status=200) { return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type":"application/json" } }); }
function num(v: unknown): number | null { const n=Number(v); return Number.isFinite(n) ? n : null; }
function keyPart(v:any) { return String(v??"").trim().replace(/[^a-zA-Z0-9_.-]/g,"_").slice(0,100); }
async function fetchUsgs(settings:any) {
  const res=await fetch(usgsUrl(settings),{headers:{accept:"application/geo+json, application/json"},signal:AbortSignal.timeout(20000)});
  if(!res.ok) throw new Error(`USGS HTTP ${res.status}`);
  const body=await res.json(); if(body?.type!=="FeatureCollection"||!Array.isArray(body.features)) throw new Error("USGS GeoJSON FeatureCollection format was not recognized.");
  const events=body.features.map((f:any)=>{const c=f?.geometry?.coordinates,p=f?.properties||{}; if(!Array.isArray(c)||c.length<2)return null; const lon=num(c[0]),lat=num(c[1]),depth=num(c[2]),time=num(p.time); if(lat===null||lon===null||time===null)return null; return {source_code:"USGS",source_event_id:keyPart(f.id),magnitude:num(p.mag),place:String(p.place||"USGS earthquake report"),latitude:lat,longitude:lon,depth_km:depth,occurred_at:new Date(time).toISOString(),source_url:p.url||`https://earthquake.usgs.gov/earthquakes/eventpage/${encodeURIComponent(f.id)}`,raw_payload:f};}).filter(Boolean);
  return {source:"USGS",status:"connected",events,received:body.features.length};
}
Deno.serve(async (req)=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
  if(req.method!=="POST")return json({error:"POST required"},405);
  const secret=Deno.env.get("EARTHQUAKE_SYNC_SECRET");
  if(!secret||req.headers.get("x-earthquake-sync-secret")!==secret)return json({error:"Unauthorized"},401);
  const url=Deno.env.get("SUPABASE_URL"), key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!key)return json({error:"Supabase backend secrets are missing"},500);
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:settings,error:settingsErr}=await db.from("earthquake_settings").select("*").eq("id",true).single();
  if(settingsErr||!settings)return json({error:"Earthquake settings unavailable",details:settingsErr?.message},500);
  const results=await Promise.allSettled([fetchUsgs(settings)]);
  const sourceReports:any[]=[]; let inserted=0,updated=0,notifications=0;
  for(let i=0;i<results.length;i++){
    const source="USGS", result=results[i]; const attempted=new Date().toISOString();
    if(result.status==="rejected"){
      const err=String(result.reason?.message||result.reason||"Source request failed").slice(0,500);
      await db.from("earthquake_sources").upsert({source_code:source,connection_status:"error",last_attempt_at:attempted,last_error:err,updated_at:attempted});
      sourceReports.push({source,status:"error",error:err}); continue;
    }
    const feed=result.value;
    const prepared:any[]=[];
    for(const e of feed.events){
      if(e.latitude < -90||e.latitude>90||e.longitude < -180||e.longitude>180)continue;
      const distance=haversine(Number(settings.kbu_latitude)||KBU.lat,Number(settings.kbu_longitude)||KBU.lon,e.latitude,e.longitude);
      const zone=zoneFor(distance,settings); const eventKey=`${e.source_code.toLowerCase()}_${keyPart(e.source_event_id)}`;
      prepared.push({event_key:eventKey,...e,distance_km:Number(distance.toFixed(2)),monitoring_zone:zone,last_seen_at:attempted});
    }

    // Read existing IDs once, then UPSERT the complete current USGS payload.
    // USGS may revise magnitude, location, depth, time, or event details after
    // first publication; updating only last_seen_at leaves stale reports behind.
    const keys=prepared.map(e=>e.event_key);
    const existingKeys=new Set<string>();
    for(let offset=0;offset<keys.length;offset+=200){
      const batch=keys.slice(offset,offset+200);
      if(!batch.length)continue;
      const {data:known,error:knownErr}=await db.from("earthquake_events").select("event_key").in("event_key",batch);
      if(knownErr)throw new Error(`Could not check existing USGS events: ${knownErr.message}`);
      (known||[]).forEach((row:any)=>existingKeys.add(row.event_key));
    }

    for(let offset=0;offset<prepared.length;offset+=100){
      const batch=prepared.slice(offset,offset+100);
      const {error:upsertErr}=await db.from("earthquake_events").upsert(batch,{onConflict:"event_key"});
      if(upsertErr)throw new Error(`Could not save USGS events: ${upsertErr.message}`);
    }

    for(const e of prepared){
      const isNew=!existingKeys.has(e.event_key);
      if(isNew){inserted++;}else{updated++;}
      if(isNew&&e.monitoring_zone!=="outside"&&settings.auto_alert_enabled){
        const min=e.monitoring_zone==="local"?settings.local_min_magnitude:e.monitoring_zone==="regional"?settings.regional_min_magnitude:settings.extended_min_magnitude;
        if(min!==null&&min!==undefined&&e.magnitude!==null&&Number(e.magnitude)>=Number(min)){
          const message=`${e.place} · M${e.magnitude} · ${Number(e.distance_km).toFixed(1)} km from KBU. Monitoring zone: ${e.monitoring_zone}. This is an earthquake report, not an evacuation instruction.`;
          const {error:ne}=await db.from("earthquake_notifications").insert({event_key:e.event_key,notification_type:"nearby_earthquake",zone:e.monitoring_zone,title:`Earthquake report · ${e.monitoring_zone} zone`,message}).select().maybeSingle();
          if(!ne)notifications++;
          await db.from("earthquake_alerts").upsert({event_key:e.event_key,zone:e.monitoring_zone,magnitude:e.magnitude,distance_km:e.distance_km,message},{onConflict:"event_key",ignoreDuplicates:true});
        }
      }
    }
    const added=prepared.filter(e=>!existingKeys.has(e.event_key)).length;
    await db.from("earthquake_sources").upsert({source_code:source,connection_status:feed.status,last_attempt_at:attempted,last_success_at:attempted,last_error:null,events_received:feed.received??feed.events.length,updated_at:attempted});
    sourceReports.push({source,status:feed.status,received:feed.events.length,newEvents:added,updated:prepared.length-added});
  }
  return json({ok:true,checkedAt:new Date().toISOString(),sources:sourceReports,inserted,updated,notifications});
});
