# SMART KBU — 3D Campus (Romklao)

## Run
Open `index.html` in a modern desktop browser, or upload the complete `SMART_KBU_3D` folder to Netlify. The campus map and current photo assets are embedded in the HTML. An internet connection is required for Three.js, OrbitControls, GLTFLoader and Google Fonts. If the 3D libraries cannot load, the page now shows a clear recovery message instead of leaving the loading screen running forever.

## Edit the project
Most application content is in `index.html`:

| I want to… | Change |
|---|---|
| Floors / facilities of a building | `PL` → `f:{11:["Swimming pool","Bowling"]}` (floor 1 = ground floor) |
| “What do you want to do” buttons | `ACT` list |
| Number of floors | `fl:` in `PL` and in the matching building construction call |
| Facade look | `tex("glass",…)` canvas textures; `long:` / `short:` choose them |
| Move a building | `DATA.shapes.<id>` = `[x,y,…]` in schematic pixels |
| Shuttle route / stops | `DATA.bus` and `DATA.stops` |
| Campus map image | Replace the embedded `IMG.ground` data in `index.html` with a new optimized image data URL |

`assets/data.json` is now a readable copy of the embedded `DATA` object. The live page currently uses the embedded data in `index.html`; changing `data.json` alone will not change the website.

## Optional 3D model integration (Blender → GLB)
The `models/` folder contains `apdiB1.glb`, `apdiB2.glb`, and `planeBehindBuilding.glb` as separate reference assets. **They are not connected to the live scene in this project**, as requested; the corresponding building geometry is already baked into `index.html`. Keep them separate unless you explicitly decide to integrate a model later.

For a future optional model integration: place the model origin at the centre of the building footprint, use +Y as up and metres as units, export as glTF Binary (`.glb`), put it in `models/`, then set the matching entry in `MODELS` in `index.html`. A model only loads if the referenced file exists.

## Asset builder
`assets/build_assets.py` no longer contains the old `/home/claude/...` paths. It uses the project folder by default and supports `KBU_SOURCE_DIR`, `KBU_OUTPUT_DIR`, and `KBU_ROADS` environment variables. However, the original source map (`map_hi-1.png`), roads source and `building_detail/` photo inputs are not included in this ZIP. You must provide those original inputs before the builder can regenerate the map and photo assets. The builder also requires Python packages: numpy, scipy, scikit-image and Pillow.

## Accuracy and limitations
- The campus layout is based on the supplied schematic and fitted coordinate transform. GPS accuracy has not been independently verified in this package.
- The shuttle animation is illustrative, not live vehicle tracking.
- Building room/floor details are only as complete as the supplied entries in `PL`; generic floor labels are not verified room inventories.
- The current design and layout have been preserved. Changes in this maintenance update focus on startup failure handling, mobile rendering load, resize handling, and project data/build documentation.

## v2 update — Thailand clock + cooler look
- **Thailand clock** (top bar on PC, just under the top bar on phone): always shows Bangkok time (Asia/Bangkok, UTC+7) whatever time zone the device is set to. Click it to switch 24h / 12h. The icon changes between 🌅 ☀️ 🌇 🌙 with Thai time. The clock has its own small script block at the end of `index.html`, so it keeps working even if the 3D engine cannot load.
- **Cooler / more realistic** (visual only — no building, road, plane, field or shuttle position was changed): drifting clouds in the sky, sharper shadows on capable PCs, slightly more sky reflection on glass facades, trees swaying in the wind, Thai flag waving, shimmering fountain/pond water, a few birds circling high above the campus (hidden at night), glowing UI accents, animated card pop-in, soft vignette, nicer loading screen.


## v3 update — realistic trees
- Only trees changed. `DATA.trees` is now `[x, y, scale]`; each scale was computed so the crown never touches a building, court, field, pond, fountain, aircraft area, bus stop, road or footpath. Trees that could not fit were nudged to the nearest free lawn spot (6 removed). The tree between the two basketball courts was removed.
- Trees now use 5 species-like shapes (umbrella rain tree, dense dome, tall oval, yellow and pink flowering), bark with limbs, leaf texture, sunlit tops / dark undersides, soft contact shadows, and a fixed (non-random) layout.
- Note: `assets/data.json` only had its `trees` updated; its building/plane positions are older than the ones embedded in `index.html`.

