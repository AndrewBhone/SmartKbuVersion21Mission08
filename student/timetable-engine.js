/* ==========================================================================
   SMART KBU v6 · Student Portal · timetable-engine.js
   --------------------------------------------------------------------------
   Pure timetable logic, no DOM and no 3D:
     - current Bangkok date / time (Asia/Bangkok = UTC+7, no daylight saving)
     - today's classes (with finished / now / upcoming status)
     - weekly classes (Mon - Sat)
     - class in progress + next upcoming class (rolls over to tomorrow / next week)
     - joins every session with its course info and its DECODED location
   Works on the data registered in timetable-data.js.
   ========================================================================== */
(function (g) {
  "use strict";
  var NS = (g.KBUStudent = g.KBUStudent || {});
  var D = NS.timetableData;
  var BKK_OFFSET_MS = 7 * 3600 * 1000;
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var clockOverride = null;   /* only for testing: KBUStudent.engine.setNow("2026-11-16T09:30:00+07:00") */

  /* ------------------------------------------------------------------ time */
  function now() { return clockOverride == null ? Date.now() : clockOverride; }

  function setNow(v) {
    if (v == null) { clockOverride = null; return; }
    var t = v instanceof Date ? v.getTime() : typeof v === "number" ? v : Date.parse(v);
    if (isNaN(t)) throw new Error("Invalid date for setNow");
    clockOverride = t;
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  /* Bangkok wall-clock parts for an instant (ms since epoch) */
  function bangkok(ms) {
    var d = new Date((ms == null ? now() : ms) + BKK_OFFSET_MS);
    var y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, day = d.getUTCDate();
    return {
      y: y, m: m, d: day,
      dow: d.getUTCDay(),
      minutes: d.getUTCHours() * 60 + d.getUTCMinutes(),
      seconds: d.getUTCSeconds(),
      iso: y + "-" + pad(m) + "-" + pad(day)
    };
  }

  /* calendar date + n days (works on the date only, so it is DST/timezone safe) */
  function addDays(p, n) {
    var d = new Date(Date.UTC(p.y, p.m - 1, p.d + n));
    var y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, day = d.getUTCDate();
    return { y: y, m: m, d: day, dow: d.getUTCDay(), iso: y + "-" + pad(m) + "-" + pad(day) };
  }

  function fmtDateShort(p) { return D.DAY_SHORT[p.dow] + " " + p.d + " " + MONTHS[p.m - 1].slice(0, 3) + " " + p.y; }
  function fmtDateLong(p) { return D.DAY_NAMES[p.dow] + ", " + p.d + " " + MONTHS[p.m - 1] + " " + p.y; }
  function fmtDur(min) {
    if (min < 1) return "less than a minute";
    var h = Math.floor(min / 60), m = min % 60;
    return (h ? h + " h" : "") + (h && m ? " " : "") + (m ? m + " min" : "");
  }

  /* ------------------------------------------------------------- sessions */
  function inTerm(tt, iso) {
    var t = tt.term || {};
    if (t.validFrom && iso < t.validFrom) return false;
    if (t.validTo && iso > t.validTo) return false;
    return true;
  }

  /* session + course + decoded location */
  function enrich(tt, s) {
    var c = tt.courses[s.course] || { code: s.course, name: s.course, credits: null };
    var loc = NS.roomDecoder ? NS.roomDecoder.decode(s.room) : { ok: false, code: s.room, navigable: false, message: "Location needs verification" };
    return {
      id: s.id, day: s.day, dayName: D.DAY_NAMES[s.day], dayShort: D.DAY_SHORT[s.day],
      start: s.start, end: s.end,
      startMin: D.toMinutes(s.start), endMin: D.toMinutes(s.end),
      timeLabel: s.start + " \u2013 " + s.end,
      courseCode: c.code, courseName: c.name, credits: c.credits,
      section: s.section, room: s.room,
      location: loc
    };
  }

  function forDay(tt, dow, iso) {
    if (iso && !inTerm(tt, iso)) return [];
    return tt.sessions.filter(function (s) { return s.day === dow; })
      .map(function (s) { return enrich(tt, s); })
      .sort(function (a, b) { return a.startMin - b.startMin; });
  }

  /* today's classes, each with status: finished | ongoing | upcoming */
  function today(tt, ms) {
    var p = bangkok(ms);
    var list = forDay(tt, p.dow, p.iso).map(function (s) {
      var st = p.minutes >= s.endMin ? "finished" : p.minutes >= s.startMin ? "ongoing" : "upcoming";
      return Object.assign({}, s, { status: st });
    });
    return { date: p, sessions: list };
  }

  /* Mon..Sat, each with its sessions; isToday marks the current weekday */
  function week(tt, ms) {
    var p = bangkok(ms);
    return D.WEEK_DAYS.map(function (dow) {
      return { dow: dow, name: D.DAY_NAMES[dow], short: D.DAY_SHORT[dow], isToday: dow === p.dow, sessions: forDay(tt, dow, null) };
    });
  }

  /* class in progress (if any) and the next class that has not started yet.
     Looks up to 7 days ahead so it rolls over to tomorrow / next week correctly. */
  function upcoming(tt, ms) {
    var p = bangkok(ms), res = { current: null, next: null };
    for (var off = 0; off <= 7; off++) {
      var dp = off ? addDays(p, off) : p;
      var list = forDay(tt, dp.dow, dp.iso);
      for (var i = 0; i < list.length; i++) {
        var s = list[i];
        if (off === 0) {
          if (p.minutes >= s.endMin) continue;
          if (p.minutes >= s.startMin) { if (!res.current) res.current = { session: s, date: dp, dayOffset: 0, minutesLeft: s.endMin - p.minutes }; continue; }
        }
        res.next = { session: s, date: dp, dayOffset: off, minutesUntil: off === 0 ? s.startMin - p.minutes : null };
        return res;
      }
    }
    return res;
  }

  /* human wording for when a class takes place, e.g. "Today · starts in 1 h 20 min" */
  function whenLabel(info) {
    if (!info) return "";
    if (info.dayOffset === 0) return "Today \u00b7 starts in " + fmtDur(info.minutesUntil);
    if (info.dayOffset === 1) return "Tomorrow \u00b7 " + fmtDateShort(info.date);
    return D.DAY_NAMES[info.date.dow] + " \u00b7 " + fmtDateShort(info.date);
  }

  function find(tt, id) {
    for (var i = 0; i < tt.sessions.length; i++) if (tt.sessions[i].id === id) return enrich(tt, tt.sessions[i]);
    return null;
  }

  NS.engine = {
    now: now, setNow: setNow, bangkok: bangkok, addDays: addDays,
    fmtDateShort: fmtDateShort, fmtDateLong: fmtDateLong, fmtDur: fmtDur,
    enrich: enrich, forDay: forDay, today: today, week: week, upcoming: upcoming,
    whenLabel: whenLabel, find: find
  };
})(window);
