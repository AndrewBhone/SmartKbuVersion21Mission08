/* ==========================================================================
   SMART KBU v6 · Student Portal · timetable-data.js
   --------------------------------------------------------------------------
   ONE place that stores timetable data. Nothing else in the project contains
   course codes, times or room codes.

   Source of truth: the supplied KBU "STUDY/EXAMS TIMETABLE OF COURSE ENROLLED"
   screenshot for NYAN LIN TUN (Academic year 2026, semester 1/2,
   week 19/10/2026 - 25/10/2026).

   To add another student / major later: call
       KBUStudent.timetableData.register("my-key", { term, courses, sessions })
   and point a profile at it (student-profile.js).

   day numbers follow JavaScript: 0 = Sunday, 1 = Monday ... 6 = Saturday.
   Times are 24-hour, Asia/Bangkok local time.
   Only "room" is stored for the location. Building + floor are DECODED from
   the room code by room-decoder.js, never stored twice.
   ========================================================================== */
(function (g) {
  "use strict";
  var NS = (g.KBUStudent = g.KBUStudent || {});

  var DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  /* days shown in the weekly view (Mon - Sat) */
  var WEEK_DAYS = [1, 2, 3, 4, 5, 6];

  /* ------------------------------------------------------------------ DTI */
  var DTI_TERM = {
    academicYear: 2026,
    semester: "1/2",
    /* the week shown in the screenshot - purely informational (ISO dates) */
    sampleWeekStart: "2026-10-19",
    sampleWeekEnd: "2026-10-25",
    /* The screenshot is one weekly sample, so the pattern repeats every week.
       Set validFrom / validTo (ISO "YYYY-MM-DD") later to limit it to the real
       teaching period. null = no limit. */
    validFrom: null,
    validTo: null,
    timezone: "Asia/Bangkok"
  };

  var DTI_COURSES = {
    DTI003: { code: "DTI003", name: "Probability and Applied Statistics", officialName: "PROBABILITY AND APPLIED STATISTICS", credits: 3 },
    DTI004: { code: "DTI004", name: "Statistics for Data Science", officialName: "STATISTICS FOR DATA SCIENCE", credits: 3 },
    DTI223: { code: "DTI223", name: "Database Management System and Application", officialName: "DATABASE MANAGEMENT SYSTEM AND APPLICATION", credits: 3 },
    DTI321: { code: "DTI321", name: "Big Data Analytics", officialName: "BIG DATA ANALYTICS", credits: 3 },
    GEN306: { code: "GEN306", name: "Numerical Skills in Daily Life", officialName: "NUMERICAL SKILLS IN DAILY LIFE", credits: 2 },
    GEN308: { code: "GEN308", name: "The Use of Applications and Computer Programs for Work", officialName: "THE USE OF APPLICATIONS AND COMPUTER PROGRAMS FOR WORK", credits: 2 }
  };

  /* Friday has no classes. */
  var DTI_SESSIONS = [
    { id: "DTI004-310-MON", day: 1, start: "09:00", end: "12:00", course: "DTI004", section: "310", room: "R2833" },
    { id: "DTI321-320-MON", day: 1, start: "13:00", end: "16:00", course: "DTI321", section: "320", room: "R2608" },
    { id: "GEN306-340-TUE", day: 2, start: "13:00", end: "15:00", course: "GEN306", section: "340", room: "R2926" },
    { id: "DTI223-321-WED", day: 3, start: "13:00", end: "17:00", course: "DTI223", section: "321", room: "R2631M" },
    { id: "DTI003-320-THU", day: 4, start: "09:00", end: "12:00", course: "DTI003", section: "320", room: "R2217" },
    { id: "GEN308-331-SAT", day: 6, start: "09:00", end: "12:00", course: "GEN308", section: "331", room: "R2608" }
  ];

  /* ------------------------------------------------------------- registry */
  var TIMETABLES = {};

  function toMin(t) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(t));
    return m ? (+m[1]) * 60 + (+m[2]) : NaN;
  }

  /* Reports (never throws) problems in a timetable so a typo is easy to find. */
  function validate(key, tt) {
    var problems = [];
    (tt.sessions || []).forEach(function (s) {
      if (!tt.courses[s.course]) problems.push(s.id + ": unknown course " + s.course);
      if (!(s.day >= 0 && s.day <= 6)) problems.push(s.id + ": bad day " + s.day);
      if (isNaN(toMin(s.start)) || isNaN(toMin(s.end)) || toMin(s.start) >= toMin(s.end)) problems.push(s.id + ": bad time range");
      if (!s.room) problems.push(s.id + ": missing room");
    });
    if (problems.length && g.console) console.error("[KBUStudent] timetable '" + key + "' has problems:", problems);
    return problems;
  }

  function deepFreeze(o) {
    if (o && typeof o === "object" && !Object.isFrozen(o)) {
      Object.freeze(o);
      Object.keys(o).forEach(function (k) { deepFreeze(o[k]); });
    }
    return o;
  }

  function register(key, tt) {
    validate(key, tt);
    TIMETABLES[key] = deepFreeze(tt);
    return TIMETABLES[key];
  }

  register("demo-dti", { term: DTI_TERM, courses: DTI_COURSES, sessions: DTI_SESSIONS });

  NS.timetableData = {
    DAY_NAMES: DAY_NAMES,
    DAY_SHORT: DAY_SHORT,
    WEEK_DAYS: WEEK_DAYS,
    register: register,
    validate: validate,
    get: function (key) { return TIMETABLES[key] || null; },
    keys: function () { return Object.keys(TIMETABLES); },
    toMinutes: toMin
  };
})(window);