## v5 update — phone layout
- On phones the info card is a compact bottom sheet (about 30% of the screen). Tap or swipe the handle to expand/collapse; the camera shifts so the selected object stays visible above the sheet. Floors are a single scrollable row. Top bar is slimmer. Landscape phones get a side panel instead.


## v6 update — Student Portal, timetable & 3D class navigation

A student can: **open SMART KBU → press LOGIN (top-right) → enter a Student ID → see the profile, next class, today's schedule and the weekly timetable → press "Navigate to class" → the existing 3D campus flies to the building, highlights the floor and shows the classroom destination.**

Nothing in the original campus was rebuilt or changed. `index.html` received only three additions: a stylesheet link, the LOGIN button in the top bar, and seven `<script>` tags at the end. Everything else lives in the new `student/` folder.

### Files (all new, in `student/`)
| File | Job |
|---|---|
| `timetable-data.js` | **The only place timetable data lives** (term, courses, sessions). |
| `room-decoder.js` | Room code → building / floor / room (`R2833` → Building 2, Floor 8, Room 33). |
| `student-profile.js` | Student profiles (one demo profile for now). |
| `student-auth.js` | Login / logout / session. Pluggable provider. |
| `timetable-engine.js` | Asia/Bangkok date & time, today / week / current / next class. |
| `class-navigation.js` | Calls the original `go(buildingId, floor)` and shows the destination panel. |
| `student-dashboard.js` | All portal UI (login, dashboard, tabs, logout). |
| `student.css` | Styles (prefix `sp-`), re-uses the original colours and fonts. |

Plain classic scripts (no build step, no modules), so it works on Netlify **and** when `index.html` is opened directly.

### How navigation works
The original project already has `go(placeId, floor)` (`b2` = Building 2, floor 1 = ground floor). The portal decodes the room code and calls exactly that, so the original camera fly-to, ring/beam, x-ray and floor highlight and building card are all reused. The only extra the portal does is switch off auto-orbit so the view stays on the destination, and show the "Your classroom destination" panel (the left "What do you want to do?" list steps aside while it is showing and returns when you press ✕).

### Edit the timetable
Open `student/timetable-data.js`.
* Change a class: edit its entry in `DTI_SESSIONS` (`day` 1=Mon … 6=Sat, `start`, `end` in 24 h Bangkok time, `room`).
* Add a course: add it to `DTI_COURSES`.
* Limit to the real teaching period: set `validFrom` / `validTo` (`"YYYY-MM-DD"`). By default the sample week repeats every week.
* Another student / major: `KBUStudent.timetableData.register("key", {term, courses, sessions})`, then add a profile in `student-profile.js` and return its key from the auth provider.

### Room codes
`R` + building digit + floor digit + 2-digit room + optional letter. A code is decoded only if it matches this pattern, the building is listed in `room-decoder.js` (`BUILDINGS`: 1→b1, 2→b2, 3→b3, 4→civ) and the floor exists in that building. Anything else is shown as its original code with "Location needs verification", and its Navigate button is disabled — nothing is guessed. Floor numbers are the 3D map's own floors (floor 1 = ground), which matches your data (Building 2 floor 6 = the computer floor).

### Login security — PLEASE READ
Login is **ID-only and is a prototype**. Any well-formed Student ID opens the demo profile (NYAN LIN TUN). It is **not secure authentication** and does not verify real university identity; the screens say so. Only the entered ID is kept, in `sessionStorage` (cleared when the tab closes). No password or token is handled.
To go live, write a provider with `authenticate(credentials)` / `signOut()` and call `KBUStudent.auth.setProvider(provider)` — the dashboard needs no change.

