// Checks whether Tidewatch's best hours hold up on posts it hasn't seen.
//
//   node scripts/backtest-best-times.mjs <reddit-snapshot-dir> [--metric upvotes] [--top 18] [--tz Europe/Madrid] [--subs a,b,c] [--shrink 2]
//
// For each saved subreddit snapshot (data/reddit/*.json as published with the site, or
// data/public/reddit from the pipeline), the posts are split by time three ways: the oldest 60%,
// 70% and 80% train each method and the remaining newest posts test it. Each method picks its
// `--top` best hours of the week, and the test posts published in those hours are scored three ways:
//
//  - "same poster": each test post's percentile rank minus its author's average rank over the
//    test period, plus 0.5 (authors with at least two test posts only). This is the question a
//    poster cares about: does the same person do better in these hours than in their other hours?
//    0.5 is what any set of hours gets on average.
//  - "beat own usual": the share of those posts that did better than their author's average.
//  - "any post": the plain percentile rank among all test posts. Habitual posters inflate this
//    one: if a popular regular always posts at 10pm, 10pm "predicts" good posts without the hour
//    doing anything.
//
// Random sets of hours give the noise level, and t statistics (per subreddit averages) say whether
// a method beats random hours, or the first method, by more than chance.

import { readdir, readFile } from 'node:fs/promises';
import { skipArchiveGap } from '../site/js/sources.js';
import { join } from 'node:path';
import { scoreSlots, bestTimes, activityRate, percentileRanks, slotOf, smoothRing, metricValue, collapseGrid } from '../site/js/analysis.js';
import { argValue, isMain } from './util.mjs';

const SETTLE_MS = 48 * 3600_000;
const RANDOM_SETS = 400;
const minMax = (v) => {
  const n = v.filter((x) => x !== null && Number.isFinite(x));
  const lo = Math.min(...n), hi = Math.max(...n);
  return v.map((x) => (x === null || !Number.isFinite(x) ? null : hi > lo ? (x - lo) / (hi - lo) : 0.5));
};
const authorOf = (p) => (p.author && p.author !== '[deleted]' ? p.author : null);

/** The methods compared, each trained on one set of posts and audience activity. */
export function methods(train, activity, { timeZone, metric, shrink = 2 }) {
  const byHour = collapseGrid(activity.rate, 'hour');
  const audience = activity.rate.map((r, s) => (r !== null ? r : byHour[s % 24] ?? 0));
  const grid = scoreSlots(train, { timeZone, metric, shrink });
  const rawGrid = scoreSlots(train, { timeZone, metric, byAuthor: false });
  const values = train.map((p) => metricValue(p, metric));
  const threshold = [...values].sort((a, b) => b - a)[Math.floor(values.length * 0.1)];
  const topCounts = new Array(168).fill(0);
  train.forEach((p, i) => { if (values[i] >= threshold) topCounts[slotOf(p.createdAt, timeZone)] += 1; });
  return {
    'Tidewatch best-time score': bestTimes(grid, { rate: audience }, { audience: true }).score,
    'Audience activity only': minMax(audience),
    'How posts did (same poster)': minMax(grid.score),
    'How posts did (any post)': minMax(rawGrid.score),
    'Where top 10% posts were created': minMax(smoothRing(topCounts)),
  };
}

let seed = 7;
const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

export async function backtest(dir, { metric = 'upvotes', top = 18, timeZone = 'Europe/Madrid', subs = null, shrink = 2 } = {}) {
  const wanted = subs ? new Set(subs.map((s) => s.toLowerCase())) : null;
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json') && f !== 'index.json' && (!wanted || wanted.has(f.slice(0, -5).toLowerCase())));
  const cases = []; // { sub, results: { method: { samePoster, beatOwn, anyPost } }, random: [same] }
  for (const file of files) {
    const data = skipArchiveGap(JSON.parse(await readFile(join(dir, file), 'utf8')));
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
      const authors = test.map(authorOf);
      // Each test post against its author's average rank over all their test posts (itself included).
      const perAuthor = {}, rankSum = {};
      authors.forEach((a, i) => { if (a) { perAuthor[a] = (perAuthor[a] || 0) + 1; rankSum[a] = (rankSum[a] || 0) + ranks[i]; } });
      const own = ranks.map((r, i) => (authors[i] ? r - rankSum[authors[i]] / perAuthor[authors[i]] + 0.5 : r));
      const repeat = authors.map((a) => Boolean(a) && perAuthor[a] >= 2);
      const slots = test.map((p) => slotOf(p.createdAt, timeZone));
      const score = (chosen) => {
        let any = 0, nAny = 0, same = 0, beat = 0, nSame = 0;
        slots.forEach((s, i) => {
          if (!chosen.has(s)) return;
          any += ranks[i]; nAny += 1;
          if (repeat[i]) { same += own[i]; beat += own[i] > 0.5 ? 1 : 0; nSame += 1; }
        });
        return { samePoster: nSame ? same / nSame : 0.5, beatOwn: nSame ? beat / nSame : 0.5, anyPost: nAny ? any / nAny : 0.5 };
      };
      const results = {};
      for (const [name, scores] of Object.entries(methods(train, activity, { timeZone, metric, shrink }))) {
        const best = scores.map((v, s) => [v ?? -1, s]).sort((a, b) => b[0] - a[0]).slice(0, top).map(([, s]) => s);
        results[name] = score(new Set(best));
      }
      const randomScores = Array.from({ length: RANDOM_SETS }, () => {
        const chosen = new Set();
        while (chosen.size < top) chosen.add(Math.floor(random() * 168));
        return score(chosen);
      });
      cases.push({ sub: data.profile.name, results, random: randomScores });
    }
  }
  return cases;
}

