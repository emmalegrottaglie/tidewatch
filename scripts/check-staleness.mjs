// How fast do a subreddit's active hours change? Compares comments (or sampled posts) per hour in the
// older and the newer half of each saved copy, and next to it two sets of alternating days from the
// same period. The alternating days are no time apart, so their agreement is what sampling noise
// alone allows; if the two halves agree as well as that, no change over time was detected.
//
//   node scripts/check-staleness.mjs <reddit-snapshot-dir> [--tz Europe/Madrid] [--subs a,b,c]
//
// Prints one row per subreddit and the medians, for hour of the day (24 values) and hour of the week
// (168 values, at least 80 covered in both sets). Hours after the archive stopped are left out.

import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { activityRate } from '../site/js/analysis.js';
import { skipArchiveGap } from '../site/js/sources.js';
import { argValue, isMain } from './util.mjs';

const DAY = 86_400_000;
const median = (xs) => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };

/** Pearson correlation over the positions where both lists have a value; null below `min` of them. */
export function correlation(a, b, min = 2) {
  const at = a.map((_, i) => i).filter((i) => a[i] !== null && b[i] !== null);
  if (at.length < min) return null;
  const mean = (x) => at.reduce((s, i) => s + x[i], 0) / at.length;
  const ma = mean(a), mb = mean(b);
  let ab = 0, aa = 0, bb = 0;
  for (const i of at) { ab += (a[i] - ma) * (b[i] - mb); aa += (a[i] - ma) ** 2; bb += (b[i] - mb) ** 2; }
  return aa && bb ? ab / Math.sqrt(aa * bb) : null;
}

const byHourOfDay = (rate) => Array.from({ length: 24 }, (_, h) => {
  const v = rate.filter((x, i) => i % 24 === h && x !== null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
});

/** Agreement of the older with the newer half, and of alternating days, for one saved copy. */
export function staleness(data, timeZone) {
  const { activity } = skipArchiveGap(data);
  const start = Math.min(...activity.intervals.map(([a]) => a)), end = Math.max(...activity.intervals.map(([, b]) => b)), mid = (start + end) / 2;
  const days = Array.from({ length: Math.ceil((end - start) / DAY) }, (_, i) => [start + i * DAY, Math.min(end, start + (i + 1) * DAY)]);
  const rateIn = (windows) => activityRate(
    activity.timestamps.filter((t) => windows.some(([a, b]) => t >= a && t < b)),
    windows.flatMap(([lo, hi]) => activity.intervals.map(([a, b]) => [Math.max(a, lo), Math.min(b, hi)])).filter(([a, b]) => b > a), timeZone).rate;
  const [older, newer, even, odd] = [[[start, mid]], [[mid, end]], days.filter((_, i) => i % 2 === 0), days.filter((_, i) => i % 2)].map(rateIn);
  return {
    daysApart: (end - start) / 2 / DAY, // between the middles of the two halves
    day: correlation(byHourOfDay(older), byHourOfDay(newer), 20),
    dayNoise: correlation(byHourOfDay(even), byHourOfDay(odd), 20),
    week: correlation(older, newer, 80),
    weekNoise: correlation(even, odd, 80),
  };
}

if (isMain(import.meta.url)) {
  const dir = process.argv[2];
  if (!dir) { console.error('usage: node scripts/check-staleness.mjs <reddit-snapshot-dir> [--tz Europe/Madrid] [--subs a,b,c]'); process.exit(2); }
  const timeZone = argValue('--tz', 'Europe/Madrid'), only = argValue('--subs', null)?.toLowerCase().split(',');
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json') && f !== 'index.json' && (!only || only.includes(f.slice(0, -5))));
  const show = (x) => (x === null ? '   -' : x.toFixed(2).padStart(5)), rows = [];
  console.log('subreddit                days apart | hour of day: halves, alternating days | hour of week: halves, alternating days');
  for (const file of files) {
    const r = staleness(JSON.parse(await readFile(join(dir, file), 'utf8')), timeZone);
    rows.push(r);
    console.log(file.slice(0, -5).padEnd(24), r.daysApart.toFixed(0).padStart(6), '    |', show(r.day), show(r.dayNoise), '|', show(r.week), show(r.weekNoise));
  }
  const both = (a, b) => rows.filter((r) => r[a] !== null && r[b] !== null);
  for (const [name, a, b] of [['hour of day', 'day', 'dayNoise'], ['hour of week', 'week', 'weekNoise']]) {
    const kept = both(a, b);
    console.log(`${name}: ${kept.length} of ${rows.length} subreddits, median halves ${show(median(kept.map((r) => r[a])))}, alternating days ${show(median(kept.map((r) => r[b])))}, median difference ${show(median(kept.map((r) => r[a] - r[b])))}, days apart ${Math.min(...kept.map((r) => r.daysApart)).toFixed(0)} to ${Math.max(...kept.map((r) => r.daysApart)).toFixed(0)} (median ${median(kept.map((r) => r.daysApart)).toFixed(0)})`);
  }
}
