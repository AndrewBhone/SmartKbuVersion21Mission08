/* SMART KBU Earthquake Monitoring — live Supabase-backed view. */
(function(g){"use strict";
 const NS=g.KBUStudent=g.KBUStudent||{}, TABLE="earthquake_events", KBU=[13.8039483,100.7394066];
 let root=null,events=[],sources=[],settings=null,channel=null,loading=false,lastSync=null,error="",map=null,selected=null;
 const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const fmt=t=>{try{return new Date(t).toLocaleString("en-GB",{timeZone:"Asia/Bangkok",dateStyle:"medium",timeStyle:"short"})+" ICT"}catch(_){return t||"—"}};
 const isAdmin=()=>{try{return g.localStorage.getItem("smartkbu.loginRole.v1")==="admin"}catch(_){return false}};
 const db=()=>g.SMARTKBUSupa||null;
 function sourceStatus(code){return sources.find(s=>s.source_code===code)||{connection_status:"unknown",last_success_at:null,last_error:"No sync result received yet."}}
 const WINDOW_DAYS=30, REFRESH_MS=60*1000;
 let timer=null,liveAt=null;
 const rad=d=>d*Math.PI/180;
 function haversine(a,b,c,d){const p1=rad(a),p2=rad(c),dp=rad(c-a),dl=rad(d-b),x=Math.sin(dp/2)**2+Math.cos(p1)*Math.cos(p2)*Math.sin(dl/2)**2;return 6371*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x))}
 function zoneOf(km){const s=settings||{},l=Number(s.local_radius_km)||100,r=Number(s.regional_radius_km)||300,x=Number(s.extended_radius_km)||1000;return km<=l?"local":km<=r?"regional":km<=x?"extended":"outside"}
 const keyPart=v=>String(v==null?"":v).trim().replace(/[^a-zA-Z0-9_.-]/g,"_").slice(0,100);
 // Official USGS catalogue, last 30 days, within the extended radius of KBU (public, no key). The 24-hour feed used before
 // usually held only one or two events for Thailand, so older reports vanished and the list looked frozen.
 async function liveUsgs(){
  const s=settings||{},radius=Math.min(Number(s.extended_radius_km)||1000,2000),since=new Date(Date.now()-WINDOW_DAYS*864e5).toISOString().slice(0,19);
  const url="https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&orderby=time&limit=500&latitude="+KBU[0]+"&longitude="+KBU[1]+"&maxradiuskm="+radius+"&eventtype=earthquake&starttime="+since;
  const ctl=typeof AbortController!=="undefined"?new AbortController():null,tm=ctl&&setTimeout(()=>ctl.abort(),20000);
  try{
   const res=await fetch(url,{headers:{accept:"application/geo+json, application/json"},signal:ctl?ctl.signal:undefined});
   if(!res.ok)throw new Error("USGS HTTP "+res.status);
   const body=await res.json();if(!body||!Array.isArray(body.features))throw new Error("USGS response format was not recognized.");
   return body.features.map(f=>{const c=f&&f.geometry&&f.geometry.coordinates,p=(f&&f.properties)||{};if(!Array.isArray(c)||c.length<2||p.time==null)return null;
    const lon=Number(c[0]),lat=Number(c[1]);if(!isFinite(lat)||!isFinite(lon))return null;const km=haversine(KBU[0],KBU[1],lat,lon);
    return{event_key:"usgs_"+keyPart(f.id),source_code:"USGS",source_event_id:keyPart(f.id),magnitude:p.mag==null?null:Number(p.mag),place:String(p.place||"USGS earthquake report"),latitude:lat,longitude:lon,depth_km:c[2]==null?null:Number(c[2]),occurred_at:new Date(p.time).toISOString(),source_url:p.url||("https://earthquake.usgs.gov/earthquakes/eventpage/"+encodeURIComponent(f.id)),distance_km:Number(km.toFixed(2)),monitoring_zone:zoneOf(km)}}).filter(Boolean);
  }finally{if(tm)clearTimeout(tm)}
 }
 async function load(silent){
  const c=db();
  if(silent!==true){loading=true;paint()}
  let results=null,dbErr=null;
  if(c){
   results=await Promise.all([
    c.from(TABLE).select("event_key,source_code,source_event_id,magnitude,place,latitude,longitude,depth_km,occurred_at,source_url,distance_km,monitoring_zone").neq("monitoring_zone","outside").order("occurred_at",{ascending:false}).limit(500),
    c.from("earthquake_sources").select("*").order("source_code"),
    c.from("earthquake_settings").select("*").eq("id",true).maybeSingle(),
    c.from("earthquake_notifications").select("*").order("created_at",{ascending:false}).limit(30)
   ]);
   dbErr=results[0].error;
   sources=results[1].data||[];
   settings=results[2].data&&results[2].data[0]||results[2].data||null;
   notifications=results[3].data||[];
  }else{
   sources=[];settings=null;notifications=[];
  }
  let live=[],liveErr=null;
  try{live=await liveUsgs();liveAt=new Date().toISOString()}catch(e){liveErr=e}
  loading=false;
  if(dbErr&&liveErr){
   error="USGS live feed and Supabase history are both unavailable. "+String(liveErr.message||liveErr);
   paint();return;
  }
  if(!c&&liveErr){
   error="USGS live feed unavailable. Check your internet connection and try again.";
   paint();return;
  }
  const cutoff=Date.now()-WINDOW_DAYS*864e5,merged={};
  ((results&&!dbErr&&results[0].data)||[]).forEach(e=>{merged[e.event_key]=e});
  live.forEach(e=>{merged[e.event_key]=Object.assign({},merged[e.event_key]||{},e)});
  events=Object.keys(merged).map(k=>merged[k])
   .filter(e=>e.monitoring_zone!=="outside"&&new Date(e.occurred_at).getTime()>=cutoff)
   .sort((a,b)=>new Date(b.occurred_at)-new Date(a.occurred_at));
  if(liveAt&&!liveErr){
   const i=sources.findIndex(x=>x.source_code==="USGS");
   const row=Object.assign({},i>=0?sources[i]:{source_code:"USGS"},{connection_status:"connected",last_success_at:liveAt,last_error:null});
   if(i>=0)sources[i]=row;else sources.push(row);
  }
  lastSync=liveAt||sources.reduce((a,x)=>!a||x.last_success_at>a?x.last_success_at:a,null);
  error=liveErr?"Live USGS feed unavailable; showing saved reports where available.":(dbErr?"Supabase history unavailable; showing live USGS reports.":"");
  paint();
 }
 let notifications=[];
 function subscribe(){const c=db();if(!c||channel)return;channel=c.channel("kbu-earthquake-live").on("postgres_changes",{event:"*",schema:"public",table:TABLE},load).on("postgres_changes",{event:"*",schema:"public",table:"earthquake_sources"},load).on("postgres_changes",{event:"INSERT",schema:"public",table:"earthquake_notifications"},load).subscribe();}
 function radiusLabel(v){const n=Number(v);return Number.isFinite(n)?Math.round(n).toLocaleString():"—"}
 function zoneLabel(z){const s=settings||{},l=radiusLabel(s.local_radius_km||100),r=radiusLabel(s.regional_radius_km||300),x=radiusLabel(Math.min(Number(s.extended_radius_km)||1000,2000));return z==="local"?"Local · 0–"+l+" km":z==="regional"?"Regional · "+l+"–"+r+" km":z==="extended"?"Extended · "+r+"–"+x+" km":"Outside zones"}
 function card(e){return `<button class="eq-event" type="button" data-eq-select="${esc(e.event_key)}"><span class="eq-mag">M ${e.magnitude==null?"—":Number(e.magnitude).toFixed(1)}</span><span class="eq-event-main"><b>${esc(e.place)}</b><small>${esc(zoneLabel(e.monitoring_zone))} · ${Number(e.distance_km).toFixed(1)} km from KBU</small><small>${esc(fmt(e.occurred_at))} · ${esc(e.source_code)}</small></span><span class="eq-arrow">›</span></button>`}
 function mapInit(){const el=root&&root.querySelector("#eqMap");if(!el||!g.L){if(el)el.innerHTML='<div class="eq-map-fallback">Map library unavailable. Event list and distance data remain available.</div>';return}if(map){map.remove();map=null}map=g.L.map(el,{scrollWheelZoom:false, preferCanvas:true}).setView(KBU,5);
  // Use Esri's public World Street Map tile service for local file:// previews.
  // The standard OSM tile server can reject file:// requests with HTTP 403 because
  // local files do not send a normal website Referer header.
  const baseTiles=g.L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",{
   maxZoom:19,
   attribution:'Tiles © <a href="https://www.esri.com/" target="_blank" rel="noopener">Esri</a> · Sources: Esri, HERE, Garmin, USGS, © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> and the GIS User Community'
  }).addTo(map);
  baseTiles.on("tileerror",()=>{const note=root&&root.querySelector(".eq-map-note");if(note)note.textContent="Map background could not load. Check your internet connection; earthquake reports and distance calculations remain available.";});
  map.whenReady(()=>{setTimeout(()=>{if(map)map.invalidateSize(true);},250);setTimeout(()=>{if(map)map.invalidateSize(true);},800);});
  const s=settings||{local_radius_km:100,regional_radius_km:300,extended_radius_km:1000};g.L.circle(KBU,{radius:Math.min(Number(s.extended_radius_km||1000),2000)*1000,color:"#9b8cff",weight:1,fillOpacity:.025,dashArray:"5 6"}).addTo(map);g.L.circle(KBU,{radius:Number(s.regional_radius_km||300)*1000,color:"#e5b34a",weight:1,fillOpacity:.025}).addTo(map);g.L.circle(KBU,{radius:Number(s.local_radius_km||100)*1000,color:"#42b8df",weight:2,fillOpacity:.04}).addTo(map);g.L.marker(KBU).addTo(map).bindPopup("<b>KBU University</b><br>Monitoring centre");
  events.filter(e=>e.monitoring_zone!=="outside").forEach(e=>{const m=g.L.circleMarker([e.latitude,e.longitude],{radius:Math.max(5,Math.min(12,Number(e.magnitude||1)*1.6)),color:e.monitoring_zone==="local"?"#42b8df":e.monitoring_zone==="regional"?"#e5b34a":"#9b8cff",fillOpacity:.8}).addTo(map);m.bindPopup(`<b>${esc(e.place)}</b><br>M ${e.magnitude??"—"}<br>${Number(e.distance_km).toFixed(1)} km from KBU<br>${esc(e.source_code)} · ${esc(fmt(e.occurred_at))}`);});setTimeout(()=>map&&map.invalidateSize(),120);
 }
 function paint(){if(!root)return;const admin=isAdmin(),local=events.filter(e=>e.monitoring_zone==="local").length,regional=events.filter(e=>e.monitoring_zone==="regional").length,extended=events.filter(e=>e.monitoring_zone==="extended").length;
  root.innerHTML=`<section class="eq-wrap"><div class="eq-head"><div><span class="eq-kicker">SMART KBU · CAMPUS SAFETY</span><h3>Earthquake Monitoring</h3><p>Live USGS earthquake reports near KBU · refreshed every 60 seconds</p></div><button class="eq-refresh" type="button" data-eq-refresh>↻ Refresh</button></div>
  <div class="eq-statusline"><span class="eq-live-dot"></span>${loading?"Updating live data…":error?"Connection issue":events.length?"Monitoring data available":"Waiting for first successful sync"}<small>Last successful sync: ${lastSync?esc(fmt(lastSync)):"Not available"}</small></div>
  ${error?`<div class="eq-error">${esc(error)}</div>`:""}
  <div class="eq-sources"><div class="eq-source eq-source-primary"><b>USGS · Official live earthquake feed</b><span class="eq-state eq-${esc(sourceStatus("USGS").connection_status)}">${esc(sourceStatus("USGS").connection_status)}</span><small>${liveAt?"Browser feed updated "+esc(fmt(liveAt)):sourceStatus("USGS").last_success_at?"Server sync updated "+esc(fmt(sourceStatus("USGS").last_success_at)):esc(sourceStatus("USGS").last_error||"Waiting for the first live feed response")} · Auto-refresh every 60 seconds</small><small>Source: United States Geological Survey · Public data, no API key required</small></div></div>
  <div class="eq-zones"><div><i class="eq-dot local"></i><b>${local}</b><small>Local · 0–${radiusLabel(settings&&settings.local_radius_km||100)} km</small></div><div><i class="eq-dot regional"></i><b>${regional}</b><small>Regional · ${radiusLabel(settings&&settings.local_radius_km||100)}–${radiusLabel(settings&&settings.regional_radius_km||300)} km</small></div><div><i class="eq-dot extended"></i><b>${extended}</b><small>Extended · ${radiusLabel(settings&&settings.regional_radius_km||300)}–${radiusLabel(Math.min(Number(settings&&settings.extended_radius_km)||1000,2000))} km</small></div></div>
  <div id="eqMap" class="eq-map"></div><p class="eq-map-note">Zone circles show monitoring distance only. They are not official danger ratings or damage predictions.</p>
  ${notifications.length?`<div class="eq-notifications"><b>Automatic earthquake notifications</b>${notifications.slice(0,5).map(n=>`<div><strong>${esc(n.title)}</strong><small>${esc(n.message)} · ${esc(fmt(n.created_at))}</small></div>`).join("")}</div>`:""}
  <div class="eq-list-head"><b>Recent earthquake reports</b><span>${events.length} events · last 30 days</span></div>${events.length?`<div class="eq-list">${events.filter(e=>e.monitoring_zone!=="outside").map(card).join("")||'<p class="eq-empty">No events currently inside the configured extended monitoring range.</p>'}</div>`:'<p class="eq-empty">No live earthquake records are available yet. The system will not display sample or generated events.</p>'}
  ${selected?(()=>{const e=events.find(x=>x.event_key===selected);return e?`<div class="eq-detail"><button type="button" data-eq-clear aria-label="Close">×</button><b>M ${e.magnitude??"—"} · ${esc(e.place)}</b><p>${esc(zoneLabel(e.monitoring_zone))} · ${Number(e.distance_km).toFixed(1)} km from KBU</p><p>Depth: ${e.depth_km==null?"Not supplied":Number(e.depth_km)+" km"}<br>Time: ${esc(fmt(e.occurred_at))}<br>Source: ${esc(e.source_code)}</p>${e.source_url?`<a href="${esc(e.source_url)}" target="_blank" rel="noopener">Open original source ↗</a>`:""}</div>`:""})():""}
  ${admin?adminPanel():""}<div class="eq-safety"><b>Important safety note</b><p>USGS reports are updated as information is received and may be delayed or revised. This feed is not an earthquake early-warning system and cannot predict earthquakes. Distance and magnitude alone cannot determine whether KBU will be damaged. Follow verified instructions from Thai authorities and authorized KBU personnel. During shaking: Drop, Cover, and Hold On.</p><p>Automatic notifications do not issue evacuation orders.</p></div></section>`;
  mapInit();
 }
 function adminPanel(){const s=settings||{};return `<section class="eq-admin"><div class="eq-list-head"><b>Administrator settings</b><span>ADMIN ONLY</span></div><form id="eqSettings"><label class="eq-toggle"><input name="enabled" type="checkbox" ${s.auto_alert_enabled?"checked":""}> Enable automatic notifications</label><div class="eq-setting-grid"><label>Local zone radius (km)<input name="local" type="number" min="1" max="299" value="${Number(s.local_radius_km||100)}"></label><label>Regional zone radius (km)<input name="regional" type="number" min="2" max="999" value="${Number(s.regional_radius_km||300)}"></label><label>Extended zone radius (km · maximum 2,000)<input name="extended" type="number" min="3" max="2000" value="${Math.min(Number(s.extended_radius_km||1000),2000)}"></label><label>Local minimum magnitude<input name="mlocal" type="number" min="0" max="10" step="0.1" placeholder="Not set" value="${s.local_min_magnitude??""}"></label><label>Regional minimum magnitude<input name="mregional" type="number" min="0" max="10" step="0.1" placeholder="Not set" value="${s.regional_min_magnitude??""}"></label><label>Extended minimum magnitude<input name="mextended" type="number" min="0" max="10" step="0.1" placeholder="Not set" value="${s.extended_min_magnitude??""}"></label></div><p class="eq-hint">Automatic notifications are disabled by default. Enable them only after administrators agree on thresholds. A zone is a distance range, not a hazard rating.</p><button type="submit" class="eq-save">Save monitoring settings</button><span id="eqSaveStatus" role="status"></span></form></section>`}
 function onClick(e){const b=e.target.closest("[data-eq-refresh],[data-eq-select],[data-eq-clear]");if(!b)return;if(b.hasAttribute("data-eq-refresh")){load();return}if(b.hasAttribute("data-eq-select")){selected=b.getAttribute("data-eq-select");paint();return}selected=null;paint()}
 async function onSubmit(e){if(e.target.id!=="eqSettings"||!isAdmin())return;e.preventDefault();const f=e.target,fd=new FormData(f),status=f.querySelector("#eqSaveStatus"),c=db();if(!c)return;const local=Number(fd.get("local")),regional=Number(fd.get("regional")),extended=Number(fd.get("extended"));if(!(local>0&&regional>local&&extended>regional&&extended<=2000)){status.textContent="Use increasing zone distances; extended radius must not exceed 2,000 km.";return}const val=x=>x===""?null:Number(x);const payload={local_radius_km:local,regional_radius_km:regional,extended_radius_km:extended,auto_alert_enabled:fd.get("enabled")==="on",local_min_magnitude:val(fd.get("mlocal")),regional_min_magnitude:val(fd.get("mregional")),extended_min_magnitude:val(fd.get("mextended")),updated_at:new Date().toISOString()};const {error:err}=await c.from("earthquake_settings").update(payload).eq("id",true);status.textContent=err?"Save failed: "+err.message:"Settings saved.";if(!err)load();}
 function render(node){root=node;subscribe();paint();load();if(timer)clearInterval(timer);timer=setInterval(()=>{if(root&&root.isConnected)load(true)},REFRESH_MS);}
 function destroy(){if(timer){clearInterval(timer);timer=null}if(channel&&db())db().removeChannel(channel);channel=null;if(map){map.remove();map=null}}
 document.addEventListener("click",e=>{if(root&&root.contains(e.target))onClick(e)});document.addEventListener("submit",onSubmit);
 NS.earthquake={render,refresh:load,destroy};
})(window);
