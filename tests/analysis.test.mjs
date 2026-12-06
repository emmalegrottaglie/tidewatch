import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  trustOf, withinAuthor,
  dayHour, slotOf, median, smoothRing, exposureHours, scoreSlots, activityRate,
  rankSlots, bestPerDay, phrases, groupBy, analyze, metricValue, hourLabel, tokenize, gridToCSV, percentileRanks,
  bestTimes, collapseGrid, MAX_PERFORMANCE_WEIGHT,
} from '../site/js/analysis.js';

const HOUR = 3600_000;
// 2026-11-01 00:00 UTC is a Sunday.
const SUNDAY = Date.UTC(2026, 10, 1);
const at = (day, hour, week = 0) => SUNDAY + (week * 7 + day) * 24 * HOUR + hour * HOUR + 60_000;
const post = (createdAt, likes, extra = {}) => ({ id: String(createdAt) + likes, createdAt, metrics: { likes }, ...extra });

test('dayHour resolves weekday and hour in UTC and other zones', () => {
  assert.deepEqual(dayHour(SUNDAY, 'UTC'), { day: 0, hour: 0 });
  // Sunday 00:00 UTC is Saturday 20:00 in New York (EDT ended 2026-11-01 06:00 UTC, so it's still EDT, UTC-4).
  assert.deepEqual(dayHour(SUNDAY, 'America/New_York'), { day: 6, hour: 20 });
  // Tokyo is UTC+9.
  assert.deepEqual(dayHour(SUNDAY, 'Asia/Tokyo'), { day: 0, hour: 9 });
  assert.equal(slotOf(at(2, 17), 'UTC'), 2 * 24 + 17);
});

test('median handles odd, even and empty input', () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(median([]), 0);
});

test('smoothRing wraps Saturday night into Sunday morning and keeps the total', () => {
  const v = new Array(168).fill(0);
  v[0] = 4;
  const s = smoothRing(v);
  assert.equal(s[0], 2);
  assert.equal(s[1], 1);
  assert.equal(s[167], 1);
  assert.equal(s.reduce((a, b) => a + b, 0), 4);
});

test('exposureHours counts partial hours and full weeks', () => {
  const e = exposureHours([[SUNDAY, SUNDAY + 7 * 24 * HOUR]], 'UTC');
  assert.ok(e.every((x) => Math.abs(x - 1) < 1e-9));
  const half = exposureHours([[SUNDAY + 30 * 60_000, SUNDAY + HOUR]], 'UTC');
  assert.equal(half[0], 0.5);
  assert.equal(half.reduce((a, b) => a + b, 0), 0.5);
});

test('scoreSlots finds the hour where posts do better, not the hour with most posts', () => {
  const posts = [];
  // 20 ordinary posts on Monday 09:00 with 10 likes each.
  for (let w = 0; w < 20; w++) posts.push(post(at(1, 9, w % 4) + w, 10));
  // 8 strong posts on Thursday 18:00 with 40 likes each.
  for (let w = 0; w < 8; w++) posts.push(post(at(4, 18, w % 4) + w, 40));
  const g = scoreSlots(posts, { timeZone: 'UTC', metric: 'likes' });
  assert.ok(g.valid);
  const best = rankSlots(g.score, 1)[0];
  assert.equal(best.day, 4);
  assert.equal(best.hour, 18);
  // Monday 09:00 is busier but below average.
  assert.ok(g.score[1 * 24 + 9] < 50);
  assert.ok(g.score[4 * 24 + 18] > 50);
});

test('a single viral post cannot win alone', () => {
  const posts = [];
  for (let w = 0; w < 12; w++) posts.push(post(at(3, 12, w % 4) + w, 30)); // steady strong Wednesday noon
  for (let w = 0; w < 30; w++) posts.push(post(at(w % 7, (w * 5) % 24, 1) + w, 10)); // background
  posts.push(post(at(6, 3), 100000)); // one viral post Saturday 03:00
  const g = scoreSlots(posts, { timeZone: 'UTC', metric: 'likes' });
  const best = rankSlots(g.score, 1)[0];
  assert.equal(best.slot, 3 * 24 + 12);
});

