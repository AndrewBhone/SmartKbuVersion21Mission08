/* ==========================================================================
   SMART KBU v6 · Student Portal · student-auth.js
   --------------------------------------------------------------------------
   !!  PROTOTYPE ONLY  !!
   The demo provider below accepts ANY well-formed Student ID with no password.
   It does NOT verify a real university identity and is NOT secure
   authentication. The UI says so too.

   The rest of the portal only talks to  KBUStudent.auth  (login / logout /
   getSession / onChange). To move to real university sign-in later, write a
   provider with the same two methods and call  KBUStudent.auth.setProvider():

       provider = {
         id: "kbu-sso", label: "KBU sign-in", secure: true,
         authenticate(credentials) -> Promise<{ ok:true,  session:{studentId, profileKey, verified:true, ...} }
                                            | { ok:false, error:"message for the student" }>,
         signOut() -> Promise
       }

   Only the session (Student ID + profile key) is kept, in sessionStorage, so it
   disappears when the browser tab is closed. No password / token is handled here.
   ========================================================================== */
(function (g) {
  "use strict";
  var NS = (g.KBUStudent = g.KBUStudent || {});
  var KEY = "kbu.student.session.v1";
  var ID_PATTERN = /^[A-Za-z0-9._-]{1,20}$/;
  var listeners = [];
  var session = null;

  /* ---------------- demo provider (ID only, no verification) ---------------- */
  var demoProvider = {
    id: "demo-id-only",
    label: "Prototype demo (Student ID only)",
    secure: false,
    authenticate: function (credentials) {
      var id = String((credentials && credentials.studentId) || "").replace(/\s+/g, "");
      if (!id) return Promise.resolve({ ok: false, error: "Please enter your Student ID." });
      if (!ID_PATTERN.test(id)) {
        return Promise.resolve({ ok: false, error: "Student ID may only contain letters, numbers, dots, dashes or underscores (max 20 characters)." });
      }
      return Promise.resolve({
        ok: true,
        session: { studentId: id, profileKey: (NS.profiles && NS.profiles.keyForStudentId && NS.profiles.keyForStudentId(id)) || "demo-dti", provider: "demo-id-only", verified: false, createdAt: Date.now() }
      });
    },
    signOut: function () { return Promise.resolve(); }
  };
  var provider = demoProvider;

  /* ------------------------------ storage ------------------------------ */
  function save(s) { try { if (s) sessionStorage.setItem(KEY, JSON.stringify(s)); else sessionStorage.removeItem(KEY); } catch (e) { /* storage blocked: stay logged in for this page only */ } }
  function load() {
    try {
      var s = JSON.parse(sessionStorage.getItem(KEY) || "null");
      if (s && typeof s.studentId === "string" && ID_PATTERN.test(s.studentId) && NS.profiles && NS.profiles.has(s.profileKey)) return s;
    } catch (e) { /* ignore corrupt data */ }
    return null;
  }
  function emit() { listeners.slice().forEach(function (fn) { try { fn(session); } catch (e) { console.error(e); } }); }

  /* -------------------------------- API -------------------------------- */
  NS.auth = {
    login: function (studentId) {
      return Promise.resolve(provider.authenticate({ studentId: studentId })).then(function (r) {
        if (r && r.ok && r.session) { session = r.session; save(session); emit(); return { ok: true, session: session }; }
        return { ok: false, error: (r && r.error) || "Login failed." };
      }, function () { return { ok: false, error: "Login is not available right now. Please try again." }; });
    },
    logout: function () {
      var done = function () { session = null; save(null); emit(); };
      return Promise.resolve(provider.signOut ? provider.signOut() : null).then(done, done);
    },
    getSession: function () { return session; },
    isLoggedIn: function () { return !!session; },
    /* restore a session from this tab (called once at start-up) */
    restore: function () { session = load(); if (session) emit(); return session; },
    onChange: function (fn) { listeners.push(fn); },
    setProvider: function (p) { provider = p || demoProvider; },
    getProvider: function () { return provider; },
    isSecureProvider: function () { return !!provider.secure; },
    ID_PATTERN: ID_PATTERN
  };
})(window);
