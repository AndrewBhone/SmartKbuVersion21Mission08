/* SMART KBU · Smart Services v2 — quality-focused upgrade
   Builds on the existing campus PL directory, go() camera navigation and
   KBUStudent timetable modules. No 3D scene, GLB, geometry or core portal code
   is modified. The assistant is deliberately local and source-grounded. */
(function (g) {
  "use strict";
  var NS = g.KBUStudent = g.KBUStudent || {};
  var doc = document, root = null, activeTab = "find", timer = null;
  var searchState = { query: "", category: "all", favoritesOnly: false };
  var chatHistory = [];
  var FAVORITES_KEY = "smartkbu.favoritePlaces.v1";
  var CATEGORIES = [
    ["all", "All places"], ["academic", "Academic"], ["food", "Food"],
    ["sports", "Sports"], ["transport", "Transport"], ["residential", "Residential"], ["landmark", "Landmarks"]
  ];
  var CATEGORY_KEYS = {
    academic: ["b1", "b2", "b3", "civ", "ap1", "ap2"],
    sports: ["fi", "ft", "tn", "bk", "tkd"],
    transport: ["stopG", "stop3", "stop2"],
    residential: ["dA", "dB", "dC", "dD", "dE"],
    landmark: ["gd", "pool", "plane", "hall"]
  };
  var SYNONYMS = {
    "food": ["canteen", "cafeteria", "eat", "meal", "restaurant"],
    "canteen": ["food", "cafeteria", "eat", "meal"],
    "computer": ["computer floor", "computer lab", "lab", "building 2"],
    "bus": ["shuttle", "transport", "stop"],
    "shuttle": ["bus", "transport", "stop"],
    "dorm": ["dormitory", "residence", "accommodation"],
    "football": ["soccer", "sports field"],
    "soccer": ["football", "sports field"],
    "basketball": ["sports", "court"],
    "toilet": ["restroom", "washroom", "bathroom"],
    "restroom": ["toilet", "washroom", "bathroom"],
    "atm": ["cash machine", "bank"],
    "lift": ["elevator"], "elevator": ["lift"],
    "apdi": ["aircraft", "hangar"]
  };
  var STOP_WORDS = { where:1, is:1, the:1, a:1, an:1, at:1, in:1, on:1, of:1, to:1, me:1, please:1, find:1, show:1, take:1, get:1, can:1, you:1, tell:1, about:1, campus:1, kbu:1 };

  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]; }); }
  function normalise(v) { return String(v == null ? "" : v).toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim(); }
  function tokens(v) { return normalise(v).split(" ").filter(function (w) { return w.length > 1 && !STOP_WORDS[w]; }); }
  function places() { try { return typeof PL !== "undefined" ? PL : {}; } catch (e) { return {}; } }
  function readFavorites() {
    try { var v = JSON.parse(g.localStorage.getItem(FAVORITES_KEY) || "[]"); return Array.isArray(v) ? v.filter(function (x) { return typeof x === "string"; }) : []; }
    catch (e) { return []; }
  }
  function writeFavorites(ids) { try { g.localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids)); } catch (e) { /* private browsing / storage disabled */ } }
  function favoriteKey(place) { return place.id + ":" + (+place.floor || 0); }
  function isFavorite(key) { return readFavorites().indexOf(key) >= 0; }
  function toggleFavorite(key) {
    var ids = readFavorites(), at = ids.indexOf(key);
    if (at >= 0) ids.splice(at, 1); else ids.push(key);
    writeFavorites(ids); return at < 0;
  }
  function navigate(id, floor) {
    try {
      if (typeof go !== "function" || typeof RECS === "undefined" || !RECS[id]) return false;
      go(id, floor || 0);
      if (typeof ctl !== "undefined") { ctl.autoRotate = false; var orbit = doc.getElementById("bTour"); if (orbit) orbit.classList.remove("on"); }
      return true;
    } catch (e) { console.warn("[SMART KBU] Campus navigation unavailable", e); return false; }
  }
  function categoryFor(id, label) {
    var n = normalise(label);
    /* A building keeps its primary category; its floor facilities get their own. */
    for (var c in CATEGORY_KEYS) if (CATEGORY_KEYS[c].indexOf(id) >= 0) return c;
    if (/canteen|food|eat|cafeteria|meal/.test(n)) return "food";
    if (/swim|bowling|badminton|basketball|football|tennis|taekwondo|sport|court/.test(n)) return "sports";
    return "landmark";
  }
  function directory() {
    var p = places(), out = [];
    Object.keys(p).forEach(function (id) {
      var item = p[id] || {}, base = { id:id, floor:0, building:item.n || id, icon:item.ic || "📍", name:item.n || id,
        category:categoryFor(id, (item.n || "") + " " + (item.c || "")), detail:item.c || "Campus location",
        description:item.d || "Campus location details are not available.", aliases:item.t || "" };
      out.push(base);
      Object.keys(item.f || {}).forEach(function (floor) {
        (item.f[floor] || []).forEach(function (facility) {
          out.push({ id:id, floor:+floor, building:item.n || id, icon:item.ic || "📍", name:facility,
            category:categoryFor("", facility), detail:(item.n || id) + " · Floor " + floor,
            description:facility + " is listed on Floor " + floor + " of " + (item.n || id) + ".", aliases:item.t || "" });
        });
      });
    });
    return out;
  }
  function getStudentContext() {
    try {
      var s = NS.auth && NS.auth.getSession(), p = s && NS.profiles.resolve(s), tt = p && NS.timetableData.get(p.timetableKey);
      if (!p || !tt) return null;
      return { profile:p, timetable:tt };
    } catch (e) { return null; }
  }
  function currentNext() {
    var c = getStudentContext();
    if (!c || !NS.engine) return null;
    var up = NS.engine.upcoming(c.timetable), info = up.current || up.next;
    return info ? { context:c, info:info, current:!!up.current, upcoming:up } : null;
  }
  function shell() {
    if (root) return;
    root = doc.createElement("div"); root.id = "skHub"; root.className = "sk-overlay"; root.hidden = true;
    root.innerHTML = '<section class="sk-panel gl" role="dialog" aria-modal="true" aria-labelledby="skTitle" tabindex="-1">' +
      '<header class="sk-head"><div><div class="sk-eyebrow">SMART KBU · STUDENT SERVICES</div><h2 id="skTitle">Smart Campus Hub</h2><p>One connected place for your campus day.</p></div><button class="btn sk-close" type="button" data-sk="close" aria-label="Close">✕</button></header>' +
      '<nav class="sk-tabs" aria-label="Smart services" role="tablist">' +
      '<button type="button" role="tab" data-tab="find" aria-controls="skContent"><svg class="sk-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span>Campus Finder</span></button>' +
      '<button type="button" role="tab" data-tab="ask" aria-controls="skContent"><svg class="sk-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/></svg><span>Smart Assistant</span></button>' +
      '<button type="button" role="tab" data-tab="day" aria-controls="skContent"><svg class="sk-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span>My Day</span></button>' +
      '<button type="button" role="tab" data-tab="emergency" aria-controls="skContent"><svg class="sk-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 10v4M12 17.2h.01"/></svg><span>Emergency</span></button></nav>' +
      '<div class="sk-content" id="skContent" role="tabpanel" aria-live="polite"></div>' +
      '<footer class="sk-foot"><span>Uses campus and timetable information included in this prototype.</span><span>SMART KBU</span></footer></section>';
    doc.body.appendChild(root);
    root.addEventListener("click", onClick);
    root.addEventListener("input", onInput);
    root.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); close(); }
      if (e.key === "Tab" && !root.hidden) trapFocus(e);
      if (e.key === "Enter" && e.target.id === "skSearch") { var first = root.querySelector("[data-place]"); if (first) first.click(); }
    });
    root.addEventListener("mousedown", function (e) { if (e.target === root) close(); });
  }
  function trapFocus(e) {
    var nodes = root.querySelectorAll('button:not([disabled]),input:not([disabled]),[tabindex="0"]');
    if (!nodes.length) return;
    var first = nodes[0], last = nodes[nodes.length - 1];
    if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function open(tab) {
    shell(); activeTab = tab || "find"; root.hidden = false; render();
    if (timer) clearInterval(timer);
    timer = setInterval(function () { if (!root.hidden) { if (activeTab === "day") renderDay(); } }, 15000);
    var focus = root.querySelector(activeTab === "find" ? "#skSearch" : activeTab === "ask" ? "#skQuestion" : "[data-sk=portal]");
    if (!focus) focus = root.querySelector("[data-tab].on");
    if (focus) setTimeout(function () { focus.focus(); }, 30);
  }
  function close() { if (!root) return; root.hidden = true; if (timer) { clearInterval(timer); timer = null; } var b = doc.getElementById("bSmartHub"); if (b) b.focus(); }
  function render() {
    root.querySelectorAll("[data-tab]").forEach(function (b) {
      var on = b.getAttribute("data-tab") === activeTab;
      b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false"); b.setAttribute("tabindex", on ? "0" : "-1");
    });
    if (activeTab === "find") renderFind(searchState.query, searchState.category, searchState.favoritesOnly);
    else if (activeTab === "ask") renderAsk(); else if (activeTab === "emergency") { if (NS.emergency) NS.emergency.render(root.querySelector("#skContent")); else root.querySelector("#skContent").innerHTML = "<p>Emergency Center is loading. Please try again.</p>"; } else renderDay();
    if (activeTab !== "emergency" && NS.emergency && typeof NS.emergency.list === "function") {
      var liveAlerts = NS.emergency.list().filter(function (a) { return a.status === "active"; });
      if (liveAlerts.length) root.querySelector("#skContent").insertAdjacentHTML("afterbegin", '<button type="button" class="sk-emergency-banner" data-tab="emergency"><span>🚨</span><span><b>' + liveAlerts.length + ' active campus alert' + (liveAlerts.length === 1 ? '' : 's') + '</b><small>Open Emergency Center for verified instructions</small></span><span>View ↗</span></button>');
    }
  }
  function resultCard(x) {
    var favKey = favoriteKey(x), fav = isFavorite(favKey);
    return '<article class="sk-result"><div class="sk-result-icon">' + esc(x.icon) + '</div><div class="sk-result-main"><b>' + esc(x.name) + '</b><small>' + esc(x.detail) + '</small><p>' + esc(x.description) + '</p></div><div class="sk-result-actions"><button type="button" class="sk-fav' + (fav ? ' on' : '') + '" data-fav="' + esc(favKey) + '" aria-label="' + (fav ? 'Remove from' : 'Add to') + ' favourites" aria-pressed="' + fav + '">' + (fav ? '★' : '☆') + '</button><button type="button" class="sk-go" data-place="' + esc(x.id) + '" data-floor="' + esc(x.floor) + '">Show on 3D map ↗</button></div></article>';
  }
  function scorePlace(x, query) {
    var q = normalise(query), qWords = tokens(query), hay = normalise([x.name,x.detail,x.description,x.category,x.aliases,x.building].join(" "));
    if (!q) return 1;
    if (hay.indexOf(q) >= 0) return 100 + q.length;
    var score = 0;
    qWords.forEach(function (w) {
      if (hay.indexOf(w) >= 0) score += w.length > 5 ? 4 : 2;
      (SYNONYMS[w] || []).forEach(function (syn) { if (hay.indexOf(normalise(syn)) >= 0) score += 2; });
    });
    return score;
  }
  function renderFind(query, category, favoritesOnly) {
    var content = root.querySelector("#skContent"), cat = category || "all", favOnly = !!favoritesOnly;
    var all = directory(), favCount = readFavorites().length;
    var items = all.map(function (x) { return { place:x, score:scorePlace(x, query) }; }).filter(function (v) {
      return (cat === "all" || v.place.category === cat) && (!favOnly || isFavorite(favoriteKey(v.place))) && v.score > 0;
    }).sort(function (a,b) { return b.score-a.score || a.place.name.localeCompare(b.place.name); }).slice(0, 50).map(function (v) { return v.place; });
    content.innerHTML = '<div class="sk-intro"><div><span class="sk-kicker">CAMPUS DIRECTORY</span><h3>Find your next destination</h3><p>Search buildings and facilities recorded in the current 3D campus data.</p></div><div class="sk-stat"><b>' + all.length + '</b><small>listed destinations</small></div></div>' +
      '<label class="sk-search-wrap"><span aria-hidden="true"><svg class="sk-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></span><input id="skSearch" type="search" placeholder="Search a building, facility or keyword…" value="' + esc(query || "") + '" autocomplete="off" aria-label="Search campus places"></label>' +
      '<div class="sk-filter-row"><div class="sk-cats">' + CATEGORIES.map(function (c) { return '<button type="button" data-cat="' + c[0] + '" class="' + (cat === c[0] ? "on" : "") + '">' + c[1] + '</button>'; }).join("") + '</div><button type="button" class="sk-fav-filter' + (favOnly ? ' on' : '') + '" data-fav-filter="1" aria-pressed="' + favOnly + '">★ Saved (' + favCount + ')</button></div>' +
      '<div class="sk-result-count">' + items.length + ' matching ' + (items.length === 1 ? 'destination' : 'destinations') + (favOnly ? ' · saved places' : '') + '</div>' +
      '<div class="sk-results" id="skResults">' + (items.length ? items.map(resultCard).join("") : '<div class="sk-empty"><b>' + (favOnly ? 'No saved places yet' : 'No matching location found') + '</b><span>' + (favOnly ? 'Use the star on a place to save it here.' : 'Try a shorter search or another category. The directory only includes verified project entries.') + '</span></div>') + '</div>';
  }
  function renderAsk() {
    var content = root.querySelector("#skContent");
    var messages = chatHistory.length ? chatHistory.map(function (m) { return messageHtml(m.question,m.answer); }).join("") : '<div class="sk-bubble sk-bot"><b>SMART KBU GUIDE</b><p>Hello! Ask me about campus buildings, listed facilities, shuttle stops, or your demo timetable. I can also show a matching destination on the 3D map.</p></div>';
    content.innerHTML = '<div class="sk-intro"><div><span class="sk-kicker">CAMPUS GUIDE</span><h3>How can I help you today?</h3><p>Answers are based on information available inside this project.</p></div><div class="sk-ai-mark">✦</div></div>' +
      '<div class="sk-chat" id="skChat" aria-live="polite" aria-label="Assistant conversation">' + messages + '</div>' +
      '<div class="sk-prompts"><button type="button" data-prompt="Where is the canteen?">Find the canteen</button><button type="button" data-prompt="Where is the computer floor?">Computer floor</button><button type="button" data-prompt="What is my next class?">My next class</button><button type="button" data-prompt="Where does the shuttle stop?">Shuttle stops</button></div>' +
      '<form class="sk-ask-form" id="skAskForm"><input id="skQuestion" name="question" placeholder="Ask a campus question…" autocomplete="off" maxlength="180" required aria-label="Ask the SMART KBU assistant"><button type="submit">Ask ✦</button></form>' +
      '<p class="sk-disclaimer">Local campus guide prototype · Not a cloud AI service or live KBU system. It will tell you when the project data does not contain an answer.</p>';
    var chat = content.querySelector("#skChat"); if (chat) chat.scrollTop = chat.scrollHeight;
  }
  function messageHtml(question, answer) {
    return '<div class="sk-bubble sk-user"><p>' + esc(question) + '</p></div><div class="sk-bubble sk-bot"><b>SMART KBU GUIDE</b><p>' + esc(answer.text) + '</p>' +
      (answer.place ? '<button type="button" class="sk-inline-go" data-place="' + esc(answer.place.id) + '" data-floor="' + esc(answer.place.floor) + '">Show ' + esc(answer.place.name || 'destination') + ' on 3D map ↗</button>' : '') +
      (answer.action === "portal" ? '<button type="button" class="sk-inline-go" data-sk="portal">Open Student Portal</button>' : '') +
      (answer.suggestions && answer.suggestions.length ? '<div class="sk-suggestions">' + answer.suggestions.map(function (p) { return '<button type="button" data-place="' + esc(p.id) + '" data-floor="' + esc(p.floor) + '">' + esc(p.name) + ' ↗</button>'; }).join("") + '</div>' : '') + '</div>';
  }
  function answerForClass(q) {
    var c = getStudentContext();
    if (!c) return { text:"Please sign in through the Student Portal first. The current login and timetable are demonstration data, not verified KBU student records.", action:"portal" };
    var today = NS.engine.today(c.timetable), up = NS.engine.upcoming(c.timetable), phrase = normalise(q);
    if (/week|weekly/.test(phrase)) {
      var week = NS.engine.week(c.timetable), total = week.reduce(function (n,d) { return n+d.sessions.length; },0);
      return { text:"Your included sample timetable contains " + total + " classes across the Monday–Saturday week. Open the Student Portal and choose Weekly timetable to see the full schedule. This is sample data, not a live university timetable." };
    }
    if (/today|today.?s|classes today/.test(phrase)) {
      if (!today.sessions.length) return { text:"There are no classes listed for today in the included sample timetable." };
      return { text:"Today you have " + today.sessions.length + " listed " + (today.sessions.length === 1 ? "class" : "classes") + ": " + today.sessions.map(function (s) { return s.courseCode + " (" + s.start + "–" + s.end + ")"; }).join(", ") + ". Open My Day or the Student Portal for details." };
    }
    var info = up.current || up.next;
    if (!info) return { text:"I couldn't find an upcoming class in the included sample timetable." };
    var s = info.session, L = s.location;
    var when = up.current ? "It is currently in progress and ends in " + NS.engine.fmtDur(up.current.minutesLeft) + "." : NS.engine.whenLabel(info) + ".";
    return { text:(up.current ? "Your current class is " : "Your next class is ") + s.courseCode + " — " + s.courseName + ". " + s.dayShort + ", " + s.timeLabel + ". " + (L.ok ? "Building " + L.buildingNo + ", Floor " + L.floor + ", Room " + L.roomNo + "." : "The room location needs verification.") + " " + when + " This is the sample timetable included in the prototype.", place:L.ok ? { id:L.buildingId, floor:L.floor, name:"Building " + L.buildingNo } : null };
  }
  function findPlacesForQuestion(q) {
    var query = normalise(q), cleaned = query.replace(/\b(where|is|are|the|a|an|at|in|on|of|to|me|please|find|show|take|how|do|i|get|can|you|tell|located|location|campus|kbu)\b/g, " ").replace(/\s+/g," ").trim();
    var expanded = cleaned;
    tokens(cleaned).forEach(function (w) { (SYNONYMS[w] || []).forEach(function (s) { expanded += " " + s; }); });
    var data = directory(), ranked = data.map(function (x) {
      var hay = normalise([x.name,x.detail,x.description,x.aliases,x.building].join(" ")), score = 0;
      tokens(expanded).forEach(function (w) { if (hay.indexOf(w) >= 0) score += w.length > 5 ? 4 : 2; });
      if (hay.indexOf(cleaned) >= 0 && cleaned.length > 2) score += 12;
      if (normalise(x.name) === cleaned) score += 20;
      return { place:x, score:score };
    }).filter(function (x) { return x.score > 0; }).sort(function (a,b) { return b.score-a.score; });
    if (!ranked.length) return [];
    var top = ranked[0].score;
    return ranked.filter(function (x) { return x.score >= Math.max(3,top-2); }).slice(0,3).map(function (x) { return x.place; });
  }
  function assistantAnswer(question) {
    var q = String(question || "").trim(), n = normalise(q);
    if (/^(hi|hello|hey|good morning|good afternoon|good evening)$/.test(n)) return { text:"Hello! I can help with campus locations, listed facilities, shuttle stops and your included sample timetable. What would you like to find?" };
    if (/\b(thank you|thanks)\b/.test(n)) return { text:"You're welcome! Ask me whenever you need help finding a campus destination." };
    if (/\b(help|what can you do|capabilities)\b/.test(n)) return { text:"I can search the current campus directory, explain listed building/facility information, show known destinations on the 3D map, and read the signed-in demo timetable. I cannot access live KBU systems or invent missing facility information." };
    if (/\b(next class|my class|class next|timetable|schedule|weekly timetable|today.?s classes|classes today)\b/.test(n)) return answerForClass(q);
    if (/\b(shuttle|bus stop|shuttle stop|bus route)\b/.test(n)) {
      var stops = directory().filter(function (x) { return x.category === "transport" && x.floor === 0; });
      return { text:"The campus model lists these shuttle points: " + stops.map(function (x) { return x.name; }).join("; ") + ". The shuttle animation is illustrative, not live bus tracking.", suggestions:stops };
    }
    if (/\b(library|atm|toilet|restroom|washroom|bathroom|clinic|hospital|security office|parking|lift|elevator|wheelchair|accessible entrance)\b/.test(n)) {
      var possible = findPlacesForQuestion(q);
      if (!possible.length) return { text:"I can't find a verified listing for that facility in the current project data. I won't guess its location. Please confirm the location with KBU before adding it." };
    }
    var found = findPlacesForQuestion(q);
    if (found.length) {
      var best = found[0];
      if (found.length > 1 && found[1].name !== best.name && found[1].id !== best.id) return { text:"I found a few possible matches in the campus directory. Choose the destination you mean:", suggestions:found };
      return { text:best.name + " — " + best.description + " Listed location: " + best.detail + ". You can open it on the 3D campus map.", place:best };
    }
    if (/\b(hi|hello|hey)\b/.test(n)) return { text:"Hello! Ask me about a building, facility, shuttle stop or your timetable." };
    return { text:"I don't have verified information for that question in the current project data. Try a building name, APDI, canteen, computer floor, sports facility, dormitory, garden or shuttle stop." };
  }
  function sendQuestion(q) {
    var answer = assistantAnswer(q);
    chatHistory.push({ question:q, answer:answer });
    if (chatHistory.length > 30) chatHistory.shift();
    renderAsk();
    var input = root.querySelector("#skQuestion"); if (input) input.focus();
  }
  function renderDay() {
    var content = root.querySelector("#skContent"); if (!content) return;
    var c = getStudentContext();
    if (!c) {
      content.innerHTML = '<div class="sk-intro"><div><span class="sk-kicker">STUDENT DASHBOARD</span><h3>Your campus day, simplified</h3><p>See your next class, schedule and destination in one place.</p></div><div class="sk-ai-mark">◷</div></div><div class="sk-empty sk-empty-large"><b>Student portal not signed in</b><span>Sign in to view the sample timetable and class navigation.</span><button class="sk-go" type="button" data-sk="portal">Open Student Portal</button></div><div class="sk-note">Prototype notice: login and timetable data are demonstration data, not a live connection to KBU student systems.</div>';
      return;
    }
    var engine = NS.engine, today = engine.today(c.timetable), up = engine.upcoming(c.timetable), main = up.current || up.next;
    var sessions = today.sessions, nextToday = up.next && up.next.dayOffset === 0 ? up.next.session.id : null;
    var timing = main ? (up.current ? "Ends in " + engine.fmtDur(main.minutesLeft) : engine.whenLabel(main)) : "No upcoming class";
    var nextHtml = main ? (function () {
      var s = main.session, L = s.location;
      return '<section class="sk-next"><div class="sk-next-top"><span>' + (up.current ? "CLASS IN PROGRESS" : "UP NEXT") + '</span><span class="sk-live-dot"></span></div><div class="sk-timing">' + esc(timing) + '</div><div class="sk-next-code">' + esc(s.courseCode) + '</div><h4>' + esc(s.courseName) + '</h4><div class="sk-next-meta"><span>◷ ' + esc(s.start) + '–' + esc(s.end) + '</span><span>▣ ' + esc(s.dayShort) + '</span></div><div class="sk-next-place">' + (L.ok ? '<b>Building ' + esc(L.buildingNo) + ' · Floor ' + esc(L.floor) + ' · Room ' + esc(L.roomNo) + '</b><small>Room code ' + esc(L.code) + '</small>' : '<b>Room location needs verification</b>') + '</div>' + (L.ok ? '<button class="sk-go sk-go-wide" type="button" data-place="' + esc(L.buildingId) + '" data-floor="' + esc(L.floor) + '">Navigate to class on 3D map ↗</button>' : '') + '</section>';
    })() : '<section class="sk-next"><div class="sk-next-top">SCHEDULE STATUS</div><h4>No upcoming class in the included timetable</h4><p class="sk-note">Check the Student Portal weekly timetable for the sample schedule.</p></section>';
    var todayHtml = sessions.length ? sessions.map(function (s) {
      var label = s.status === "ongoing" ? "In progress" : s.status === "finished" ? "Finished" : s.id === nextToday ? "Next" : "Later";
      var L = s.location;
      return '<article class="sk-day-class sk-status-' + esc(s.status) + '"><div class="sk-day-time"><b>' + esc(s.start) + '</b><small>' + esc(s.end) + '</small></div><div class="sk-day-main"><div><b>' + esc(s.courseCode) + '</b><span class="sk-status-pill">' + label + '</span></div><p>' + esc(s.courseName) + '</p><small>' + (L.ok ? 'Building ' + esc(L.buildingNo) + ' · Floor ' + esc(L.floor) + ' · Room ' + esc(L.roomNo) : 'Room location needs verification') + '</small></div>' + (L.ok ? '<button type="button" class="sk-day-nav" data-place="' + esc(L.buildingId) + '" data-floor="' + esc(L.floor) + '" aria-label="Show ' + esc(s.courseCode) + ' on 3D map">↗</button>' : '') + '</article>';
    }).join("") : '<div class="sk-empty"><b>No classes listed today</b><span>Your sample timetable has no scheduled classes for today.</span></div>';
    var week = engine.week(c.timetable), weekCount = week.reduce(function (n,d) { return n+d.sessions.length; },0);
    content.innerHTML = '<div class="sk-intro"><div><span class="sk-kicker">STUDENT DASHBOARD</span><h3>Welcome, ' + esc(c.profile.name.split(" ")[0]) + '</h3><p>' + esc(engine.fmtDateLong(today.date)) + ' · Thailand time</p></div><div class="sk-stat"><b>' + sessions.length + '</b><small>classes today</small></div></div>' +
      nextHtml + '<section class="sk-today"><div class="sk-section-head"><div><span class="sk-kicker">TODAY</span><h3>Your schedule</h3></div><span class="sk-count">' + weekCount + ' classes this week</span></div><div class="sk-day-list">' + todayHtml + '</div></section>' +
      '<div class="sk-quick"><button type="button" data-portal-tab="today"><b>▤</b><span>Open Student Portal</span></button><button type="button" data-tab="find"><b>⌕</b><span>Find a campus place</span></button><button type="button" data-tab="ask"><b>✦</b><span>Ask the assistant</span></button></div>' +
      '<div class="sk-note">Schedule data is the sample timetable included in this prototype. It is not a live university timetable or verified student record.</div>';
  }
  function onInput(e) {
    if (e.target.id === "skSearch") {
      searchState.query = e.target.value;
      var pos = e.target.selectionStart;
      renderFind(searchState.query, searchState.category, searchState.favoritesOnly);
      var next = root.querySelector("#skSearch"); if (next) { next.focus(); try { next.setSelectionRange(pos,pos); } catch (_) {} }
    }
  }
  function showMapFeedback(message) {
    var content = root && root.querySelector("#skContent"); if (!content) return;
    var status = content.querySelector("#skMapFeedback");
    if (!status) { status = doc.createElement("div"); status.id = "skMapFeedback"; status.className = "sk-map-feedback"; status.setAttribute("role", "status"); content.insertBefore(status, content.firstChild); }
    status.textContent = message;
  }
  function onClick(e) {
    var t = e.target.closest("[data-tab],[data-cat],[data-place],[data-sk],[data-prompt],[data-fav],[data-fav-filter],[data-portal-tab]"); if (!t) return;
    if (t.hasAttribute("data-tab")) { activeTab = t.getAttribute("data-tab"); render(); return; }
    if (t.hasAttribute("data-cat")) { searchState.category = t.getAttribute("data-cat"); renderFind(searchState.query, searchState.category, searchState.favoritesOnly); return; }
    if (t.hasAttribute("data-fav-filter")) { searchState.favoritesOnly = !searchState.favoritesOnly; renderFind(searchState.query, searchState.category, searchState.favoritesOnly); return; }
    if (t.hasAttribute("data-fav")) { toggleFavorite(t.getAttribute("data-fav")); renderFind(searchState.query, searchState.category, searchState.favoritesOnly); return; }
    if (t.hasAttribute("data-prompt")) { sendQuestion(t.getAttribute("data-prompt")); return; }
    if (t.hasAttribute("data-place")) {
      var id = t.getAttribute("data-place"), floor = +t.getAttribute("data-floor"), ok = navigate(id, floor);
      if (ok) close(); else showMapFeedback("The 3D campus is not ready yet. Wait for the campus scene to finish loading, then try again.");
      return;
    }
    if (t.hasAttribute("data-portal-tab")) { close(); if (NS.dashboard) NS.dashboard.open(); return; }
    var act = t.getAttribute("data-sk");
    if (act === "close") close(); else if (act === "portal" && NS.dashboard) { close(); NS.dashboard.open(); }
  }
  function onSubmit(e) {
    if (e.target.id !== "skAskForm") return;
    e.preventDefault(); var input = root.querySelector("#skQuestion"), q = input.value.trim(); if (!q) return;
    sendQuestion(q);
  }
  function init() {
    shell();
    var b = doc.getElementById("bSmartHub");
    if (b) { b.addEventListener("click", function () { open("find"); }); b.setAttribute("aria-haspopup", "dialog"); b.setAttribute("aria-expanded", "false"); }
    doc.addEventListener("submit", function (e) { if (e.target && e.target.id === "skAskForm") onSubmit(e); });
    NS.services = { open:open, close:close, directory:directory, navigate:navigate, answer:assistantAnswer, favorites:readFavorites };
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init); else init();
})(window);
