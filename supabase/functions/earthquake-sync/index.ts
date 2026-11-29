// SMART KBU earthquake ingestion. Deploy as Supabase Edge Function: earthquake-sync.
// Secrets required: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, TMD_UID, TMD_UKEY, EARTHQUAKE_SYNC_SECRET.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { haversine, zoneFor } from "../_shared/earthquake-geo.mjs";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-earthquake-sync-secret", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const KBU = { lat: 13.8039483, lon: 100.7394066 };
const USGS_URL = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson";
const TMD_URL = "https://data.tmd.go.th/api/DailySeismicEvent/v1/";
function json(body: unknown, status=200) { return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type":"application/json" } }); }
function num(v: unknown): number | null { const n=Number(v); return Number.isFinite(n) ? n : null; }
function keyPart(v:any) { return String(v??"").trim().replace(/[^a-zA-Z0-9_.-]/g,"_").slice(0,100); }
function tmdFeatures(payload:any): any[] {
  if(Array.isArray(payload?.DailyEarthquakes)) return payload.DailyEarthquakes;
  if(Array.isArray(payload?.dailyEarthquakes)) return payload.dailyEarthquakes;
  if(Array.isArray(payload?.data)) return payload.data;
  if(Array.isArray(payload?.features)) return payload.features;
  if(Array.isArray(payload)) return payload;
  throw new Error("TMD response format was not recognized; no records were imported.");
}
function normalizeTmd(x:any) {
  const lat=num(x.Latitude??x.latitude??x.lat), lon=num(x.Longitude??x.longitude??x.lon);
  const mag=num(x.Magnitude??x.magnitude??x.mag), depth=num(x.Depth??x.depth??x.depth_km);
  const rawTime=x.DateTimeUTC??x.datetime_utc??x.TimeUTC??x.time??x.DateTimeThai??x.datetime;
  const occurred=rawTime ? new Date(rawTime) : null;
  if(lat===null||lon===null||!occurred||!Number.isFinite(occurred.getTime())) return null;
  const id=x.ID??x.Id??x.id??x.EventID??x.event_id??`${occurred.toISOString()}_${lat}_${lon}_${mag??"na"}`;
  return { source_code:"TMD", source_event_id:keyPart(id), magnitude:mag, place:String(x.TitleThai??x.OriginThai??x.Title??x.place??x.Location??"TMD earthquake report"), latitude:lat, longitude:lon, depth_km:depth, occurred_at:occurred.toISOString(), source_url:"https://data.tmd.go.th/api/index1.php", raw_payload:x };
}
async function fetchTmd() {
  const uid=Deno.env.get("TMD_UID"), ukey=Deno.env.get("TMD_UKEY");
  if(!uid||!ukey) return { source:"TMD", status:"not_configured", error:"TMD credentials are not configured in Supabase Edge Function secrets.", events:[] };
  const url=new URL(TMD_URL); url.searchParams.set("uid",uid); url.searchParams.set("ukey",ukey); url.searchParams.set("format","json");
  const res=await fetch(url,{headers:{accept:"application/json"},signal:AbortSignal.timeout(20000)});
  if(!res.ok) throw new Error(`TMD HTTP ${res.status}`);
  const body=await res.json(); const rows=tmdFeatures(body); const events=rows.map(normalizeTmd).filter(Boolean); if(rows.length>0&&events.length===0) throw new Error("TMD returned records, but none matched recognized date/coordinate fields. No records were imported."); return {source:"TMD",status:"connected",events,received:rows.length};
}
async function fetchUsgs() {
  const res=await fetch(USGS_URL,{headers:{accept:"application/geo+json, application/json"},signal:AbortSignal.timeout(20000)});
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
  const results=await Promise.allSettled([fetchTmd(),fetchUsgs()]);
  const sourceReports:any[]=[]; let inserted=0,updated=0,notifications=0;
  for(let i=0;i<results.length;i++){
    const source=i===0?"TMD":"USGS", result=results[i]; const attempted=new Date().toISOString();
    if(result.status==="rejected"){
      const err=String(result.reason?.message||result.reason||"Source request failed").slice(0,500);
      await db.from("earthquake_sources").upsert({source_code:source,connection_status:"error",last_attempt_at:attempted,last_error:err,updated_at:attempted});
      sourceReports.push({source,status:"error",error:err}); continue;
    }
    const feed=result.value; let added=0;
    if(feed.status==="not_configured"){
      await db.from("earthquake_sources").upsert({source_code:source,connection_status:"not_configured",last_attempt_at:attempted,last_error:feed.error,updated_at:attempted});
      sourceReports.push({source,status:"not_configured",error:feed.error,received:0});
      continue;
    }
    for(const e of feed.events){
      if(e.latitude < -90||e.latitude>90||e.longitude < -180||e.longitude>180)continue;
      const distance=haversine(Number(settings.kbu_latitude)||KBU.lat,Number(settings.kbu_longitude)||KBU.lon,e.latitude,e.longitude);
      const zone=zoneFor(distance,settings); const eventKey=`${e.source_code.toLowerCase()}_${keyPart(e.source_event_id)}`;
      const row={event_key:eventKey,...e,distance_km:Number(distance.toFixed(2)),monitoring_zone:zone,last_seen_at:attempted};
      const {data:ins,error:insErr}=await db.from("earthquake_events").upsert(row,{onConflict:"event_key",ignoreDuplicates:true}).select("event_key").maybeSingle();
      if(insErr){console.error("earthquake event insert",insErr);continue;}
      if(ins){added++; inserted++; if(zone!=="outside"&&settings.auto_alert_enabled){
        const min=zone==="local"?settings.local_min_magnitude:zone==="regional"?settings.regional_min_magnitude:settings.extended_min_magnitude;
        if(min!==null&&min!==undefined&&e.magnitude!==null&&Number(e.magnitude)>=Number(min)){
          const message=`${e.place} · M${e.magnitude} · ${distance.toFixed(1)} km from KBU. Monitoring zone: ${zone}. This is an earthquake report, not an evacuation instruction.`;
          const {error:ne}=await db.from("earthquake_notifications").insert({event_key:eventKey,notification_type:"nearby_earthquake",zone,title:`Earthquake report · ${zone} zone`,message}).select().maybeSingle();
          if(!ne)notifications++;
          await db.from("earthquake_alerts").insert({event_key:eventKey,zone,magnitude:e.magnitude,distance_km:Number(distance.toFixed(2)),message}).select().maybeSingle();
        }
      }} else { updated++; await db.from("earthquake_events").update({last_seen_at:attempted,distance_km:Number(distance.toFixed(2)),monitoring_zone:zone}).eq("event_key",eventKey); }
    }
    await db.from("earthquake_sources").upsert({source_code:source,connection_status:feed.status,last_attempt_at:attempted,last_success_at:attempted,last_error:null,events_received:feed.received??feed.events.length,updated_at:attempted});
    sourceReports.push({source,status:feed.status,received:feed.events.length,newEvents:added});
  }
  return json({ok:true,checkedAt:new Date().toISOString(),sources:sourceReports,inserted,updated,notifications});
});