test('scoreSlots reports invalid when every post has zero engagement', () => {
  const g = scoreSlots([post(at(1, 1), 0), post(at(2, 2), 0)], { timeZone: 'UTC', metric: 'likes' });
  assert.equal(g.valid, false);
});

test('activityRate divides by exposure and leaves uncovered hours empty', () => {
  const interval = [[at(1, 0), at(1, 0) + 24 * HOUR]]; // only Monday covered
  const ts = [at(1, 10), at(1, 10) + 5, at(1, 11)];
  const a = activityRate(ts, interval, 'UTC');
  assert.equal(a.rate[0], null); // Sunday 00:00 not covered
  assert.ok(a.rate[24 + 10] > a.rate[24 + 3]);
  assert.equal(a.counts[24 + 10], 2);
});

test('bestPerDay returns the top hour for each weekday', () => {
  const scores = new Array(168).fill(1);
  scores[2 * 24 + 7] = 3;
  const per = bestPerDay(scores);
  assert.equal(per.length, 7);
  assert.equal(per[2].hour, 7);
  assert.equal(per[0].hour, 0); // ties resolve to the earliest hour
});

test('metricValue sums interactions for engagement but ignores views', () => {
  const p = { metrics: { likes: 3, comments: 2, views: 1000 } };
  assert.equal(metricValue(p, 'engagement'), 5);
  assert.equal(metricValue(p, 'comments'), 2);
  assert.equal(metricValue(p, 'missing'), 0);
});

test('phrases counts each phrase once per post and drops stopwords from single words', () => {
  const posts = [
    { title: 'How do you edit film photos' },
    { title: 'How do you store film negatives? film film' },
    { title: 'Best film stock' },
  ];
  const p = phrases(posts, { minCount: 2 });
  assert.deepEqual(p[1][0], { text: 'film', count: 3 });
  assert.ok(p[3].some((x) => x.text === 'how do you' && x.count === 2));
  assert.ok(!p[1].some((x) => x.text === 'you'));
});

test('tokenize strips links and keeps apostrophes', () => {
  assert.deepEqual(tokenize("Don't miss https://x.com/a it's fine"), ["don't", 'miss', "it's", 'fine']);
});

test('groupBy computes share and average', () => {
  const posts = [post(1, 10, { domain: 'a.com' }), post(2, 20, { domain: 'a.com' }), post(3, 30, { domain: 'b.com' })];
  const g = groupBy(posts, (p) => p.domain, 'likes');
  assert.equal(g[0].name, 'a.com');
  assert.equal(g[0].avg, 15);
  assert.ok(Math.abs(g[0].share - 2 / 3) < 1e-9);
});

test('analyze excludes posts younger than the minimum age and falls back to activity', () => {
  const now = at(0, 0, 4);
  const posts = [post(now - 2 * HOUR, 500), post(now - 30 * HOUR, 5)];
  const r = analyze({
    posts,
    activity: { timestamps: [at(2, 20, 1), at(2, 20, 2), at(2, 21, 2)], intervals: [[at(0, 0, 0), now]], label: 'comments' },
  }, { timeZone: 'UTC', metric: 'likes', now });
  assert.equal(r.counts.eligible, 1);
  assert.equal(r.basis, 'activity');
  assert.equal(r.top[0].day, 2);
  assert.equal(r.top[0].hour, 20);
});

test('analyze only scores posts whose first day is inside the covered interval', () => {
  const now = at(0, 0, 3);
  const posts = [];
  for (let i = 0; i < 20; i++) posts.push(post(at(1, 10, 1) + i, 10));
  for (let i = 0; i < 20; i++) posts.push(post(at(1, 10, 0) + i, 10));
  const r = analyze({ posts, perfIntervals: [[at(0, 0, 1), now]] }, { timeZone: 'UTC', metric: 'likes', now });
  assert.equal(r.counts.eligible, 20);
});