### Timetable data — important note
Built from the supplied screenshot (academic year 2026, semester 1/2, week 19/10/2026–25/10/2026). The screenshot shows **Thursday DTI003 09:00–12:00** and **Saturday GEN308 09:00–12:00**; these were used. (The written brief listed Thursday 10:00–12:00 and Saturday 09:00–13:00; if those are correct, change `start`/`end` of `DTI003-320-THU` / `GEN308-331-SAT` in `timetable-data.js` — nothing else needs to change.)

### Testing the clock (developer)
In the browser console: `KBUStudent.engine.setNow("2026-11-18T14:00:00+07:00")` then `KBUStudent.dashboard.render()`. `setNow(null)` returns to real time.

### Known limitations
* Classroom-level indoor navigation is not included (building + floor only), as requested.
* Your original top bar wraps to two rows below ~950 px wide and the original info card then sits over it; that existing behaviour was left untouched.


---

## Registered students (student portal)
Six students are registered in `student/student-profile.js` (list `ROSTER`): ZAY BHONE AUNG, Nyi Htet Zaw, Wathone, Aung Phyo Kyaw, Sai Myat Hein Kham, Garmaneat. On the student login screen they appear as one-tap buttons, and typing a registered ID shows the name under the box. Any other ID still opens the demo profile, as before.

To add another student, add one line to `ROSTER` (`{ id: "…", name: "…" }`). Registered students use the same programme fields and the same sample timetable as the demo profile until their own details / timetables are supplied (`KBUStudent.timetableData.register(...)`).


## v7 update — APDI Building 1 redesign, APDI Building 2 tail, front camera
* **APDI Building 2 (`ap2`)**: the aircraft tail fin + two stabilisers from `apdiB2.glb` (`Cube`, `Cube.001`, `Cube.002`) now stand beside the hangar on its left side (seen from the front). Still a single storey (1 floor).
* **APDI Building 1 (`ap1`)**: the generic 3-floor tower was replaced by the design in `apdiB1.glb` — white single-storey hall with tall glazed gable, covered porch with two posts, and a low flat-roof wing. It is now 1 floor. Geometry is baked into `index.html` as `APDI1` (recentred on the footprint, front = +Z), so it works offline and follows the day/night lighting like the rest of the campus.
* **Info box**: clicking APDI Building 1 shows only the interior photo (aircraft engine + landing gear): `IMG["ap1in"]` (source file `assets/photos/ap1_inside.webp`).
* **Camera**: `PL.ap1` and `PL.ap2` have `front:1`. When selected, the camera flies to the building's front (+Z side, ~25° above the ground, 62 m away) and auto-orbit is switched off so the view stays on the front. Change the distance with `v:` in `PL`.
* Source models are in `models/apdiB1.glb` and `models/apdiB2.glb` (reference only — the page uses the baked geometry). `assets/glb_tools/` holds the small Python helpers used to bake them.


## v8 update — building behind the airplane
* Added one new building from `models/planeBehindBuilding.glb` (ground floor + 2nd floor, 3rd floor on one end with balcony, outside stairs, porch and windows). It stands on the lawn **north of the airplane exhibit, behind the plane's tail**, where it was marked on the screenshot. Nothing else was changed.
* Geometry is baked into `index.html` as `APDIP` (works offline, follows day/night lighting). Placement is one line: `g.position.copy(P(1384,24))` in the `planeBehindBuilding` block (schematic pixels). The long side runs east–west and the windows/stairs side faces south; the model is turned 90° in the bake.
* Four trees whose crowns would have stood inside the new building were removed from `DATA.trees` (`[1346,15]`, `[1405,29]`, `[1349,35.3]`, `[1385,1]`). All other trees are unchanged.
* The building is decoration only for now: it has no label, name or info card because no name/details were supplied. To make it clickable, add an entry to `PL` and a `reg(...)` call like the other buildings.


## v9 update — Smart Campus Hub (new student services)
The existing 3D campus, building geometry, separate GLB reference files, student portal, timetable engine and class-navigation bridge are preserved. v9 adds a separate Smart Campus Hub around the existing application:

