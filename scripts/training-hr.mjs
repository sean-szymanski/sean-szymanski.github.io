// Adds flat runs with heart rate to content/training/heart-rate.csv (the last graph on /training).
//
// For new runs, Claude saves Strava's time/distance/heart_rate streams (resolution 40) as
// hr-streams.json ({ "activity id": stream }) in the folder with the activity lists, then runs:
//     node scripts/training-hr.mjs <that folder>
// Runs already in the file are kept. Only date, miles, pace and average heart rate are saved.
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
if (!dir) throw new Error('Usage: node scripts/training-hr.mjs <folder with activity lists and hr-streams.json>');
const FILE = 'content/training/heart-rate.csv';
const MILE = 1609.34;

const all = new Map();
for (const f of fs.readdirSync(dir).filter((f) => /\.(json|txt)$/.test(f))) {
  let j;
  try { j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { continue; }
  for (const a of Array.isArray(j) ? j : j.activities ?? []) if (a.summary) all.set(a.id, a);
}
const streams = JSON.parse(fs.readFileSync(path.join(dir, 'hr-streams.json'), 'utf8'));
const old = fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf8').trim().split(/\r?\n/).slice(1) : [];
const rows = new Map(old.map((l) => [l.split(',').slice(0, 2).join(), l]));

for (const [id, s] of Object.entries(streams)) {
  const a = all.get(id), sum = a?.summary;
  // Flat road runs only. Very short runs are mostly warm-up, and heart rate drifts up on very long ones.
  if (!sum || a.sport_type !== 'Run' || !s.heart_rate) continue;
  if (sum.elevation_gain / sum.distance > 50 || sum.distance < 2.5 || sum.distance > 15) { console.log('skipped:', a.start_local.slice(0, 10), sum.distance, 'mi'); continue; }
  let m = 0, t = 0, beats = 0;
  for (let i = 1; i < s.time.length; i++) {
    const dt = s.time[i] - s.time[i - 1], dm = s.distance[i] - s.distance[i - 1];
    if (s.distance[i - 1] < 800 || dm / dt < 1.9) continue; // leave out the first half mile and stops
    m += dm; t += dt; beats += (dt * (s.heart_rate[i] + s.heart_rate[i - 1])) / 2;
  }
  const pace = Math.round((t / m) * MILE), key = [a.start_local.slice(0, 10), sum.distance.toFixed(1)].join();
  rows.set(key, `${key},${Math.floor(pace / 60)}:${String(pace % 60).padStart(2, '0')},${Math.round(beats / t)}`);
}
fs.writeFileSync(FILE, 'date,miles,pace,heart_rate\n' + [...rows.values()].sort().join('\n') + '\n');
console.log(`${rows.size} flat runs in ${FILE}`);