const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const tStat = (diffs) => {
  const m = mean(diffs);
  const sd = Math.sqrt(diffs.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, diffs.length - 1));
  return sd ? m / (sd / Math.sqrt(diffs.length)) : 0;
};

/**
 * For each measure: random hours' average and noise level, then per method its average, distance
 * from random in noise units, t against random hours and paired t against the first method (both
 * across subreddits, each subreddit's splits averaged first).
 */
export function summarize(cases) {
  const names = Object.keys(cases[0].results);
  const subs = [...new Set(cases.map((c) => c.sub))];
  const perSub = (get) => subs.map((s) => mean(cases.filter((c) => c.sub === s).map(get)));
  const measures = {};
  for (const key of ['samePoster', 'beatOwn', 'anyPost']) {
    const randomAverages = cases[0].random.map((_, k) => mean(cases.map((c) => c.random[k][key])));
    const rMean = mean(randomAverages);
    const rSd = Math.sqrt(mean(randomAverages.map((x) => (x - rMean) ** 2)));
    const randomPerSub = perSub((c) => mean(c.random.map((r) => r[key])));
    const base = perSub((c) => c.results[names[0]][key]);
    measures[key] = {
      random: { mean: rMean, sd: rSd },
      methods: names.map((name) => {
        const values = perSub((c) => c.results[name][key]);
        const average = mean(cases.map((c) => c.results[name][key]));
        return {
          name, average, sdAboveRandom: (average - rMean) / rSd,
          tVsRandom: tStat(values.map((v, i) => v - randomPerSub[i])),
          pairedT: tStat(values.map((v, i) => v - base[i])),
        };
      }),
    };
  }
  return { subreddits: subs.length, cases: cases.length, measures };
}

const LABELS = { samePoster: 'Same poster (rank vs own usual, 0.5 = no change)', beatOwn: 'Beat own usual (share of posts)', anyPost: 'Any post (plain rank, inflated by habitual posters)' };

if (isMain(import.meta.url)) {
  const dir = process.argv[2];
  if (!dir) { console.error('usage: node scripts/backtest-best-times.mjs <reddit-snapshot-dir> [--metric upvotes] [--top 18] [--tz Europe/Madrid] [--subs a,b,c] [--shrink 2]'); process.exit(2); }
  const subsArg = argValue('--subs', '');
  const opts = { metric: argValue('--metric', 'upvotes'), top: Number(argValue('--top', 18)), timeZone: argValue('--tz', 'Europe/Madrid'), subs: subsArg ? subsArg.split(',') : null, shrink: Number(argValue('--shrink', 2)) };
  const s = summarize(await backtest(dir, opts));
  console.log(`${s.subreddits} subreddits, ${s.cases} train/test splits, ${opts.metric}, best ${opts.top} hours of the week, author shrink ${opts.shrink}.`);
  for (const [key, m] of Object.entries(s.measures)) {
    console.log(`\n${LABELS[key]}: random hours ${m.random.mean.toFixed(3)} (noise level ${m.random.sd.toFixed(4)})`);
    for (const x of m.methods) {
      console.log(`  ${x.name.padEnd(34)} ${x.average.toFixed(3)}  ${x.sdAboveRandom.toFixed(1).padStart(5)}x noise  t vs random ${x.tVsRandom.toFixed(2).padStart(5)}  t vs first ${x.pairedT.toFixed(2)}`);
    }
  }
}