- **Smart Student Dashboard / My Day:** shows the logged-in demo student's current or next class, class time, decoded building/floor/room and a button to navigate using the existing `go()` function. The original Student Portal remains available and now includes quick links to the finder and assistant.
- **Smart Campus Finder:** searches the existing `PL` campus directory and its explicitly listed floor facilities, filters by category, and opens a selected destination in the existing 3D campus. It does not invent facilities or indoor routes.
- **KBU Smart Assistant:** a local rule-based prototype that answers from the project's campus directory and the currently logged-in sample timetable. It is not a cloud AI model, does not access live KBU systems, and explicitly says when a facility is not in the included data.
- **Interface refresh:** new responsive glass-style hub, accessible tab controls, mobile layout and quick actions.

### v9 data and prototype limitations
- The Finder only includes locations/facilities present in `PL`; unlisted amenities such as a library, toilets, ATMs, security office or lifts are not assumed to exist at a particular location. Verify them with KBU before adding.
- The Assistant is deterministic/local and has no external AI or live university connection.
- My Day uses the existing demo timetable and prototype login described above. It is not an official student timetable or verified identity service.
- Destination selection uses the existing building/floor camera navigation. It does not provide a verified pedestrian route or room-level indoor wayfinding.

## v10 update — Smart Services quality upgrade

v10 continues from v9 and keeps the original 3D campus, building geometry, separate GLB reference files, Student Portal, login prototype, timetable data and class-navigation bridge intact. The v10 changes are limited to `student/smart-services.js`, `student/smart-services.css`, and this README.

### Smart Campus Finder
- Improved search normalisation, keyword matching, aliases from the existing campus directory, and common campus-language synonyms.
- Added category filters, result counts, saved/favourite destinations, and a saved-places filter. Favourites are stored locally in the user's browser; they are not synced between devices.
- Results continue to come only from `PL` and its explicitly listed floor facilities. No new real-world facilities or indoor routes are assumed.
- Map navigation uses the original `go(placeId, floor)` function. If the map is not ready, the hub now displays a clear status message.

### KBU Smart Assistant
- Improved local intent handling for greetings, help, timetable questions, today's classes, weekly timetable questions, shuttle stops, and campus destinations.
- Added a short in-session conversation history and suggested destination actions.
- Answers are grounded in the current project directory and included sample timetable. Unknown facilities (for example a library, ATM, restroom, clinic, or accessibility feature when not present in the directory) are not assigned invented locations.
- This remains a deterministic local assistant prototype. It is not a connected large-language model, does not access the internet, and does not connect to KBU live systems.

### Smart Student Dashboard / My Day
- Shows the current or next class, timing, room/building/floor when decodable, today's complete sample class list, class status, and direct map actions.
- Refreshes the current/next-class status while the hub is open.
- Includes quick access to the Student Portal, Campus Finder and Assistant.
- Continues to use the existing sample timetable and prototype login. No official student record is queried.

### Quality and compatibility notes
- Added keyboard focus handling, Escape-to-close, accessible labels/status messaging, and responsive layout refinements.
- No new third-party libraries, API keys, network services, GLB connections, or build steps were added.
- Automated validation performed for JavaScript syntax, HTML parsing, ZIP integrity, original GLB byte-for-byte preservation, and focused Smart Services logic tests. Run the included dependency-free regression checks with `node tests/smart-services.test.js` from the project root.
- A full manual browser acceptance test on a real KBU device and campus data is still required before presenting. The existing login and timetable limitations from v6/v9 remain in force.

## v11 / Mission 03 — Emergency & Disaster Management

Adds an Emergency tab inside the existing Smart Campus Hub. The Emergency Center supports four alert categories (flood, fire, earthquake, and general campus emergency), severity labels, campus locations drawn from the existing campus directory, alert history, and resolve/cancel-ready status handling. The admin demo form creates manual alerts that appear in the student-facing active-alert list. A separate “Simulate auto trigger” control demonstrates the automatic-alert workflow, but it is explicitly simulated by an administrator and is not a real sensor detection. Alerts are stored locally in the current browser using `localStorage`; they are not synced across devices or sent as push notifications.

