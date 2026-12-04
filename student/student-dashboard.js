/* ==========================================================================
   SMART KBU v6 · Student Portal · student-dashboard.js
   --------------------------------------------------------------------------
   All Student Portal UI:  login modal · profile · next class · today's
   schedule · weekly timetable · logout.
   It only READS from the other modules and calls KBUStudent.navigation to move
   the existing 3D map. Styling lives in student.css (prefix "sp-").
   ========================================================================== */
(function (g) {
  "use strict";
  var NS = (g.KBUStudent = g.KBUStudent || {});
  var E = NS.engine, D = NS.timetableData;
  var doc = document;

  var ov, panel, btn, lastFocus = null, timer = null, sig = "";
  var state = { view: null /* choose | student-login | admin-login | dash | admin-dash */, tab: "today", busy: false };
  var ROLE_KEY = "smartkbu.loginRole.v1";
  function role() { try { return g.localStorage.getItem(ROLE_KEY) || ""; } catch (_) { return ""; } }
  function setRole(v) { try { if (v) g.localStorage.setItem(ROLE_KEY, v); else g.localStorage.removeItem(ROLE_KEY); } catch (_) {} }

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(s, r) { return (r || doc).querySelector(s); }
  function isoToDMY(iso) { var p = String(iso || "").split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : ""; }

  /* -------------------------------------------------------- current data */
  function current() {
    var s = NS.auth.getSession(), prof = NS.profiles.resolve(s);
    if (!prof) return null;
    var tt = D.get(prof.timetableKey);
    return tt ? { session: s, profile: prof, tt: tt } : null;
  }

  /* ---------------------------------------------------------------- shell */
  function buildShell() {
    ov = doc.createElement("div");
    ov.id = "spOv"; ov.className = "sp-ov"; ov.hidden = true;
    ov.innerHTML = '<div class="sp-panel" id="spPanel" role="dialog" aria-modal="true" tabindex="-1"></div>';
    doc.body.appendChild(ov);
    panel = $("#spPanel", ov);

    ov.addEventListener("mousedown", function (e) { if (e.target === ov) close(); });
    panel.addEventListener("click", onPanelClick);
    panel.addEventListener("submit", onSubmit);
    panel.addEventListener("input", onIdInput);

    /* Escape closes the portal first (before the map's own Escape handler) */
    g.addEventListener("keydown", function (e) {
      if (ov.hidden) return;
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === "Tab") trapTab(e);
    }, true);
  }

  function trapTab(e) {
    var f = panel.querySelectorAll('button:not([disabled]),input,[href],[tabindex]:not([tabindex="-1"])');
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1], a = doc.activeElement;
    if (e.shiftKey && (a === first || a === panel)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  }

  /* ------------------------------------------------------------ open/close */
  function open() {
    if (!ov) return;
    lastFocus = doc.activeElement;
    state.view = role() === "admin" ? "admin-dash" : (NS.auth.isLoggedIn() ? "dash" : "choose");
    ov.hidden = false;
    render(true);
    startTimer();
    btn && btn.setAttribute("aria-expanded", "true");
  }

  function close(skipFocus) {
    if (!ov || ov.hidden) return;
    ov.hidden = true;
    stopTimer();
    btn && btn.setAttribute("aria-expanded", "false");
    if (skipFocus !== true && lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) { /* element gone */ } }
    lastFocus = null;
  }

  function startTimer() { stopTimer(); timer = setInterval(function () { if (!ov.hidden && state.view === "dash") render(false); }, 20000); }
  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }

  /* --------------------------------------------------------------- render */
  function render(focusFirst) {
    if (state.view === "dash") {
      var c = current();
      if (!c) { state.view = "choose"; setRole(""); }
    }
    if (state.view === "choose") renderRoleChoice(focusFirst);
    else if (state.view === "student-login") renderLogin(focusFirst);
    else if (state.view === "admin-login") renderAdminLogin(focusFirst);
    else if (state.view === "admin-dash") renderAdminDash(focusFirst);
    else renderDash(focusFirst);
  }

  function header(title, sub) {
    return '<header class="sp-hd"><div><div class="sp-hd-t" id="spTitle">' + esc(title) + '</div>' +
      (sub ? '<div class="sp-hd-s">' + esc(sub) + '</div>' : "") + '</div>' +
      '<button class="btn sp-x" type="button" data-act="close" aria-label="Close">\u2715</button></header>';
  }

  /* ---------- role selection + demo admin access ---------- */
  function renderRoleChoice(focusFirst) {
    panel.className = "sp-panel sp-login-panel";
    panel.innerHTML = header("Welcome to SMART KBU", "Choose how you want to sign in") +
      '<div class="sp-role-choice"><p class="sp-lead">Select your account type to continue.</p>' +
      '<button class="sp-role-card" type="button" data-role="admin"><span class="sp-role-icon">🛡️</span><span><b>Admin Login</b><small>Manage campus emergency alerts and controls</small></span><span>›</span></button>' +
      '<button class="sp-role-card" type="button" data-role="student"><span class="sp-role-icon">🎓</span><span><b>Student Login</b><small>View your timetable, campus services and alerts</small></span><span>›</span></button>' +
      '<p class="sp-note"><b>Student prototype.</b> Student ID sign-in is a demo and is not verified by KBU.</p></div>';
    if (focusFirst) { var b = panel.querySelector('[data-role="student"]'); if (b) b.focus(); }
  }
  function renderAdminLogin(focusFirst) {
    panel.className = "sp-panel sp-login-panel";
    panel.innerHTML = header("Admin Login", "SMART KBU · Secure administrator access") +
      '<form class="sp-login" id="spAdminForm" novalidate autocomplete="on"><p class="sp-lead">Sign in with the administrator account created in Supabase.</p>' +
      '<label class="sp-lab" for="spAdminEmail">Admin email</label><input class="sp-in" id="spAdminEmail" name="email" type="email" autocomplete="username" required placeholder="admin@example.com" aria-describedby="spAdminErr">' +
      '<label class="sp-lab" for="spAdminPassword">Password</label><input class="sp-in" id="spAdminPassword" name="password" type="password" autocomplete="current-password" required placeholder="Supabase account password">' +
      '<div class="sp-err" id="spAdminErr" role="alert" aria-live="assertive"></div><button class="sp-go sp-wide" type="submit">Login as Admin</button>' +
      '<button class="sp-back" type="button" data-role="back">← Back to role selection</button>' +
      '<p class="sp-note"><b>Secure access.</b> Only Supabase accounts with the server-controlled admin role can manage shared markers.</p></form>';
    if (focusFirst) setTimeout(function () { var i = $("#spAdminEmail", panel); i && i.focus(); }, 30);
  }
  function renderAdminDash(focusFirst) {
    panel.className = "sp-panel sp-login-panel";
    panel.innerHTML = header("Administrator Console", "SMART KBU · Admin mode") +
      '<div class="sp-role-choice"><div class="sp-admin-welcome"><span>🛡️</span><div><b>Admin access granted</b><small>You are signed in with a Supabase-authorized administrator account.</small></div></div>' +
      '<button class="sp-role-card" type="button" data-admin-open><span class="sp-role-icon">🚨</span><span><b>Emergency Control Center</b><small>Create, publish and resolve campus alerts</small></span><span>›</span></button>' +
      '<p class="sp-note">Use the Emergency tab in Smart Hub to manage alerts. Students see published active alerts in their Student view.</p>' +
      '<button class="sp-back" type="button" data-act="logout">Log out of Admin</button></div>';
    if (focusFirst) panel.focus();
  }

  /* ---------- student login ---------- */
  function renderLogin(focusFirst) {
    panel.className = "sp-panel sp-login-panel";
    panel.setAttribute("aria-labelledby", "spTitle");
    panel.innerHTML = header("Student login", "SMART KBU \u00b7 Student Portal") +
      '<form class="sp-login" novalidate autocomplete="off">' +
      '<p class="sp-lead">Sign in with your Student ID to see today\u2019s classes and navigate to your classroom building on the 3D campus.</p>' +
      '<label class="sp-lab" for="spId">Student ID</label>' +
      '<input class="sp-in" id="spId" name="studentId" type="text" inputmode="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="20" placeholder="Enter your Student ID" aria-describedby="spErr">' +
      '<div class="sp-who" id="spWho" aria-live="polite"></div>' +
      '<div class="sp-err" id="spErr" role="alert" aria-live="assertive"></div>' +
      '<button class="sp-go sp-wide" type="submit" id="spLoginBtn">Login</button>' +
      '<button class="sp-back" type="button" data-role="back">← Back to role selection</button>' +
      '<p class="sp-note"><b>Prototype demo.</b> Only a Student ID is asked for, and it is not checked against any university record. This is not secure sign-in \u2014 please do not enter anything private.</p>' +
      '</form>' + rosterHtml();
    if (focusFirst) setTimeout(function () { var i = $("#spId", panel); i && i.focus(); }, 30);
  }

  /* registered students: one tap to sign in (added) */
  function rosterHtml() {
    var list = (NS.profiles && NS.profiles.roster) ? NS.profiles.roster() : [];
    if (!list.length) return "";
    return '<div class="sp-roster"><div class="sp-roster-t">Registered students \u00b7 tap to sign in</div>' +
      list.map(function (r) {
        return '<button class="sp-stu" type="button" data-stu="' + esc(r.id) + '"><span class="sp-mini">' + esc(NS.profiles.initials(r.name)) + '</span>' +
          '<span class="sp-stu-n">' + esc(r.name) + '<small>' + esc(r.id) + '</small></span></button>';
      }).join("") + '</div>';
  }
  /* show the student's name under the ID box as soon as a registered ID is typed */
  function onIdInput(e) {
    if (!e.target || e.target.id !== "spId") return;
    var who = $("#spWho", panel), key = NS.profiles.keyForStudentId && NS.profiles.keyForStudentId(e.target.value), p = key && NS.profiles.resolve({ profileKey: key, studentId: e.target.value });
    if (who) who.textContent = p ? "\u2713 " + p.name : "";
  }
  function loginWith(id) {
    var input = $("#spId", panel); if (!input) return;
    input.value = id;
    var f = input.closest("form"); if (f && f.requestSubmit) f.requestSubmit(); else if (f) f.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
  }

  function onSubmit(e) {
    var af = e.target.closest("#spAdminForm");
    if (af) {
      e.preventDefault();
      var email = $("#spAdminEmail", panel), password = $("#spAdminPassword", panel), err = $("#spAdminErr", panel), submit = af.querySelector('[type="submit"]');
      err.textContent = "";
      if (!email.value.trim() || !password.value) { err.textContent = "Enter your admin email and password."; return; }
      if (!g.SMARTKBUSupa) { err.textContent = "Secure sign-in is unavailable. Check the Supabase connection."; return; }
      if (state.busy) return;
      state.busy = true; submit.disabled = true; submit.textContent = "Signing in…";
      g.SMARTKBUSupa.auth.signInWithPassword({ email: email.value.trim(), password: password.value }).then(function (r) {
        if (r.error) throw r.error;
        var u = r.data && r.data.user;
        if (!u || !u.app_metadata || u.app_metadata.role !== "admin") {
          return g.SMARTKBUSupa.auth.signOut().then(function () { throw new Error("This account is not authorized as a SMART KBU administrator. Ask the project owner to grant the admin role."); });
        }
        setRole("admin"); g.dispatchEvent(new CustomEvent("smartkbu:rolechange")); state.view = "admin-dash"; render(true); syncButton();
      }).catch(function (ex) { err.textContent = ex && ex.message ? ex.message : "Admin sign-in failed. Please try again."; }).finally(function () { state.busy = false; if (submit.isConnected) { submit.disabled = false; submit.textContent = "Login as Admin"; } });
      return;
    }
    var f = e.target.closest("form.sp-login");
    if (!f) return;
    e.preventDefault();
    if (state.busy) return;
    var input = $("#spId", panel), err = $("#spErr", panel), b = $("#spLoginBtn", panel);
    err.textContent = "";
    input.removeAttribute("aria-invalid");
    state.busy = true; b.disabled = true;
    NS.auth.login(input.value).then(function (r) {
      state.busy = false;
      if (!r.ok) {
        b.disabled = false;
        err.textContent = r.error;
        input.setAttribute("aria-invalid", "true");
        input.focus();
        return;
      }
      setRole("student"); state.view = "dash"; state.tab = "today";
      render(true); syncButton();
    });
  }

  /* ---------- dashboard ---------- */
  function classCard(s, o) {
    o = o || {};
    var L = s.location, pill = "";
    if (o.status === "ongoing") pill = '<span class="sp-pill sp-now">In progress</span>';
    else if (o.status === "finished") pill = '<span class="sp-pill sp-done">Finished</span>';
    else if (o.status === "upcoming") pill = o.isNext ? '<span class="sp-pill sp-nx">Next</span>' : '<span class="sp-pill">Later today</span>';

    var loc = L.ok
      ? '<span class="sp-b">Building ' + esc(L.buildingNo) + '</span><span>Floor ' + esc(L.floor) + '</span><span>Room ' + esc(L.roomNo) + '</span><small>' + esc(L.code) + '</small>'
      : '<span class="sp-warn">Room code ' + esc(s.room) + ' \u2014 location needs verification</span>';
    var nav = L.ok
      ? '<button class="sp-nav" type="button" data-nav="' + esc(s.id) + '" aria-label="Navigate to ' + esc(s.courseCode) + ' on the 3D map">Navigate</button>'
      : '<button class="sp-nav" type="button" disabled>Unverified</button>';

    return '<article class="sp-cls' + (o.status ? " is-" + o.status : "") + (o.compact ? " sp-compact" : "") + '">' +
      '<div class="sp-tm"><b>' + esc(s.start) + '</b><i>' + esc(s.end) + '</i></div>' +
      '<div class="sp-cm">' +
      '<div class="sp-cc"><span class="sp-code">' + esc(s.courseCode) + '</span>' + pill + '</div>' +
      '<div class="sp-nm">' + esc(s.courseName) + '</div>' +
      '<div class="sp-mt">Section ' + esc(s.section) + (s.credits ? ' \u00b7 ' + esc(s.credits) + ' credits' : "") + '</div>' +
      '<div class="sp-lc">' + loc + '</div></div>' + nav + '</article>';
  }

  function nextBlock(tt) {
    var up = E.upcoming(tt), main = up.current || up.next;
    if (!main) return '<section class="sp-next sp-next-none"><div class="sp-eb">Next class</div><div class="sp-nm">No upcoming classes in your timetable.</div></section>';

    var s = main.session, L = s.location, now = !!up.current, eb, when;
    if (now) { eb = "Class in progress"; when = "Ends " + s.end + " \u00b7 " + E.fmtDur(main.minutesLeft) + " left"; }
    else { eb = "Next class"; when = E.whenLabel(main); }

    var chips = '<span>' + esc(s.dayShort) + ' \u00b7 ' + esc(s.timeLabel) + '</span>' +
      (L.ok ? '<span>Building ' + esc(L.buildingNo) + '</span><span>Floor ' + esc(L.floor) + '</span><span>Room ' + esc(L.roomNo) + ' <small>(' + esc(L.code) + ')</small></span>'
            : '<span class="sp-warn">Room code ' + esc(s.room) + ' \u2014 location needs verification</span>');
    var after = "";
    if (now && up.next) {
      var n = up.next.session;
      after = '<div class="sp-after">Then: <b>' + esc(n.start) + '</b> ' + esc(n.courseCode) + ' \u00b7 ' + esc(E.whenLabel(up.next)) + '</div>';
    }
    return '<section class="sp-next' + (now ? " is-now" : "") + '" aria-label="' + eb + '">' +
      '<div class="sp-next-l"><div class="sp-eb">' + eb + '</div><div class="sp-when">' + esc(when) + '</div>' +
      '<div class="sp-next-code">' + esc(s.courseCode) + '<span>Section ' + esc(s.section) + '</span></div>' +
      '<div class="sp-nm sp-big">' + esc(s.courseName) + '</div>' +
      '<div class="sp-chips">' + chips + '</div>' + after + '</div>' +
      '<div class="sp-next-r"><div class="sp-start"><i>Starts</i><b>' + esc(s.start) + '</b></div>' +
      (L.ok ? '<button class="sp-go" type="button" data-nav="' + esc(s.id) + '">Navigate to class</button>'
            : '<button class="sp-go" type="button" disabled>Location unverified</button>') + '</div></section>';
  }

  function todayBlock(tt) {
    var t = E.today(tt), up = E.upcoming(tt);
    var nextId = up.next && up.next.dayOffset === 0 ? up.next.session.id : null;
    var h = '<div class="sp-sec-h"><div><h3>' + esc(D.DAY_NAMES[t.date.dow]) + '</h3><span>' + esc(E.fmtDateShort(t.date)) + ' \u00b7 Thailand time</span></div>' +
      '<span class="sp-count">' + t.sessions.length + (t.sessions.length === 1 ? " class" : " classes") + '</span></div>';
    if (!t.sessions.length) return h + '<div class="sp-empty">No classes scheduled today.</div>';
    return h + '<div class="sp-list">' + t.sessions.map(function (s) { return classCard(s, { status: s.status, isNext: s.id === nextId }); }).join("") + '</div>';
  }

  function weekBlock(c) {
    var tt = c.tt, term = tt.term || {}, w = E.week(tt);
    var h = '<div class="sp-sec-h"><div><h3>Weekly timetable</h3><span>Academic year ' + esc(term.academicYear) + ' \u00b7 Semester ' + esc(term.semester) +
      (term.sampleWeekStart ? ' \u00b7 Sample week ' + esc(isoToDMY(term.sampleWeekStart)) + ' \u2013 ' + esc(isoToDMY(term.sampleWeekEnd)) : "") + '</span></div>' +
      '<span class="sp-count">Repeats every week</span></div>';
    return h + '<div class="sp-week">' + w.map(function (d) {
      var body = d.sessions.length ? d.sessions.map(function (s) { return classCard(s, { compact: true }); }).join("") : '<div class="sp-empty sp-empty-sm">No classes</div>';
      return '<section class="sp-day' + (d.isToday ? " is-today" : "") + '" aria-label="' + esc(d.name) + '"><div class="sp-day-h"><b>' + esc(d.name) + '</b>' +
        (d.isToday ? '<span class="sp-pill sp-nx">Today</span>' : "") + '<small>' + d.sessions.length + (d.sessions.length === 1 ? " class" : " classes") + '</small></div>' + body + '</section>';
    }).join("") + '</div>';
  }

  function profileBlock(c) {
    var p = c.profile, t = c.tt.term || {};
    return '<section class="sp-prof" aria-label="Student profile"><div class="sp-av" aria-hidden="true">' + esc(p.initials) + '</div><div class="sp-pi">' +
      '<h2>' + esc(p.name) + '</h2>' +
      '<div class="sp-tags"><span>ID ' + esc(p.studentId) + '</span><span>' + esc(p.major) + '</span><span>' + esc(p.status) + '</span></div>' +
      '<dl class="sp-pd"><div><dt>Faculty</dt><dd>' + esc(p.faculty) + '</dd></div>' +
      '<div><dt>Program</dt><dd>' + esc(p.program) + '</dd></div>' +
      '<div class="sp-pd-x"><dt>Major</dt><dd>' + esc(p.major) + '</dd></div>' +
      '<div class="sp-pd-x"><dt>Term</dt><dd>Academic year ' + esc(t.academicYear) + ' \u00b7 Semester ' + esc(t.semester) + '</dd></div></dl>' +
      '</div></section>';
  }

  function renderDash(focusFirst) {
    var c = current();
    if (!c) return;
    var up = E.upcoming(c.tt), t = E.today(c.tt);
    var signature = [state.tab, c.profile.studentId, t.date.iso, t.sessions.map(function (s) { return s.status; }).join(","),
      up.current ? up.current.session.id + up.current.minutesLeft : "-", up.next ? up.next.session.id + up.next.dayOffset + (up.next.minutesUntil || 0) : "-"].join("|");
    if (!focusFirst && signature === sig && panel.querySelector(".sp-body")) return;   /* nothing changed: leave the screen alone */
    sig = signature;

    var old = $(".sp-body", panel), top = old ? old.scrollTop : 0;
    var fk = doc.activeElement && panel.contains(doc.activeElement) ? (doc.activeElement.getAttribute("data-nav") || doc.activeElement.getAttribute("data-tab")) : null;

    panel.className = "sp-panel sp-dash-panel";
    panel.setAttribute("aria-labelledby", "spTitle");
    panel.innerHTML = header("Student portal", "SMART KBU \u00b7 Kasem Bundit University") +
      '<div class="sp-body">' + profileBlock(c) + nextBlock(c.tt) +
      '<div class="sp-quick-actions"><button type="button" data-hub="find">⌕ <span>Find campus places</span></button><button type="button" data-hub="ask">✦ <span>Ask Smart Assistant</span></button></div>' +
      '<div class="sp-tabs" role="tablist" aria-label="Timetable view">' +
      '<button class="sp-tab' + (state.tab === "today" ? " on" : "") + '" role="tab" type="button" data-tab="today" aria-selected="' + (state.tab === "today") + '">Today\u2019s schedule</button>' +
      '<button class="sp-tab' + (state.tab === "week" ? " on" : "") + '" role="tab" type="button" data-tab="week" aria-selected="' + (state.tab === "week") + '">Weekly timetable</button></div>' +
      '<div class="sp-view" role="tabpanel">' + (state.tab === "today" ? todayBlock(c.tt) : weekBlock(c)) + '</div></div>' +
      '<div class="sp-msg" id="spMsg" role="status" aria-live="polite" hidden></div>' +
      '<footer class="sp-ft"><span class="sp-demo">Prototype demo profile \u00b7 Student ID is not verified</span>' +
      '<button class="btn sp-out" type="button" data-act="logout">Logout</button></footer>';

    var nb = $(".sp-body", panel); if (nb) nb.scrollTop = top;
    if (fk) { var el = panel.querySelector('[data-nav="' + fk + '"],[data-tab="' + fk + '"]'); if (el) el.focus(); }
    else if (focusFirst) panel.focus();
  }

  function msg(text) {
    var m = $("#spMsg", panel); if (!m) return;
    m.textContent = text || ""; m.hidden = !text;
  }

  /* ---------------------------------------------------------- interaction */
  function onPanelClick(e) {
    var roleBtn = e.target.closest("[data-role]");
    if (roleBtn) {
      var targetRole = roleBtn.getAttribute("data-role");
      if (targetRole === "admin") state.view = "admin-login";
      else if (targetRole === "student") state.view = "student-login";
      else state.view = "choose";
      render(true); return;
    }
    if (e.target.closest("[data-admin-open]")) { close(true); if (NS.services) NS.services.open("emergency"); return; }
    var stu = e.target.closest("[data-stu]");
    if (stu && !state.busy) return loginWith(stu.getAttribute("data-stu"));
    var t = e.target.closest("[data-act],[data-tab],[data-nav],[data-hub]");
    if (!t || t.disabled) return;
    var act = t.getAttribute("data-act");
    if (t.hasAttribute("data-hub")) { if (NS.services) { close(true); NS.services.open(t.getAttribute("data-hub")); } else msg("Smart Campus Hub is still loading. Please try again."); return; }
    if (act === "close") return close();
    if (act === "logout") {
      var wasAdmin = role() === "admin";
      setRole("");
      var signOut = wasAdmin && g.SMARTKBUSupa ? g.SMARTKBUSupa.auth.signOut() : Promise.resolve();
      Promise.resolve(signOut).then(function () { return NS.auth.logout(); }).then(function () { g.dispatchEvent(new CustomEvent("smartkbu:rolechange")); NS.navigation && NS.navigation.clear(); state.view = "choose"; syncButton(); close(true); });
      return;
    }
    if (t.hasAttribute("data-tab")) { state.tab = t.getAttribute("data-tab"); renderDash(true); var tb = panel.querySelector('[data-tab="' + state.tab + '"]'); tb && tb.focus(); return; }
    if (t.hasAttribute("data-nav")) {
      var c = current(); if (!c) return;
      var s = E.find(c.tt, t.getAttribute("data-nav"));
      var r = NS.navigation.navigateToClass(s);
      if (r.ok) {
        close(true);                                   /* hand the screen over to the 3D campus */
        var d = doc.getElementById("spDest"); if (d) { d.setAttribute("tabindex", "-1"); d.focus({ preventScroll: true }); }
      } else msg(r.message);
    }
  }

  /* ------------------------------------------------------- top-bar button */
  function syncButton() {
    if (!btn) return;
    var c = current();
    if (role() === "admin") {
      btn.innerHTML = '<span aria-hidden="true"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6l-7-3Z\"/><path d=\"m9 12 2 2 4-4\"/></svg></span><span class="sp-bl">Admin</span>';
      btn.setAttribute("aria-label", "Open administrator console"); btn.classList.add("on");
    } else if (c) {
      btn.innerHTML = '<span class="sp-mini">' + esc(c.profile.initials) + '</span><span class="sp-bl">Portal</span>';
      btn.setAttribute("aria-label", "Open student portal for " + c.profile.name);
      btn.classList.add("on");
    } else {
      btn.innerHTML = '<span aria-hidden="true"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7\"/></svg></span><span class="sp-bl">Login</span>';
      btn.setAttribute("aria-label", "Student login");
      btn.classList.remove("on");
    }
  }

  function init() {
    btn = doc.getElementById("bLogin");
    buildShell();
    if (btn) {
      btn.setAttribute("aria-haspopup", "dialog"); btn.setAttribute("aria-expanded", "false");
      btn.addEventListener("click", function () { ov.hidden ? open() : close(); });
    } else if (g.console) console.warn("[KBUStudent] #bLogin button not found in index.html");
    NS.auth.onChange(function () { sig = ""; syncButton(); });
    NS.auth.restore();
    if (role() === "admin" && g.SMARTKBUSupa) {
      g.SMARTKBUSupa.auth.getSession().then(function (r) {
        var u = r.data && r.data.session && r.data.session.user;
        if (!u || !u.app_metadata || u.app_metadata.role !== "admin") { setRole(""); state.view = "choose"; }
        g.dispatchEvent(new CustomEvent("smartkbu:rolechange")); syncButton();
      });
    }
    syncButton();
    doc.addEventListener("visibilitychange", function () { if (!doc.hidden && ov && !ov.hidden && state.view === "dash") render(false); });
  }

  NS.dashboard = { open: open, close: close, render: function () { sig = ""; render(false); }, isOpen: function () { return !!ov && !ov.hidden; } };

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init); else init();
})(window);
