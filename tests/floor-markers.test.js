const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const migration = fs.readFileSync(path.join(__dirname, '..', 'supabase-mission-05-floor-markers.sql'), 'utf8');
const checks = [
  ['Admin can choose an existing 3D building', /safetyBuildingSelect/.test(html) && /safetyBuildings\(\)/.test(html)],
  ['Admin can choose a floor for the selected building', /safetyFloorSelect/.test(html) && /safetyFloorName\(safetySelectedFloor\)/.test(html)],
  ['Existing one-based floor numbering maps floor 2 to the 1st Floor', /function safetyFloorName\(f\)\{f=Number\(f\);return !Number\.isFinite\(f\)\|\|f<1\?\"Unknown floor\":\(f===1\?\"Ground Floor\":safetyOrdinal\(f-1\)\)\}/.test(html)],
  ['Main Building has a clear admin selector label', /Main Building · Building 1/.test(html)],
  ['Indoor placement uses a horizontal plane at the selected floor height', /new THREE\.Plane\([\s\S]*?floorOrigin\.y/.test(html) && /safetyRay\.ray\.intersectPlane\(\s*plane/.test(html)],
  ['Indoor placement converts the hit into building-local coordinates and checks its bounds', /r\.g\.worldToLocal\(world\.clone\(\)\)/.test(html) && /Math\.abs\(local\.x\)>halfW/.test(html) && /Math\.abs\(local\.z\)>halfD/.test(html)],
  ['Indoor placement validates the selected floor height', /local\.y=base\+\.35/.test(html)],
  ['Indoor markers store world X, Y and Z', /x:point\.x,[\s\S]*?y:point\.y,[\s\S]*?z:point\.z/.test(html)],
  ['Indoor markers store building ID and floor', /building_id:id,[\s\S]*?floor:floor/.test(html)],
  ['Supabase reads floor-aware marker columns', /(?:const|let) columns=.*?safetyBaseCols/.test(html) && /safetyBaseCols=\"id,type,title,details,x,y,z,building_id,floor/.test(html) && /select\(columns\)/.test(html)],
  ['Supabase inserts and updates markers', /\.insert\(\{id:/.test(html) && /\.update\(\{type,title,details\}/.test(html)],
  ['Admin and students both see every saved marker regardless of selected building or floor', /function safetyApplyFilter\(\)[\s\S]*?safetyMarkers\.forEach\(m=>\{m\.object\.visible=true\}\)/.test(html)],
  ['Single-floor buildings show their only floor without a redundant selector', /const count=r\?Math\.max\(1,Math\.floor\(r\.fl\|\|1\)\+1\):1/.test(html) && /\.filter\(f=>f!==2\)/.test(html)],
  ['Outdoor and indoor markers are not hidden by map context', /safetyMarkers\.forEach\(m=>\{m\.object\.visible=true\}\)/.test(html)],
  ['Outdoor placement raycasts the real campus grass and ground meshes', /intersectObjects\(grounds,false\)/.test(html) && /grounds=\[gm,out\]/.test(html)],
  ['Outdoor marker height follows the actual ground hit', /y:p\.y\+\.25/.test(html)],
  ['Hidden markers from other floors cannot be clicked', /marker&&marker\.object\.visible/.test(html)],
  ['Building dropdown options use a dark readable theme', /\.safety-context-label select option\{background:#262626!important;color:#f2f2f2!important/.test(html)],
  ['Safety toolbar starts as a small floating toggle', /safety-mini-toggle/.test(html) && /safetyToolbar.classList.contains\(\"expanded\"\)/.test(html)],
  ['Safety controls expand only when requested', html.includes('#safetyMapToolbar .safety-controls{display:none') && html.includes('#safetyMapToolbar.expanded .safety-controls{display:flex}')],
  ['Marker information panel is hidden by default and explicitly displayed when opened', /#safetyInfoPanel\{display:none/.test(html) && /p.style.display=\"block\"/.test(html)],
  ['Marker information close button uses a dedicated close handler', /function safetyCloseInfo\(\)/.test(html) && /safetyInfoClose\"\)\.onclick=e=>/.test(html)],
  ['Opening a safety panel closes competing campus panels', /function safetyCloseCompetingPanels\(keep\)/.test(html) && /safetyCloseCompetingPanels\(\"info\"\)/.test(html)],
  ['Phone layout has responsive safety controls and bottom-sheet marker form', /@media\(max-width:760px\)[\s\S]*?safety-controls/.test(html) && /max-height:82dvh/.test(html)],
  ['Realtime marker subscription remains enabled', /postgres_changes/.test(html)],
  ['Four existing marker categories and colours remain', ['safe','danger','assembly','info'].every(x => new RegExp(x+':\{label:').test(html))],
  ['Migration adds columns without dropping existing records', /add column if not exists building_id/.test(migration) && /add column if not exists floor/.test(migration) && /add column if not exists y/.test(migration) && !/drop table|truncate table/i.test(migration)],
  ['Migration preserves existing outdoor markers with a Y default', /y double precision not null default 0\.25/.test(migration)],
  ['Migration adds a building/floor lookup index', /safety_markers_building_floor_idx/.test(migration)]
];
for (const [name, ok] of checks) {
  if (!ok) throw new Error('FAILED: ' + name);
  console.log('PASS:', name);
}