### Safety and integration boundaries
- This is an **admin-controlled demonstration prototype**. The admin panel is not protected by real university authentication and must not be exposed as a production admin console.
- The system does not detect emergencies. No fire, flood, earthquake, GPS, IoT, or weather sensor is connected. The simulated automatic trigger is a demo path only; it must never be described as real automatic detection. The `KBUStudent.emergency.integration` object marks the sensor integration boundary as `connected: false`.
- Future automatic activation must use approved, authenticated university/sensor feeds, validation, deduplication, operator review and audit logging before any student-facing alert is published. It must never infer a real emergency from demo data.
- No evacuation routes, assembly points, emergency phone numbers, or campus-specific procedures are invented. Add only details verified and approved by KBU safety personnel.
- Alert text is escaped before being inserted into the interface. Only existing campus-directory building IDs can be offered as 3D map destinations.
- The original 3D campus scene, building geometry, all separate GLB reference files, Student Portal, timetable, Smart Campus Finder, Assistant and My Day remain unchanged.

### Mission 03 tests
Run `node tests/emergency-center.test.js` and `node tests/smart-services.test.js` from the project root. JavaScript syntax checks, HTML parsing, ZIP integrity and byte-for-byte GLB preservation are also part of the release validation. Full browser/device acceptance and KBU verification are still required before any real-world use.


## Interactive 3D Safety Map (Mission 04)

- Sign in as Admin using the prototype admin code and open the campus 3D map.
- Use the **Safety Map → Add map marker** control, then click a location on the 3D campus.
- Choose a marker type (Safe place, Danger area, Assembly point, or Information), enter a title and student-facing details, and save.
- Student mode sees small colored markers on the same 3D campus. Selecting a marker opens its details. Admin can remove a marker from its detail panel.
- Safety Map markers are stored in the shared Supabase `public.safety_markers` table. Supabase Realtime broadcasts database changes, so student browsers receive new, updated, and deleted markers without refreshing.
- The browser uses the Supabase publishable key only. Database Row Level Security allows public read access for campus safety information and permits writes only for authenticated users whose server-controlled JWT `app_metadata.role` is `admin`.
- Admin sign-in uses a Supabase Auth email/password account. The old client-side demo access code is no longer used for administrator sign-in.

### Supabase setup for shared live markers
1. In the Supabase project dashboard, open **SQL Editor** and run `supabase-setup.sql` from this ZIP.
2. Open **Authentication → Users** and create the administrator account using the admin's email and a strong password.
3. In SQL Editor, grant that exact account the administrator claim (replace the email and run this statement):
   ```sql
   update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
   where email = 'YOUR_ADMIN_EMAIL_HERE';
   ```
4. Deploy the ZIP contents to Netlify. The Supabase project URL and publishable key are configured in `index.html`; publishable keys are intended for browser use. Never put a service-role/secret key in the website.
5. Log in using the Supabase admin email/password. Students can continue using the prototype Student ID sign-in and can view shared markers.
6. Test with two separate browsers/devices: sign in as Admin in one, place a marker, and confirm it appears in the Student browser without a refresh.

**Important boundaries:** Student ID login is still a demo and does not verify a real KBU identity. Public read access means anyone who can reach the website can read published marker details. Emergency Center alerts are still browser-local in this prototype and are not yet synchronized by the shared marker backend. Verify all emergency locations and instructions with authorized KBU staff before real-world use.
- Only publish locations and safety instructions confirmed by authorized KBU personnel. A marker is not a substitute for official emergency directions.

## v15 — Emergency Center shared realtime fix

The Emergency Center no longer stores announcements in browser `localStorage`. It now reads and writes the shared Supabase `public.emergency_alerts` table, subscribes to Supabase Realtime changes, and refreshes its list when another device publishes or resolves an alert. Admin publishing and status changes require a Supabase session and the server-controlled `app_metadata.role = 'admin'` claim through Row Level Security. Student views have read-only access.

