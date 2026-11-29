const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const checks = [
  ['Admin and student share one all-marker visibility rule', /function safetyApplyFilter\(\)\{[\s\S]*?safetyMarkers\.forEach\(m=>\{m\.object\.visible=true\}\)/.test(html)],
  ['Saved markers are loaded in pages rather than capped at 300', /const pageSize=500;let offset=0,allRows=\[\];/.test(html) && /\.range\(offset,offset\+pageSize-1\)/.test(html) && !/\.limit\(300\)/.test(html)],
  ['Admin building/floor selection remains available for marker placement', /function safetyChooseContext\(/.test(html) && /safetySelectedBuilding/.test(html) && /safetySelectedFloor/.test(html)],
  ['Realtime database updates still reload saved markers', /postgres_changes/.test(html) && /\(\)=>safetyFetch\(\)/.test(html)],
  ['Marker click handling still ignores invisible markers only', /marker&&marker\.object\.visible/.test(html)]
];
for (const [name, ok] of checks) {
  if (!ok) throw new Error('FAILED: ' + name);
  console.log('PASS:', name);
}
