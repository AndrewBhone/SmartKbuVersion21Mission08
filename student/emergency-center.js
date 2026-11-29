/* SMART KBU Emergency Center v2
   Shared Supabase storage + Realtime. Browser storage is not used as the data source. */
(function (g) {
  "use strict";
  var NS = g.KBUStudent = g.KBUStudent || {};
  var TABLE = "emergency_alerts";
  var TYPES = {
    flood: { label: "Flood", icon: "🌊", color: "blue", guidance: "Follow verified campus announcements. Avoid affected low-lying areas and do not enter floodwater. Use only routes and assembly points confirmed by university staff." },
    fire: { label: "Fire", icon: "🔥", color: "red", guidance: "Follow the building's posted fire plan and instructions from emergency personnel. Use designated exits; do not use elevators during a fire evacuation. Move to the official assembly area." },
    earthquake: { label: "Earthquake", icon: "🌏", color: "amber", guidance: "During shaking, follow recognized protective guidance: Drop, Cover, and Hold On. When shaking stops, follow official instructions and use designated evacuation routes if told to evacuate." },
    general: { label: "Campus emergency", icon: "🚨", color: "purple", guidance: "Read the latest verified instructions and follow directions from authorized university personnel. Contact official emergency services when needed." }
  };
  var root = null, alerts = [], channel = null, loading = false, lastError = "";
  function client() { return g.SMARTKBUSupa || null; }
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]; }); }
  function valid(a) { return a && typeof a.id === "string" && TYPES[a.type] && typeof a.title === "string" && typeof a.status === "string"; }
  function fromRow(r) { return { id:r.id, type:r.type, title:r.title, locationId:r.location_id || "", locationName:r.location_name || "Campus location not specified", severity:r.severity || "warning", details:r.details || "", status:r.status, createdAt:r.created_at, updatedAt:r.updated_at, source:r.source || "Admin manual" }; }
  function toRow(a) { return { id:a.id, type:a.type, title:a.title, location_id:a.locationId || null, location_name:a.locationName, severity:a.severity, details:a.details, status:a.status, source:a.source, created_at:a.createdAt, updated_at:a.updatedAt }; }
  function isAdmin() { try { return g.localStorage.getItem("smartkbu.loginRole.v1") === "admin"; } catch (_) { return false; } }
  function locations() {
    var out = [], seen = {};
    try { (NS.services && NS.services.directory ? NS.services.directory() : []).forEach(function (p) { if (p && p.floor === 0 && p.id && !seen[p.id]) { seen[p.id] = true; out.push({ id:p.id, name:p.building || p.name }); } }); } catch (_) {}
    return out.sort(function (a,b) { return a.name.localeCompare(b.name); });
  }
  function dateLabel(v) { try { return new Date(v).toLocaleString([], { dateStyle:"medium", timeStyle:"short" }); } catch (_) { return v; } }
  function active(a) { return a.filter(function (x) { return x.status === "active"; }); }
  function list() { return alerts.slice(); }
  async function refresh() {
    var db = client();
    if (!db) { lastError = "Supabase connection is unavailable."; paint(); return false; }
    loading = true;
    var result = await db.from(TABLE).select("*").order("created_at", { ascending:false }).limit(100);
    loading = false;
    if (result.error) { console.error("Emergency alerts load failed:", result.error); lastError = "Could not load shared alerts. Check the emergency_alerts SQL setup and Supabase permissions."; paint(); return false; }
    alerts = (result.data || []).map(fromRow).filter(valid); lastError = ""; paint(); return true;
  }
  function subscribe() {
    var db = client(); if (!db || channel) return;
    channel = db.channel("smartkbu-emergency-alerts")
      .on("postgres_changes", { event:"*", schema:"public", table:TABLE }, function () { refresh(); })
      .subscribe(function (status) { if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") { lastError = "Live updates disconnected. The page will still load alerts when reopened."; paint(); } });
  }
  async function add(data) {
    if (!isAdmin()) return { ok:false, message:"Administrator login required." };
    var type = TYPES[data.type], title = String(data.title || "").trim().slice(0, 90);
    if (!type || !title) return { ok:false, message:"Choose an emergency type and enter a short title." };
    var item = { id:"em-" + Date.now().toString(36) + Math.random().toString(36).slice(2,6), type:data.type, title:title,
      locationId:String(data.locationId || "").slice(0,50), locationName:String(data.locationName || "Campus location not specified").slice(0,100),
      severity:["info","warning","critical"].indexOf(data.severity) >= 0 ? data.severity : "warning", details:String(data.details || "").trim().slice(0,500),
      status:"active", createdAt:new Date().toISOString(), updatedAt:new Date().toISOString(), source:String(data.source || "Admin manual").slice(0,80) };
    var db = client(); if (!db) return { ok:false, message:"Supabase connection is unavailable." };
    var sessionResult = await db.auth.getSession();
    if (sessionResult.error || !sessionResult.data.session) return { ok:false, message:"Please sign in again with the administrator account." };
    var result = await db.from(TABLE).insert(toRow(item)).select().single();
    if (result.error) { console.error("Emergency alert publish failed:", result.error); return { ok:false, message:result.error.code === "42501" ? "Permission denied: this account is not an authorized admin." : "Could not publish. Check that the emergency_alerts SQL setup has been run." }; }
    var saved = fromRow(result.data); alerts.unshift(saved); paint(); return { ok:true, alert:saved };
  }
  async function update(id, status) {
    if (!isAdmin() || ["active","resolved","cancelled"].indexOf(status) < 0) return false;
    var db = client(); if (!db) return false;
    var result = await db.from(TABLE).update({ status:status, updated_at:new Date().toISOString() }).eq("id", id).select().single();
    if (result.error) { console.error("Emergency alert update failed:", result.error); return false; }
    var item = fromRow(result.data), i = alerts.findIndex(function (x) { return x.id === id; });
    if (i >= 0) alerts[i] = item; else alerts.unshift(item); paint(); return true;
  }
  function render(node) { root = node; subscribe(); paint(); refresh(); }
  function paint() {
    var node = root; if (!node) return;
    var admin = isAdmin(), listNow = list(), live = active(listNow), locs = locations();
    var options = '<option value="">Campus-wide / location not specified</option>' + locs.map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.name) + '</option>'; }).join("");
    node.innerHTML = '<div class="em-hero"><div><span class="sk-kicker">CAMPUS SAFETY · CONTROL CENTER</span><h3>Emergency Alert Center</h3><p>One place for verified campus emergency updates.</p></div><div class="em-live"><i></i>' + live.length + ' active</div></div>' +
      '<div class="em-notice" role="note"><b>' + (lastError ? 'CONNECTION NOTICE' : 'LIVE SHARED ALERTS') + '</b><span>' + esc(lastError || (admin ? 'Administrator view: publish and manage campus alerts. Published alerts are shared with student devices through Supabase Realtime.' : 'Student view: active campus alerts published by authorized administrators appear here automatically.')) + '</span></div>' +
      '<div class="em-stats"><div><b>' + live.length + '</b><span>Active alerts</span></div><div><b>' + listNow.filter(function(x){return x.status==="resolved";}).length + '</b><span>Resolved</span></div><div><b>4</b><span>Alert categories</span></div></div>' +
      '<section class="em-section"><div class="em-section-head"><div><span class="sk-kicker">STUDENT VIEW</span><h4>Current campus alerts</h4></div><span class="em-count">' + live.length + ' active</span></div>' +
      (live.length ? '<div class="em-alert-list">' + live.map(function(x){ return alertCard(x, admin); }).join("") + '</div>' : '<div class="em-empty"><span>✓</span><b>' + (loading ? 'Loading campus alerts…' : 'No active campus alerts') + '</b><small>New administrator announcements will appear here.</small></div>') + '</section>' +
      (admin ? '<section class="em-section em-admin"><div class="em-section-head"><div><span class="sk-kicker">ADMIN CONTROL CONSOLE</span><h4>Create an emergency alert</h4></div><span class="em-admin-tag">ADMIN ONLY</span></div>' +
      '<form id="emCreateForm" class="em-form"><label>Emergency type<select name="type" required><option value="flood">🌊 Flood</option><option value="fire">🔥 Fire</option><option value="earthquake">🌏 Earthquake</option><option value="general">🚨 General campus emergency</option></select></label>' +
      '<label>Alert title<input name="title" maxlength="90" placeholder="e.g. Temporary campus access warning" required></label>' +
      '<label>Campus location<select name="locationId">' + options + '</select></label>' +
      '<label>Severity<select name="severity"><option value="info">Information</option><option value="warning" selected>Warning</option><option value="critical">Critical</option></select></label>' +
      '<label class="em-wide">Official instructions / details<textarea name="details" rows="3" maxlength="500" placeholder="Enter only confirmed information and instructions approved by campus personnel."></textarea></label>' +
      '<div class="em-form-foot"><small>Publishing saves this alert to the shared campus database and sends it to connected student views.</small><div class="em-form-buttons"><button type="submit">Publish campus alert ↗</button><button type="button" id="emSimulateAuto">Simulate auto trigger</button></div></div><p id="emFormStatus" class="em-form-status" role="status"></p></form></section>' +
      '<section class="em-section"><div class="em-section-head"><div><span class="sk-kicker">ALERT LOG</span><h4>Recent announcements</h4></div><span class="em-count">' + listNow.length + ' recorded</span></div>' +
      (listNow.length ? '<div class="em-history">' + listNow.slice(0,20).map(historyCard).join("") + '</div>' : '<p class="em-muted">No alerts have been created yet.</p>') + '</section>' : '') +
      '<section class="em-safety"><b>Emergency information</b><p>Use official KBU emergency contacts, approved evacuation maps, and designated assembly points. Those details must be verified by the university before deployment; this prototype does not invent them.</p><p>Automatic sensor integration is a future interface only. Sensor readings must be validated and reviewed under an approved university emergency procedure before they can trigger public alerts.</p></section>';
    node.querySelectorAll("[data-em-action]").forEach(function (b) { b.addEventListener("click", onAction); });
    var form = node.querySelector("#emCreateForm"); if (form) form.addEventListener("submit", onSubmit);
    var simulate = node.querySelector("#emSimulateAuto"); if (simulate) simulate.addEventListener("click", simulateAuto);
    // Add the live earthquake monitor inside the existing Emergency Center.
    if (NS.earthquake && typeof NS.earthquake.render === "function") {
      var eqRoot = node.querySelector("#smartKbuEarthquakeMount");
      if (!eqRoot) { eqRoot = document.createElement("div"); eqRoot.id = "smartKbuEarthquakeMount"; node.appendChild(eqRoot); }
      NS.earthquake.render(eqRoot);
    }
  }
  function alertCard(x, admin) {
    var t = TYPES[x.type];
    return '<article class="em-alert em-' + t.color + '"><div class="em-alert-icon">' + t.icon + '</div><div class="em-alert-body"><div class="em-alert-top"><b>' + esc(t.label) + '</b><span class="em-severity em-sev-' + esc(x.severity) + '">' + esc(x.severity) + '</span><span class="em-status">ACTIVE</span></div><h5>' + esc(x.title) + '</h5><small>' + esc(x.locationName) + ' · ' + esc(dateLabel(x.createdAt)) + ' · ' + esc(x.source || "Admin manual") + '</small><p>' + esc(x.details || t.guidance) + '</p><div class="em-actions">' + (x.locationId ? '<button type="button" data-em-action="map" data-id="' + esc(x.locationId) + '">Show on 3D campus</button>' : '') + (admin ? '<button type="button" data-em-action="resolve" data-id="' + esc(x.id) + '">Mark resolved</button>' : '') + '</div></div></article> ';
  }
  function historyCard(x) { var t=TYPES[x.type]; return '<div class="em-history-row"><span>' + t.icon + '</span><div><b>' + esc(x.title) + '</b><small>' + esc(t.label) + ' · ' + esc(x.locationName) + ' · ' + esc(dateLabel(x.createdAt)) + ' · ' + esc(x.source || "Admin manual") + '</small></div><em class="em-h-' + esc(x.status) + '">' + esc(x.status) + '</em>' + (x.status === "active" ? '<button type="button" data-em-action="resolve" data-id="' + esc(x.id) + '">Resolve</button>' : '') + '</div>'; }
  function onAction(e) {
    var b=e.currentTarget, action=b.getAttribute("data-em-action"), id=b.getAttribute("data-id");
    if (action === "resolve") { if (!isAdmin()) return; b.disabled=true; update(id,"resolved").then(function(ok){ if(!ok){b.disabled=false;b.textContent="Could not resolve";} }); }
    if (action === "map") { var known = locations().some(function (p) { return p.id === id; }); var ok = known && NS.services && typeof NS.services.navigate === "function" && NS.services.navigate(id,0); if (!ok) { b.textContent="3D destination unavailable"; b.disabled=true; } }
  }
  function formData() {
    var f=root && root.querySelector("#emCreateForm"); if(!f) return null;
    var fd=new FormData(f), id=fd.get("locationId"), loc=locations().find(function(x){return x.id===id;});
    return { type:fd.get("type"), title:fd.get("title"), locationId:id, locationName:loc?loc.name:"Campus-wide / location not specified", severity:fd.get("severity"), details:fd.get("details") };
  }
  async function publish(data) {
    var status=root && root.querySelector("#emFormStatus"), buttons=root && root.querySelectorAll('#emCreateForm button');
    if(buttons) buttons.forEach(function(b){b.disabled=true;});
    var result=await add(data);
    if(buttons) buttons.forEach(function(b){b.disabled=false;});
    if(status) status.textContent=result.ok ? "Published successfully. Student devices will receive this alert." : result.message;
    if(result.ok && root) { await refresh(); }
  }
  function onSubmit(e) { if (!isAdmin()) return; e.preventDefault(); var data=formData(); if(data) publish(Object.assign({},data,{source:"Admin manual"})); }
  function simulateAuto() { if (!isAdmin()) return; var data=formData(); if(!data) return; data.title=String(data.title || "Simulated "+TYPES[data.type].label+" sensor alert").trim(); data.details="SIMULATION ONLY: An administrator triggered the automatic-alert demonstration workflow. No real sensor reading or emergency detection occurred."; data.source="Simulated auto trigger (admin demo)"; publish(data); }
  NS.emergency = { render:render, list:list, create:add, update:update, refresh:refresh, types:TYPES, integration:{ sensorAdapterReady:true, connected:false, note:"No sensors connected. Integrate only approved, authenticated university sources." } };
})(window);
