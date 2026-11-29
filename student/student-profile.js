/* ==========================================================================
   SMART KBU v6 · Student Portal · student-profile.js
   --------------------------------------------------------------------------
   Student profiles. For this prototype there is ONE predefined demo profile
   (the student on the supplied timetable). Any accepted Student ID opens it.

   Future: replace resolve() with a call to the university API, or add more
   profiles to PROFILES and have the auth provider return the right profileKey.
   ========================================================================== */
(function (g) {
  "use strict";
  var NS = (g.KBUStudent = g.KBUStudent || {});

  var PROFILES = {
    "demo-dti": {
      key: "demo-dti",
      name: "ZAY BHONE AUNG",
      status: "Student Current",
      faculty: "Science and Technology",
      program: "Bachelor of Science (Digital Technology Innovation)",
      major: "DTI",
      timetableKey: "demo-dti",
      isDemo: true
    }
  };

  /* ---------------------------------------------------------------------
     Registered students (added).  Student ID -> name.  To add one more
     student, add one line here - nothing else needs to change.
     No other details were supplied for them, so they use the same programme
     fields and the same sample timetable ("demo-dti") as the demo profile.
     --------------------------------------------------------------------- */
  var ROSTER = [
    { id: "250702405211", name: "ZAY BHONE AUNG" },
    { id: "250702405071", name: "Nyi Htet Zaw" },
    { id: "250702404968", name: "Wathone" },
    { id: "250702405091", name: "Aung Phyo Kyaw" },
    { id: "250702405086", name: "Sai Myat Hein Kham" },
    { id: "250702405149", name: "Garmaneat" }
  ];
  var BY_ID = {};
  ROSTER.forEach(function (r) {
    var base = PROFILES["demo-dti"], key = "stu-" + r.id;
    PROFILES[key] = {
      key: key, name: r.name, status: base.status, faculty: base.faculty, program: base.program,
      major: base.major, timetableKey: base.timetableKey, isDemo: true
    };
    BY_ID[r.id] = key;
  });

  function initials(name) {
    var p = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (!p.length) return "?";
    if (p.length === 1) return p[0].charAt(0).toUpperCase();
    return (p[0].charAt(0) + p[p.length - 1].charAt(0)).toUpperCase();
  }

  /* session (from student-auth.js) -> full profile object, or null */
  function resolve(session) {
    if (!session) return null;
    var base = PROFILES[session.profileKey];
    if (!base) return null;
    var p = {};
    Object.keys(base).forEach(function (k) { p[k] = base[k]; });
    p.studentId = session.studentId;
    p.initials = initials(base.name);
    p.verified = !!session.verified;
    return p;
  }

  NS.profiles = {
    resolve: resolve,
    has: function (key) { return !!PROFILES[key]; },
    /* profile key for a registered Student ID, or null (unknown IDs keep using the demo profile) */
    keyForStudentId: function (id) { return BY_ID[String(id || "").replace(/\s+/g, "")] || null; },
    /* registered students, for the login screen: [{id, name}] */
    roster: function () { return ROSTER.map(function (r) { return { id: r.id, name: r.name }; }); },
    register: function (key, profile) { PROFILES[key] = profile; },
    initials: initials
  };
})(window);
