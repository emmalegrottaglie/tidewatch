import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOURCES, SourceError, ARCHIVE_STOPPED, skipArchiveGap, benchmarkFrom } from '../site/js/sources.js';
import { analyze } from '../site/js/analysis.js';
import { summarizeAccount } from '../site/js/account-core.js';

const HOUR = 3600_000, DAY = 24 * HOUR;
const post = (createdAt, upvotes = 10) => ({ id: String(createdAt), createdAt, metrics: { upvotes, comments: 1 }, author: 'a', excludeFromPerformance: false });
/** Four weeks with one comment every half hour up to the stop, read `after` ms later. */
const read = (after, extra = []) => {
  const start = ARCHIVE_STOPPED - 28 * DAY, timestamps = [];
  for (let t = start; t < ARCHIVE_STOPPED; t += HOUR / 2) timestamps.push(t);
  return { posts: [], activity: { timestamps: [...timestamps, ...extra], intervals: [[start, ARCHIVE_STOPPED + after]], label: 'comments per hour' } };
};
const covered = (d) => d.activity.intervals.reduce((s, [a, b]) => s + b - a, 0);

test('hours after the archive stopped are not counted as hours when nobody was online', () => {
  const rates = (d) => analyze(d, { timeZone: 'UTC', now: ARCHIVE_STOPPED + 4 * DAY }).activity.rate;
  const spread = (r) => Math.min(...r) / Math.max(...r);
  assert.ok(spread(rates(read(3.5 * DAY))) < 0.9, 'uncorrected, the steady audience looks uneven');
  const fixed = skipArchiveGap(read(3.5 * DAY));
  assert.ok(spread(rates(fixed)) > 0.97);
  assert.equal(covered(fixed), 28 * DAY);
  assert.equal(fixed.archiveStopped, ARCHIVE_STOPPED);
  assert.deepEqual(skipArchiveGap(fixed).activity.intervals, fixed.activity.intervals, 'correcting twice changes nothing');
});

test('the note on how much activity was read leaves the silent hours out', () => {
  const notes = ['The comment activity view covers 31.5 days of the last 36, because it is busy.', 'Another note.'];
  assert.deepEqual(skipArchiveGap({ ...read(3.5 * DAY), notes }).notes, ['The comment activity view covers 28.0 days of the last 36, because it is busy.', 'Another note.']);
});

test('coverage resumes with the first thing recorded after the stop', () => {
  const back = ARCHIVE_STOPPED + 10 * DAY;
  const d = skipArchiveGap(read(12 * DAY, [back + HOUR, back]));
  assert.deepEqual(d.activity.intervals.at(-1), [back, ARCHIVE_STOPPED + 12 * DAY]);
  assert.equal(covered(d), 30 * DAY);
  assert.equal(d.archiveStopped, null);
});

test('reads from before the stop keep their coverage', () => {
  const d = read(-DAY);
  assert.deepEqual(skipArchiveGap(d).activity, d.activity);
  assert.equal(skipArchiveGap(d).archiveStopped, undefined);
});

test('posts that missed the second visit are left out of scores and comparisons', () => {
  const early = post(ARCHIVE_STOPPED - 3 * DAY, 50), late = post(ARCHIVE_STOPPED - DAY, 1);
  const d = skipArchiveGap({ ...read(4 * DAY), posts: [early, late] });
  assert.deepEqual(d.posts.map((p) => p.excludeFromPerformance), [false, true]);
  assert.deepEqual(benchmarkFrom(d, ARCHIVE_STOPPED + 5 * DAY), [50]);
  const mine = [{ ...late, subreddit: 'x', upvotes: 1, title: '', kind: 'Text', unsettled: true }];
  const { overview } = summarizeAccount(mine, new Map([['x', [1, 2]]]), { now: ARCHIVE_STOPPED + 9 * DAY });
  assert.equal(overview.compared, 0);
  assert.equal(overview.young, 1);
});

test('a saved copy is scored as of when it was read', () => {
  const fetchedAt = Date.now() - 10 * DAY;
  const d = { posts: [post(fetchedAt - 5 * DAY), post(fetchedAt - DAY)], snapshot: { fetchedAt } };
  assert.equal(analyze(d, { timeZone: 'UTC', minAgeHours: 48 }).counts.eligible, 1);
  assert.equal(benchmarkFrom(d).length, 1);
});

test('a saved copy is used for 30 days without asking the archive', async (t) => {
  const now = Date.now(), asked = [];
  const subs = { fresh: { fetchedAt: now - 20 * DAY }, old: { fetchedAt: now - 31 * DAY } };
  t.mock.method(globalThis, 'fetch', async (url) => {
    asked.push(String(url));
    if (url === 'data/reddit/index.json') return Response.json({ subs });
    if (String(url).startsWith('data/reddit/')) return Response.json({ posts: [], fetchedAt: 1 });
    return Response.json({ data: null, error: 'Technical difficulties' }, { status: 400 });
  });
  const copy = await SOURCES.reddit.fetch('fresh', {});
  assert.equal(copy.snapshot.fetchedAt, subs.fresh.fetchedAt);
  assert.ok(!asked.some((u) => u.includes('arctic-shift')));
  await assert.rejects(SOURCES.reddit.fetch('old', {}), SourceError);
});
