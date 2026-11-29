/* ==========================================================================
   SMART KBU v6 · Student Portal · room-decoder.js
   --------------------------------------------------------------------------
   Decodes a KBU room code into  building + floor + room.

       R 2 8 33        R  = Room
       | | | |         2  = Building 2
       | | | +-------- 33 = room number on the floor
       | | +---------- 8  = floor 8
       | +------------ 2  = building number
       +-------------- "R"

   Examples:  R2833 -> Building 2, Floor 8, Room 33
              R2631M -> Building 2, Floor 6, Room 31M   (optional letter suffix)
              R2608 -> Building 2, Floor 6, Room 08

   A code is ONLY decoded when it matches the pattern AND the building number is
   a known building AND the floor exists in that building. Otherwise the result
   is { ok:false } with the original code kept, and the location is reported as
   "needs verification". Nothing is ever guessed.

   Floor numbers are the same numbers SMART KBU's 3D map uses (floor 1 = ground
   floor), which is what go(buildingId, floor) expects.
   ========================================================================== */
(function (g) {
  "use strict";
  var NS = (g.KBUStudent = g.KBUStudent || {});

  /* building number in the room code -> SMART KBU 3D place id (see PL in index.html).
     Add a line here when more building numbers are confirmed. */
  var BUILDINGS = {
    1: { id: "b1", floors: 12 },
    2: { id: "b2", floors: 12 },
    3: { id: "b3", floors: 12 },
    4: { id: "civ", floors: 7 }   /* "Civil Engineering - Building 4" in PL */
  };

  var PATTERN = /^R(\d)(\d)(\d{2})([A-Z]?)$/;

  /* number of floors: prefer the live 3D data (PL) so both always agree */
  function floorsOf(b) {
    try {
      if (typeof PL !== "undefined" && PL[b.id] && PL[b.id].fl) return PL[b.id].fl;
    } catch (e) { /* PL not initialised -> use the fallback below */ }
    return b.floors;
  }

  function normalise(code) {
    return String(code == null ? "" : code).replace(/\s+/g, "").toUpperCase();
  }

  function bad(code, reason) {
    return {
      ok: false,
      code: String(code == null ? "" : code),
      reason: reason,
      navigable: false,
      message: "Location needs verification"
    };
  }

  function decode(rawCode) {
    var code = normalise(rawCode);
    var m = PATTERN.exec(code);
    if (!m) return bad(rawCode, "unrecognised-format");

    var buildingNo = +m[1], floor = +m[2], roomNo = m[3], suffix = m[4] || "";
    var b = BUILDINGS[buildingNo];
    if (!b) return bad(rawCode, "unknown-building");
    if (floor < 1 || floor > floorsOf(b)) return bad(rawCode, "floor-out-of-range");

    return {
      ok: true,
      code: code,
      buildingNo: buildingNo,
      buildingId: b.id,
      buildingLabel: "Building " + buildingNo,
      floor: floor,
      floorLabel: floor === 1 ? "Floor 1 (ground)" : "Floor " + floor,
      roomNo: roomNo + suffix,
      roomLabel: "Room " + roomNo + suffix,
      navigable: true
    };
  }

  NS.roomDecoder = { decode: decode, normalise: normalise, buildings: BUILDINGS };
})(window);