### Required Supabase migration for v15
1. Open the existing Supabase project → **SQL Editor**.
2. Run the updated complete `supabase-setup.sql` included in this ZIP. It preserves the Safety Map setup and creates/configures the `emergency_alerts` table, read/write policies, indexes, and Realtime publication. It is designed to be safe to rerun.
3. Sign out and sign back in on the admin device after confirming the admin account has `app_metadata.role = 'admin'`.
4. Deploy this ZIP to Netlify. Test by publishing an emergency alert from Admin Device A and confirming it appears in Student Device B without refreshing. Also test resolving an alert.

The Student ID sign-in remains a prototype and is not verified against official KBU identity records. Emergency notices must be written and approved by authorized university personnel. The simulated auto-trigger remains a demonstration only; no sensors or automatic emergency detection are connected.

## Mission 05 — Floor-Based 3D Safety Markers

The Safety Map now supports indoor markers on the existing Three.js building geometry. No floor-plan images, indoor map, replacement model, or new interior model is used.

### Admin workflow
1. Sign in with an account whose Supabase `app_metadata.role` is `admin`.
2. In the Safety Map toolbar, choose a building and floor. Choosing a building also focuses the existing 3D map on it.
3. Press **Add Marker** and click a visible surface of that building at the selected floor's vertical level. The placement code raycasts only against the selected building group and rejects a hit outside the selected floor's height band.
4. Enter the marker type, name and information, then save. The exact world-space X/Y/Z, building key and one-based floor are saved to Supabase.
5. To edit or remove a marker, click it and use the admin controls in its information panel. Editing its text/category preserves its saved 3D position.

Outdoor markers use the **Outdoor / Campus** context and retain the existing ground-plane placement behaviour. Existing rows are retained by the SQL migration; their new `y` coordinate defaults to `0.25`, and their `building_id` / `floor` remain NULL.

### Student workflow
Select a building on the existing 3D map, then select a floor using the existing floor buttons. Only safety markers for that exact building and floor are shown. Returning to the campus overview shows outdoor markers. Changing floors only changes visibility; it does not alter or delete marker coordinates.

### Supabase migration — required before deploying this version
1. Open the existing Supabase project.
2. Open **SQL Editor** and create a new query.
3. Copy the complete contents of `supabase-mission-05-floor-markers.sql` into the editor.
4. Press **Run** once and confirm it completes successfully.
5. Deploy the updated project. Do not rerun the original setup script to replace existing data.

The migration adds `building_id`, `floor`, and `y` to the existing `public.safety_markers` table. It does not drop tables, rows, authentication users, RLS policies or the existing Realtime publication. Existing admin-only RLS policies continue to govern inserts, updates and deletes.

### Current model-data limitation
The existing building registry reports floor counts from `RECS[id].fl`. Main campus towers such as Building 1 have 12 configured floors and Civil Engineering has 7. **APDI Building 1 (`ap1`) is currently registered as one floor (`fl: 1`, `fh: 8.15`) in v16**, so the floor selector correctly offers only Ground Floor for that building. Additional APDI floors must not be enabled until the building's actual floor structure and vertical floor heights are verified in the source model.

### Validation
Run the existing Node.js checks from this folder:

```bash
node tests/safety-map.test.js
node tests/floor-markers.test.js
node tests/smart-services.test.js
node tests/emergency-center.test.js
```

These checks validate the existing integration and the new floor-aware placement/data rules. A live Supabase login, cross-device Realtime test, and visual placement test still require access to the deployed Supabase project and a browser session; they cannot be truthfully certified by offline source tests alone.

---

## Mission 05 hotfix — UI and outdoor marker placement

See `MISSION-05-HOTFIX-REPORT.md` for the latest fixes. For outdoor markers, an admin must select **Outdoor / Campus** in the Safety Map Building selector before pressing **＋ Add Marker**. Outdoor placement now raycasts the existing campus grass and ground meshes; indoor placement continues to use the selected building and floor.


## v22 earthquake-monitoring maintenance

See `V22-CHANGELOG.md` for the focused USGS fixes. Before deploying v22, apply
`supabase/migrations/202612040001_usgs_radius_limit.sql` in Supabase SQL Editor,
then redeploy the `earthquake-sync` Edge Function. Existing campus, student, and
3D model files are retained.
