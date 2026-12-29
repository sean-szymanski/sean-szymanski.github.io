// Turns raw Strava activity lists into content/training/sessions.csv (what the /training page reads).
//
// To refresh the dashboard: open Claude Code with the Strava connector on and say
// "refresh my training dashboard". Claude saves Strava's activity lists (imperial units) as
// .json/.txt files in a temporary folder, then runs:
//     node scripts/training-data.mjs <that folder>
//
// Only date, sport, distance, climbing and time are kept. No places, routes, start times or names.
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
if (!dir) throw new Error('Usage: node scripts/training-data.mjs <folder with Strava activity lists>');

const SPORT = {
  Ride: 'road', GravelRide: 'road', VirtualRide: 'road', MountainBikeRide: 'mtb',
  Run: 'run', TrailRun: 'run', VirtualRun: 'run', RockClimbing: 'climb', Hike: 'hike',
  AlpineSki: 'other', BackcountrySki: 'other',
};
const MIXED_UP = { 15111756700: 'climb' }; // "Maple Cutthroat": a climb logged as a workout
const MAX_FT_PER_MILE = 1200; // steeper than this on average = GPS error, so its climbing is not counted

const all = new Map();
for (const f of fs.readdirSync(dir).filter((f) => /\.(json|txt)$/.test(f))) {
  let j;
  try { j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { continue; }
  if (!j.activities || j.value_units?.distance !== 'miles') continue;
  for (const a of j.activities) all.set(a.id, a);
}
const list = [...all.values()].sort((a, b) => a.start_local.localeCompare(b.start_local));

// Same outing recorded twice (watch + phone): the times overlap, so keep only the one with more miles.
const start = (a) => Date.parse(a.start_local + 'Z') / 1000;
const drop = new Set();
list.forEach((a, i) => {
  for (const b of list.slice(i + 1, i + 6)) {
    if (drop.has(a.id) || drop.has(b.id)) continue;
    if (start(b) < start(a) + a.summary.moving_time - 120) {
      const loser = b.summary.distance > a.summary.distance ? a : b;
      drop.add(loser.id);
      console.log('double recording dropped:', loser.start_local, loser.sport_type, loser.name, loser.summary.distance, 'mi | kept', (loser === a ? b : a).start_local, (loser === a ? b : a).name, (loser === a ? b : a).summary.distance, 'mi');
    }
  }
});

const rows = list.filter((a) => !drop.has(a.id)).map((a) => {
  const s = a.summary;
  const sport = MIXED_UP[a.id] ?? SPORT[a.sport_type] ?? 'other';
  // Climbing and lift skiing: GPS distance and height are meaningless, so only time counts.
  const gps = sport !== 'climb' && a.sport_type !== 'AlpineSki';
  const real = gps && a.sport_type !== 'VirtualRide' && s.elevation_gain <= MAX_FT_PER_MILE * s.distance;
  if (gps && !real && s.elevation_gain > 300 && a.sport_type !== 'VirtualRide') console.log('climbing ignored (GPS error):', a.start_local, a.name, s.distance, s.elevation_gain);
  const out = sport === 'climb' ? Math.min(s.elapsed_time, 14 * 3600) : s.moving_time; // climbing "time out", overnight trips capped at 14 h
  return [a.start_local.slice(0, 10), sport, gps ? +s.distance.toFixed(1) : 0, real ? Math.round(s.elevation_gain) : 0, Math.round(s.moving_time / 60), Math.round(out / 60)].join(',');
});
fs.writeFileSync('content/training/sessions.csv', 'date,sport,miles,feet,minutes,minutes_out\n' + rows.join('\n') + '\n');
console.log(`${rows.length} sessions written, ${drop.size} double recordings dropped`);