test('hourLabel and CSV output', () => {
  assert.equal(hourLabel(0), '12 am');
  assert.equal(hourLabel(13), '1 pm');
  assert.equal(hourLabel(12, { style: 'range' }), '12:00 pm');
  assert.equal(hourLabel(7, { hour12: false }), '07:00');
  const posts = [];
  for (let i = 0; i < 20; i++) posts.push(post(at(i % 7, i % 24, 1), 5 + i));
  const r = analyze({ posts }, { timeZone: 'UTC', metric: 'likes', now: at(0, 0, 5) });
  const csv = gridToCSV(r).split('\n');
  assert.equal(csv.length, 169);
  assert.equal(csv[0], 'day,hour,best_time_score,avg_percentile_rank,posts_smoothed,activity_per_hour');
});

test('percentileRanks splits ties and averages to one half', () => {
  assert.deepEqual(percentileRanks([10, 20, 30]), [0, 0.5, 1]);
  assert.deepEqual(percentileRanks([1, 1, 5]), [0.25, 0.25, 1]);
  const r = percentileRanks([1, 1, 1, 1, 3000, 7, 2]);
  assert.ok(Math.abs(r.reduce((a, b) => a + b, 0) / r.length - 0.5) < 1e-9);
});

test('scores are graded on skewed data, unlike a capped ratio', () => {
  // Typical Reddit shape: most posts get 1 upvote. Hour A's posts get 3000, hour B's get 5.
  const posts = [];
  for (let i = 0; i < 40; i++) posts.push(post(at(i % 7, (i * 7) % 24, 2) + i, 1));
  for (let i = 0; i < 6; i++) posts.push(post(at(2, 9, i % 4) + i, 3000));
  for (let i = 0; i < 6; i++) posts.push(post(at(5, 15, i % 4) + i, 5));
  const g = scoreSlots(posts, { timeZone: 'UTC', metric: 'likes' });
  assert.ok(g.score[2 * 24 + 9] > g.score[5 * 24 + 15]);
  assert.ok(g.score[5 * 24 + 15] > 50);
});

test('reliability is high when the same hours win on different days and low for noise', () => {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const real = [], noise = [];
  for (let week = 0; week < 4; week++) {
    for (let day = 0; day < 7; day++) {
      for (let hour = 0; hour < 24; hour += 2) {
        // Evening posts really do better in `real`; `noise` has no pattern at all.
        real.push(post(at(day, hour, week), Math.round((hour >= 18 ? 50 : 10) * (0.5 + random()))));
        noise.push(post(at(day, hour, week), Math.round(30 * random())));
      }
    }
  }
  const r = scoreSlots(real, { timeZone: 'UTC', metric: 'likes' });
  const n = scoreSlots(noise, { timeZone: 'UTC', metric: 'likes' });
  assert.ok(r.reliability > 0.7, `real ${r.reliability}`);
  assert.ok(n.reliability < 0.4, `noise ${n.reliability}`);
});

test("withinAuthor measures each post against its author's usual rank", () => {
  // Each post is compared with the author's other posts, shrunk toward 0.5 by 2 pseudo-posts:
  // for a's 0.9 that is (0.7 + 1) / 3; an author's only post is compared with 0.5; null: untouched.
  const out = withinAuthor([0.9, 0.7, 0.2, 0.4], ['a', 'a', 'b', null]);
  assert.ok(Math.abs(out[0] - (0.9 - 1.7 / 3 + 0.5)) < 1e-9);
  assert.ok(Math.abs(out[1] - (0.7 - 1.9 / 3 + 0.5)) < 1e-9);
  assert.ok(Math.abs(out[2] - 0.2) < 1e-9);
  assert.equal(out[3], 0.4);
});

