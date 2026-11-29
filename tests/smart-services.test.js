/* Minimal dependency-free regression checks for Smart Services v2.
   Run from the project root: node tests/smart-services.test.js */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const fakeRoot = { addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, setAttribute() {}, classList: { toggle() {} } };
const document = {
  readyState: "complete",
  body: { appendChild() {} },
  createElement() { return fakeRoot; },
  getElementById() { return null; },
  addEventListener() {}
};
const store = {};
const window = {
  KBUStudent: {},
  localStorage: {
    getItem(key) { return store[key] || null; },
    setItem(key, value) { store[key] = value; }
  },
  console
};
const PL = {
  b1: { n: "Building 1", ic: "🏛️", c: "Main tower", d: "Main entrance", t: "office admin", f: { 2: ["KBU Office"] } },
  b2: { n: "Building 2", ic: "🎓", c: "Classroom building", d: "Floor 6 computer floor", t: "class computer lab", f: { 6: ["Computer floor"] } },
  b3: { n: "Building 3", ic: "🏊", c: "Sports & food tower", d: "Canteen on ground floor", t: "canteen food eat swimming", f: { 1: ["Canteen"], 11: ["Swimming pool", "Bowling"] } },
  stopG: { n: "Shuttle Waiting Place", ic: "🚌", c: "Shuttle stop", d: "Shuttle start", t: "bus shuttle transport" },
  pool: { n: "Garden Pool", ic: "⛲", c: "Pond & fountain", d: "Garden pond and fountain", t: "pond water garden" }
};
const RECS = { b1: {}, b2: {}, b3: {}, stopG: {} };
const NS = window.KBUStudent;
NS.auth = { getSession() { return { profileKey: "demo", studentId: "123" }; } };
NS.profiles = { resolve() { return { name: "Demo Student", timetableKey: "demo" }; } };
NS.timetableData = { get() { return {}; } };
NS.engine = {
  upcoming() { return { current: null, next: { session: { courseCode: "DTI003", courseName: "Statistics", dayShort: "Thu", timeLabel: "09:00–12:00", location: { ok: true, buildingNo: 2, floor: 6, roomNo: "08", buildingId: "b2" } }, dayOffset: 0, minutesUntil: 30 } }; },
  today() { return { sessions: [], date: { dow: 4 } }; },
  week() { return []; },
  whenLabel() { return "Today · starts in 30 min"; },
  fmtDur(value) { return value + " min"; },
  fmtDateLong() { return "Thursday, 26 November 2026"; }
};
const context = { window, document, PL, RECS, go() {}, ctl: {}, console, setInterval() { return 1; }, clearInterval() {}, setTimeout() {}, Array, Object, String, Math, JSON };
const source = fs.readFileSync(path.join(__dirname, "../student/smart-services.js"), "utf8");
vm.runInNewContext(source, context);
const services = NS.services;
assert(services, "Smart Services API registers");
const directory = services.directory();
assert(directory.some(x => x.name === "Computer floor" && x.floor === 6), "floor facilities are indexed");
assert(directory.some(x => x.name === "Building 3" && x.category === "academic"), "building keeps its primary category");
assert(directory.some(x => x.name === "Canteen" && x.category === "food"), "canteen facility is classified as food");
assert(directory.some(x => x.name === "Garden Pool" && x.category === "landmark"), "garden pond is not misclassified as a sports pool");
assert.strictEqual(services.answer("Where is the computer floor?").place.id, "b2", "computer floor resolves to Building 2");
assert.strictEqual(services.answer("Where is the canteen?").place.id, "b3", "canteen resolves to Building 3");
assert(services.answer("Where does the shuttle stop?").suggestions.length >= 1, "shuttle stops are suggested");
assert(/verified information|verified listing/i.test(services.answer("Where is the library?").text), "unknown facilities are not invented");
assert.strictEqual(services.answer("What is my next class?").place.id, "b2", "timetable response includes map destination");
assert(/Hello/i.test(services.answer("Hello").text), "greeting is handled");
assert(/weekly timetable/i.test(services.answer("Show the weekly timetable").text), "weekly timetable intent is handled");
console.log("Smart Services v2 tests passed: directory, categories, search, shuttle, unknown data guard, timetable and conversation intents.");
