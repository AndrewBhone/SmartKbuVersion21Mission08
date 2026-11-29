/* ==========================================================================
   SMART KBU v6 · Student Portal · class-navigation.js
   --------------------------------------------------------------------------
   The bridge between the timetable and the EXISTING 3D campus.

   It does NOT create any 3D objects, cameras or maps. It calls the function the
   original project already uses for building + floor navigation:

        go(placeId, floor)        // defined in index.html
        // placeId = key of PL / RECS ("b2" = Building 2), floor 1 = ground floor

   go() already: flies the camera to the building, shows the ring + beam, x-rays
   the building, highlights the chosen floor slab and opens the building card with
   the floor selected. This module adds only a "classroom destination" panel.

   If the 3D engine is unavailable (e.g. no internet for Three.js) the timetable
   still works and the student gets a clear message instead of an error.
   ========================================================================== */
(function (g) {
  "use strict";
  var NS = (g.KBUStudent = g.KBUStudent || {});
  var panel = null, active = null, watching = false;

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* original globals are `function go` / `const RECS` / `let cur`: reachable by name from other classic scripts.
     Wrapped in try/catch because a const is not readable if the main script stopped before defining it. */
  function engineReady(id) {
    try { return typeof go === "function" && typeof RECS !== "undefined" && !!RECS[id]; } catch (e) { return false; }
  }
  function selectedNow() {
    try { return { id: cur, floor: curF }; } catch (e) { return null; }
  }

  /* ----------------------------------------------------------- the panel */
  function build() {
    if (panel) return panel;
    panel = document.createElement("aside");
    panel.id = "spDest";
    panel.className = "gl sp-dest";
    panel.setAttribute("role", "region");
    panel.setAttribute("aria-label", "Your classroom destination");
    panel.hidden = true;
    panel.addEventListener("click", function (e) {
      var b = e.target.closest("[data-act]");
      if (!b) return;
      var a = b.getAttribute("data-act");
      if (a === "clear") clear();
      else if (a === "portal" && NS.dashboard) NS.dashboard.open();
      else if (a === "locate" && active) go3D(active.session);
    });
    document.body.appendChild(panel);
    return panel;
  }

  function render() {
    var s = active.session, L = s.location;
    panel.innerHTML =
      '<div class="sp-dest-h"><span class="sp-dest-t">Your classroom destination</span>' +
      '<button class="btn sp-x" type="button" data-act="clear" aria-label="Clear destination">\u2715</button></div>' +
      '<div class="sp-dest-code">' + esc(s.courseCode) + '</div>' +
      '<div class="sp-dest-name">' + esc(s.courseName) + '</div>' +
      '<div class="sp-dest-when">' + esc(s.dayShort) + ' \u00b7 ' + esc(s.timeLabel) + ' \u00b7 Section ' + esc(s.section) + '</div>' +
      '<div class="sp-dest-grid">' +
      '<div><i>Building</i><b>' + esc(L.buildingNo) + '</b></div>' +
      '<div><i>Floor</i><b>' + esc(L.floor) + '</b></div>' +
      '<div><i>Room</i><b>' + esc(L.roomNo) + '</b></div></div>' +
      '<div class="sp-dest-room">Room code ' + esc(L.code) + '</div>' +
      '<div class="sp-dest-status"><span class="sp-dot"></span>Status: ' + esc(active.status) + '</div>' +
      '<div class="sp-dest-btns"><button class="btn" type="button" data-act="locate">Show on map</button>' +
      '<button class="btn" type="button" data-act="portal">My timetable</button></div>';
  }

  /* Sit just below the top bar (and the clock, which hangs under the bar on phones) - whatever height they have
     at this screen size - and never taller than the space that is left. */
  function place() {
    if (!panel || panel.hidden) return;
    var bottom = 0;
    ["top", "clk"].forEach(function (id) {
      var e = document.getElementById(id);
      if (e) bottom = Math.max(bottom, e.getBoundingClientRect().bottom);
    });
    var top = Math.max(84, Math.round(bottom + 9));
    panel.style.top = top + "px";
    panel.style.maxHeight = Math.max(120, window.innerHeight - top - 12) + "px";
    /* phone bottom sheet expanded -> shrink the destination to its essentials so the two never overlap */
    var card = document.getElementById("card"), phone = window.matchMedia("(max-width:760px) and (min-height:501px)").matches;
    panel.classList.toggle("sp-min", !!(phone && card && card.classList.contains("exp") && card.style.display !== "none"));
  }

  function clear() {
    active = null;
    if (panel) { panel.hidden = true; panel.innerHTML = ""; }
    document.body.classList.remove("sp-dest-on");
  }

  /* ----------------------------------------------------- the 3D movement */
  function go3D(session) {
    var L = session.location;
    go(L.buildingId, L.floor);                 /* the original navigation function */
    try {                                      /* keep the view steady on the destination (same as the user grabbing the map) */
      if (typeof ctl !== "undefined") ctl.autoRotate = false;
      var t = document.getElementById("bTour"); if (t) t.classList.remove("on");
    } catch (e) { /* camera controls unavailable: harmless */ }
    var sel = selectedNow();
    return !!(sel && sel.id === L.buildingId && sel.floor === L.floor);
  }

  /* --------------------------------------------------------------- public */
  /* session = an enriched session from KBUStudent.engine (has .location) */
  function navigateToClass(session) {
    if (!session) return { ok: false, message: "Class not found." };
    var L = session.location;
    if (!L || !L.ok || !L.navigable) {
      return { ok: false, message: "Location needs verification (room code " + (session.room || "unknown") + ")." };
    }
    if (!engineReady(L.buildingId)) {
      return { ok: false, message: "The 3D campus is not available right now. Check your internet connection and refresh the page." };
    }
    var done = false;
    try { done = go3D(session); } catch (e) {
      console.error("[KBUStudent] navigation failed", e);
      return { ok: false, message: "Could not move the 3D camera. Please try again." };
    }
    if (!done) return { ok: false, message: "Could not select Building " + L.buildingNo + ", floor " + L.floor + " on the map." };

    build();
    active = { session: session, status: "Destination selected." };
    render();
    panel.hidden = false;
    document.body.classList.add("sp-dest-on");
    place();
    if (!watching) {
      watching = true;
      window.addEventListener("resize", place, { passive: true });
      window.addEventListener("orientationchange", function () { setTimeout(place, 200); }, { passive: true });
      var c = document.getElementById("card");
      if (c && window.MutationObserver) new MutationObserver(place).observe(c, { attributes: true, attributeFilter: ["class", "style"] });
    }
    return { ok: true, message: active.status };
  }

  NS.navigation = {
    navigateToClass: navigateToClass,
    clear: clear,
    hasDestination: function () { return !!active; },
    is3DReady: engineReady
  };
})(window);