test('one account\'s own posts are scored on plain ranks', () => {
  const posts = [];
  for (let day = 0; day < 14; day++) for (let hour = 0; hour < 24; hour += 4) posts.push(post(at(day, hour), hour * 3 + day, { author: 'me' }));
  const opts = { timeZone: 'UTC', metric: 'likes', permutations: 0 };
  assert.deepEqual(scoreSlots(posts, opts).score, scoreSlots(posts, { ...opts, byAuthor: false }).score);
});

test('the consistency check does not depend on the viewer\'s time zone', () => {
  let seed = 3;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const posts = [];
  for (let day = 0; day < 21; day++) for (let hour = 0; hour < 24; hour += 2) posts.push(post(at(day, hour), Math.round((hour >= 18 ? 40 : 10) * (0.5 + random())), { author: `u${(day * 12 + hour) % 30}` }));
  const opts = { metric: 'likes', permutations: 0 };
  const utc = scoreSlots(posts, { ...opts, timeZone: 'UTC' }).reliability;
  // Tokyo has no daylight saving, so its grid is the UTC grid shifted by 9 hours.
  assert.ok(Math.abs(scoreSlots(posts, { ...opts, timeZone: 'Asia/Tokyo' }).reliability - utc) < 1e-9);
});

test("a regular's posting habit is not mistaken for a good hour, but a real hour effect still is", () => {
  let seed = 5;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const habit = [], real = [];
  for (let week = 0; week < 4; week++) {
    for (let day = 0; day < 7; day++) {
      // Habit: a popular regular always posts at 20h, a less popular one at 8h; hour itself does nothing.
      habit.push(post(at(day, 20, week), Math.round(60 * (0.5 + random())), { author: 'popular' }));
      habit.push(post(at(day, 8, week), Math.round(10 * (0.5 + random())), { author: 'quiet' }));
      for (let i = 0; i < 6; i++) habit.push(post(at(day, (i * 4 + 2) % 24, week), Math.round(30 * random()), { author: `u${week}-${day}-${i}` }));
      // Real effect: the same two people post at many hours and both do better in the evening.
      for (let hour = 0; hour < 24; hour += 3) {
        for (const [name, base] of [['popular', 60], ['quiet', 10]]) {
          real.push(post(at(day, hour, week), Math.round(base * (hour >= 18 ? 2 : 1) * (0.5 + random())), { author: name }));
        }
      }
    }
  }
  const opts = { timeZone: 'UTC', metric: 'likes' };
  assert.ok(trustOf(scoreSlots(habit, { ...opts, byAuthor: false })) > 0.3, 'raw ranks credit the habit');
  assert.equal(trustOf(scoreSlots(habit, opts)), 0, 'within-author ranks do not');
  assert.ok(trustOf(scoreSlots(real, opts)) > 0.3, 'a real hour effect survives');
  // Everyone posts once and evening posters happen to be stronger: no one shows the hour helped them.
  const oneOff = [];
  for (let week = 0; week < 4; week++) for (let day = 0; day < 7; day++) for (let hour = 0; hour < 24; hour += 3) {
    oneOff.push(post(at(day, hour, week), Math.round((hour >= 18 ? 60 : 10) * (0.5 + random())), { author: `o${week}-${day}-${hour}` }));
  }
  assert.equal(trustOf(scoreSlots(oneOff, opts)), 0, 'one-off posters prove nothing about the hour');
});

test('the permutation test sets a noise bar, so only a pattern above chance earns trust', () => {
  let seed = 11;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const real = [], noise = [];
  for (let week = 0; week < 3; week++) {
    for (let day = 0; day < 7; day++) {
      for (let hour = 0; hour < 24; hour += 3) {
        real.push(post(at(day, hour, week), Math.round((hour >= 18 ? 50 : 10) * (0.5 + random()))));
        noise.push(post(at(day, hour, week), Math.round(30 * random())));
      }
    }
  }
  const r = scoreSlots(real, { timeZone: 'UTC', metric: 'likes' });
  const n = scoreSlots(noise, { timeZone: 'UTC', metric: 'likes' });
  assert.ok(n.noiseLevel > 0 && n.noiseLevel < 1, `noise bar ${n.noiseLevel}`);
  assert.equal(trustOf(n) <= 0.1, true, `noise trust ${trustOf(n)}`);
  assert.ok(trustOf(r) > 0.5, `real trust ${trustOf(r)}`);
  // Same posts, same answer: the shuffles are seeded.
  assert.equal(scoreSlots(noise, { timeZone: 'UTC', metric: 'likes' }).noiseLevel, n.noiseLevel);
});

