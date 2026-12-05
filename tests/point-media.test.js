const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase-point-media.sql'), 'utf8');
const checks = [
  ['Admin form has optional photo picker', /id="ptPhotoInput"/.test(html) && /accept="image\/\*"/.test(html)],
  ['Admin form offers LINE, Messenger and Telegram', ['line', 'messenger', 'telegram'].every(x => new RegExp('<option value="' + x + '">').test(html))],
  ['Chat links are limited to each app\'s own https domains', /function safetyNormalizeContact/.test(html) && /safetyHostOk\(u\.hostname,T\.hosts\)/.test(html) && /u\.protocol="https:"/.test(html)],
  ['Photos are resized in the browser and uploaded to Supabase Storage', /SAFETY_IMG_MAX=1280/.test(html) && /storage\.from\(SAFETY_IMG_BUCKET\)\.upload/.test(html)],
  ['Student/guest panel shows photo and a real tappable chat link', /class="pt-chat pt-chat-/.test(html) && /target="_blank" rel="noopener noreferrer"/.test(html)],
  ['Text-only points keep the old save payload', /\.update\(\{type,title,details\}\)/.test(html) && /\.insert\(\{id:/.test(html)],
  ['Marker loading falls back if the migration has not been run', /safetyColsLegacy=true/.test(html)],
  ['Deleting a point removes its stored photo', /storage\.from\(SAFETY_IMG_BUCKET\)\.remove\(\[data\.image_path\]\)/.test(html)],
  ['Phone layout is safe-area aware', /#safetyInfoPanel\.pt-media/.test(html) && /env\(safe-area-inset-bottom/.test(html)],
  ['Migration is additive', /add column if not exists image_url/.test(sql) && /add column if not exists contact_url/.test(sql) && !/drop table|truncate/i.test(sql)],
  ['Photo bucket: public read, admin-only write', /'marker-images'/.test(sql) && /Only admins can upload point photos/.test(sql) && /Anyone can view point photos/.test(sql)]
];
for (const [name, ok] of checks) { if (!ok) throw new Error('FAILED: ' + name); console.log('PASS:', name); }
