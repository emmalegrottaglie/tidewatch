// Checks whether Tidewatch's best hours hold up on posts it hasn't seen.
//
//   node scripts/backtest-best-times.mjs <reddit-snapshot-dir> [--metric upvotes] [--top 18] [--tz Europe/Madrid]
//
// For each saved subreddit snapshot (data/public/reddit/*.json from the pipeline, or site/data/reddit
// locally), the posts are split by time three ways: the oldest 60%, 70% and 80% train each method and
// the remaining newest posts test it. A method's result is the average percentile rank, within the
// test posts, of test posts published in its `--top` best hours of the week: 0.5 is what any hour gets
// on average, higher means its best hours really did pick better-performing posts. Random sets of
// hours give the noise level, and a paired comparison says whether one method beats another by more
// than chance.

import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { scoreSlots, bestTimes, activityRate, percentileRanks, slotOf, smoothRing, metricValue, collapseGrid } from '../site/js/analysis.js';
import { argValue, isMain } from './util.mjs';

const SETTLE_MS = 48 * 3600_000;
const minMax = (v) => {
  const n = v.filter((x) => x !== null && Number.isFinite(x));
  const lo = Math.min(...n), hi = Math.max(...n);
  return v.map((x) => (x === null || !Number.isFinite(x) ? null : hi > lo ? (x - lo) / (hi - lo) : 0.5));
};

/** The methods compared, each trained on one set of posts and audience activity. */
export function methods(train, activity, { timeZone, metric }) {
  const byHour = collapseGrid(activity.rate, 'hour');
  const audience = activity.rate.map((r, s) => (r !== null ? r : byHour[s % 24] ?? 0));
  const grid = scoreSlots(train, { timeZone, metric });
  const values = train.map((p) => metricValue(p, metric));
  const threshold = [...values].sort((a, b) => b - a)[Math.floor(values.length * 0.1)];
  const topCounts = new Array(168).fill(0);
  train.forEach((p, i) => { if (values[i] >= threshold) topCounts[slotOf(p.createdAt, timeZone)] += 1; });
  return {
    'Tidewatch best-time score': bestTimes(grid, { rate: audience }, { audience: true }).score,
    'How posts did only': minMax(grid.score),
    'Audience activity only': minMax(audience),
    'Where top 10% posts were created': minMax(smoothRing(topCounts)),
  };
}

let seed = 7;
const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

export async function backtest(dir, { metric = 'upvotes', top = 18, timeZone = 'Europe/Madrid' } = {}) {
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json') && f !== 'index.json');
  const cases = []; // { sub, results: { method: value }, random: [values] }
  for (const file of files) {
    const data = JSON.parse(await readFile(join(dir, file), 'utf8'));
    const posts = data.posts.filter((p) => !p.excludeFromPerformance && p.createdAt <= data.fetchedAt - SETTLE_MS);
    if (posts.length < 200 || !data.activity?.timestamps?.length) continue;
    const t0 = Math.min(...posts.map((p) => p.createdAt)), t1 = Math.max(...posts.map((p) => p.createdAt));
    for (const share of [0.6, 0.7, 0.8]) {
      const cut = t0 + share * (t1 - t0);
      const train = posts.filter((p) => p.createdAt < cut), test = posts.filter((p) => p.createdAt >= cut);
      if (test.length < 50) continue;
      const activity = activityRate(
        data.activity.timestamps.filter((t) => t < cut),
        data.activity.intervals.map(([a, b]) => [a, Math.min(b, cut)]).filter(([a, b]) => b > a),
        timeZone);
      const ranks = percentileRanks(test.map((p) => metricValue(p, metric)));
      const slots = test.map((p) => slotOf(p.createdAt, timeZone));
      const score = (chosen) => {
        let sum = 0, n = 0;
        slots.forEach((s, i) => { if (chosen.has(s)) { sum += ranks[i]; n += 1; } });
        return n ? sum / n : 0.5;
      };
      const results = {};
      for (const [name, scores] of Object.entries(methods(train, activity, { timeZone, metric }))) {
        const best = scores.map((v, s) => [v ?? -1, s]).sort((a, b) => b[0] - a[0]).slice(0, top).map(([, s]) => s);
        results[name] = score(new Set(best));
      }
      const randomScores = Array.from({ length: 400 }, () => {
        const chosen = new Set();
        while (chosen.size < top) chosen.add(Math.floor(random() * 168));
        return score(chosen);
      });
      cases.push({ sub: data.profile.name, results, random: randomScores });
    }
  }
  return cases;
}

/** Average per method, its distance from random in noise units, and a paired t against the first method. */
export function summarize(cases) {
  const names = Object.keys(cases[0].results);
  const randomAverages = cases[0].random.map((_, k) => cases.reduce((t, c) => t + c.random[k], 0) / cases.length);
  const mean = randomAverages.reduce((a, b) => a + b, 0) / randomAverages.length;
  const sd = Math.sqrt(randomAverages.reduce((a, b) => a + (b - mean) ** 2, 0) / randomAverages.length);
  const subs = [...new Set(cases.map((c) => c.sub))];
  const perSub = (name) => subs.map((s) => { const v = cases.filter((c) => c.sub === s).map((c) => c.results[name]); return v.reduce((a, b) => a + b, 0) / v.length; });
  const base = perSub(names[0]);
  return {
    subreddits: subs.length, cases: cases.length, random: { mean, sd },
    methods: names.map((name) => {
      const values = perSub(name);
      const avg = cases.reduce((t, c) => t + c.results[name], 0) / cases.length;
      const diffs = values.map((v, i) => v - base[i]);
      const dMean = diffs.reduce((a, b) => a + b, 0) / diffs.length;
      const dSd = Math.sqrt(diffs.reduce((a, b) => a + (b - dMean) ** 2, 0) / Math.max(1, diffs.length - 1));
      return { name, average: avg, sdAboveRandom: (avg - mean) / sd, pairedT: dSd ? dMean / (dSd / Math.sqrt(diffs.length)) : 0 };
    }),
  };
}

if (isMain(import.meta.url)) {
  const dir = process.argv[2];
  if (!dir) { console.error('usage: node scripts/backtest-best-times.mjs <reddit-snapshot-dir> [--metric upvotes] [--top 18] [--tz Europe/Madrid]'); process.exit(2); }
  const opts = { metric: argValue('--metric', 'upvotes'), top: Number(argValue('--top', 18)), timeZone: argValue('--tz', 'Europe/Madrid') };
  const s = summarize(await backtest(dir, opts));
  console.log(`${s.subreddits} subreddits, ${s.cases} train/test splits, ${opts.metric}, best ${opts.top} hours of the week.`);
  console.log(`Random hours: ${s.random.mean.toFixed(3)} (noise level ${s.random.sd.toFixed(3)})`);
  for (const m of s.methods) {
    console.log(`${m.name.padEnd(34)} ${m.average.toFixed(3)}  ${m.sdAboveRandom.toFixed(1)}x noise above random  paired t vs first ${m.pairedT.toFixed(2)}`);
  }
}