test('a thinly posted slot follows its hour of day instead of one lucky post', () => {
  const posts = [];
  // Every day at 20:00 does well, with three posts each.
  for (let day = 0; day < 7; day++) for (let i = 0; i < 3; i++) posts.push(post(at(day, 20, i) + i, 40));
  // Background posts at other hours.
  for (let i = 0; i < 60; i++) posts.push(post(at(i % 7, (i * 5) % 24 === 20 ? 3 : (i * 5) % 24, i % 4) + i, 10));
  // One lucky post on Tuesday 06:00.
  posts.push(post(at(2, 6, 1), 1000));
  const g = scoreSlots(posts, { timeZone: 'UTC', metric: 'likes' });
  assert.ok(g.score[2 * 24 + 20] > g.score[2 * 24 + 6]);
});

test('bestTimes follows the audience when performance is noise and caps its weight', () => {
  const activity = { rate: Array.from({ length: 168 }, (_, s) => (s % 24 === 21 ? 50 : 5)) };
  const grid = { valid: true, reliability: 0, score: Array.from({ length: 168 }, (_, s) => (s === 30 ? 90 : 50)) };
  const b = bestTimes(grid, activity, { audience: true });
  assert.equal(b.weight, 0);
  assert.equal(rankSlots(b.score, 1)[0].hour, 21);
  const strong = bestTimes({ ...grid, reliability: 1 }, activity, { audience: true });
  assert.equal(strong.weight, MAX_PERFORMANCE_WEIGHT);
  // Without an audience signal (one account's own posting times) performance decides alone.
  const solo = bestTimes(grid, activity, { audience: false });
  assert.equal(solo.weight, 1);
  assert.equal(rankSlots(solo.score, 1)[0].slot, 30);
  assert.equal(Math.max(...b.score), 100);
});

test('collapseGrid averages slots into hours and days', () => {
  const values = Array.from({ length: 168 }, (_, s) => (s % 24 === 5 ? 10 : 0));
  values[0] = null;
  assert.equal(collapseGrid(values, 'hour')[5], 10);
  assert.equal(collapseGrid(values, 'day')[1], 10 / 24);
  assert.equal(collapseGrid(values, 'day')[0], 10 / 23);
});

test('bestTimes fills hours the activity never covered from the same hour on other days', () => {
  const rate = Array.from({ length: 168 }, (_, s) => (s % 24 === 21 ? 50 : 5));
  rate[1 * 24 + 21] = null; // Monday 21:00 was never read
  const b = bestTimes({ valid: false }, { rate }, { audience: true });
  assert.equal(b.score[1 * 24 + 21], 100);
});

test('removalStats counts removals by who removed them, only when the data records them', async () => {
  const { removalStats } = await import('../site/js/analysis.js');
  assert.equal(removalStats({ posts: [post(at(0, 1), 3)] }), null);
  const data = { removalInfo: true, posts: [
    post(at(0, 1), 1, { removed: 'reddit' }), post(at(0, 2), 1, { removed: 'reddit' }),
    post(at(0, 3), 5, { removed: 'moderator' }), post(at(0, 4), 9), post(at(0, 5), 2, { author: 'AutoModerator' }),
  ] };
  assert.deepEqual(removalStats(data), { total: 4, reddit: 2, moderator: 1, redditShare: 0.5, moderatorShare: 0.25 });
});
