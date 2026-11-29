const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const dashboard = fs.readFileSync(path.join(__dirname, '..', 'student', 'student-dashboard.js'), 'utf8');
const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase-setup.sql'), 'utf8');
const checks = [
  ['Supabase project config is included', /SMARTKBU_SUPABASE_CONFIG/.test(html)],
  ['Supabase client is loaded before map logic', html.indexOf('student/supabase-client.js') < html.indexOf('SMART KBU · Shared, real-time 3D Safety Map')],
  ['shared marker table is queried', /from\("safety_markers"\)/.test(html)],
  ['Realtime subscription listens for database changes', /postgres_changes/.test(html)],
  ['admin-only placement control is role gated', /safetyAdmin\(\).*?Add Marker/s.test(html)],
  ['placement mode captures 3D map position', /safetyPlacement&&safetyAdmin\(\)/.test(html)],
  ['four safety marker types are supported', ['safe','danger','assembly','info'].every(x => new RegExp(x+':\{label:').test(html))],
  ['marker details panel exists', /function safetyShowInfo\(data\)/.test(html)],
  ['admin login uses Supabase Auth', /signInWithPassword/.test(dashboard)],
  ['admin authorization checks protected app metadata', /app_metadata.role !== "admin"/.test(dashboard)],
  ['RLS restricts writes to admin claim', /auth\.jwt\(\).*app_metadata.*role.*admin/s.test(sql)],
  ['Realtime publication is configured', /supabase_realtime/.test(sql)]
];
for (const [name, ok] of checks) {
  if (!ok) throw new Error('FAILED: ' + name);
  console.log('PASS:', name);
}
