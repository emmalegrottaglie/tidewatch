import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSchedule, scheduleToCSV, scheduleToICS, nextOccurrence, parseSubreddits, strengthOf } from '../site/js/planner-core.js';

const flat = (fill = 10) => new Array(168).fill(fill);

test('parseSubreddits accepts names, r/ prefixes and links, and drops duplicates and junk', () => {
  assert.deepEqual(
    parseSubreddits('transbbws, r/ThiccTransWomen\nhttps://www.reddit.com/r/venustrans/ x transbbws'),
    ['transbbws', 'ThiccTransWomen', 'venustrans'],
  );
});

test('each subreddit gets its best slots, at least a day apart', () => {
  const a = flat();
  a[1 * 24 + 21] = 100; // Mon 21:00
  a[1 * 24 + 22] = 99; // Mon 22:00, within a day: skipped
  a[3 * 24 + 20] = 90; // Wed 20:00
  const plan = buildSchedule([{ name: 'a', scores: a }], { perWeek: 2 });
  assert.deepEqual(plan.map((e) => [e.day, e.hour]), [[1, 21], [3, 20]]);
  assert.equal(plan[0].strength, 'Peak');
});

test('11 pm and midnight count as the same day: posts in one subreddit stay 24 hours apart', () => {
  const a = flat();
  a[4 * 24 + 23] = 100; // Thu 23:00
  a[5 * 24 + 0] = 98;   // Fri 00:00, one hour later: not allowed
  a[4 * 24 + 17] = 97;  // Thu 17:00, six hours earlier: not allowed
  a[1 * 24 + 21] = 80;  // Mon 21:00
  const plan = buildSchedule([{ name: 'a', scores: a }], { perWeek: 2 });
  assert.deepEqual(plan.map((e) => e.slot).sort((x, y) => x - y), [1 * 24 + 21, 4 * 24 + 23]);
  // Every pair, including round the end of the week, is at least 24 hours apart.
  const many = buildSchedule([{ name: 'b', scores: flat().map((_, i) => 50 + (i % 7)) }], { perWeek: 7 });
  const slots = many.map((e) => e.slot);
  for (const x of slots) for (const y of slots) if (x !== y) { const d = Math.abs(x - y) % 168; assert.ok(Math.min(d, 168 - d) >= 24); }
  assert.equal(slots.length, 7);
});

test('when two subreddits want the same hour, the one with a good second choice moves', () => {
  const a = flat(10), b = flat(10);
  a[5 * 24 + 21] = 100; a[2 * 24 + 21] = 99; // a has an almost-as-good second hour
  b[5 * 24 + 21] = 100; b[2 * 24 + 21] = 50; // b has nothing close
  const plan = buildSchedule([{ name: 'a', scores: a }, { name: 'b', scores: b }], { perWeek: 1 });
  assert.equal(plan.find((e) => e.name === 'a').slot, 2 * 24 + 21);
  assert.equal(plan.find((e) => e.name === 'b').slot, 5 * 24 + 21);
});

test("each subreddit keeps its #1 hour, and the rest of its set is chosen as a whole", () => {
  // The #1 hour (Mon 12:00) is always kept. The Peak 90 at Wed 12:00 blocks both Strong 85s, and
  // Peak hours come before Strong ones whatever the scores add up to, so the set is #1, the 90 and
  // the best hour left (the 5 on Sat 12:00).
  const a = flat(0);
  a[1 * 24 + 12] = 100; a[3 * 24 + 12] = 90; a[3 * 24 + 0] = 85; a[4 * 24 + 0] = 85; a[6 * 24 + 12] = 5;
  const plan = buildSchedule([{ name: 'a', scores: a }], { perWeek: 3 });
  assert.deepEqual(plan.map((e) => e.slot).sort((x, y) => x - y), [1 * 24 + 12, 3 * 24 + 12, 6 * 24 + 12]);
  // Among Strong hours, the set is still chosen as a whole: two 85s beat one 88 that blocks both.
  const c = flat(0);
  c[1 * 24 + 12] = 100; c[3 * 24 + 12] = 88; c[3 * 24 + 0] = 85; c[4 * 24 + 0] = 85;
  assert.deepEqual(buildSchedule([{ name: 'c', scores: c }], { perWeek: 3 }).map((e) => e.slot).sort((x, y) => x - y), [1 * 24 + 12, 3 * 24, 4 * 24]);
  // Two near-#1 hours elsewhere don't push out the #1 hour itself.
  const b = flat(0);
  b[5 * 24 + 22] = 100; b[4 * 24 + 23] = 96; b[5 * 24 + 5] = 96;
  assert.ok(buildSchedule([{ name: 'b', scores: b }], { perWeek: 2 }).some((e) => e.slot === 5 * 24 + 22));
});

test('two subreddits never share an hour', () => {
  const a = flat(), b = flat();
  a[5 * 24 + 21] = 100;
  b[5 * 24 + 21] = 100;
  b[5 * 24 + 22] = 95;
  const plan = buildSchedule([{ name: 'a', scores: a }, { name: 'b', scores: b }], { perWeek: 1 });
  const slots = plan.map((e) => e.slot);
  assert.equal(new Set(slots).size, slots.length);
  assert.ok(plan.find((e) => e.name === 'b' && e.hour === 22));
});

test('subreddits with no usable scores are left out', () => {
  assert.deepEqual(buildSchedule([{ name: 'x', scores: new Array(168).fill(null) }]), []);
});

test('strength labels', () => {
  assert.equal(strengthOf(95), 'Peak');
  assert.equal(strengthOf(75), 'Strong');
  assert.equal(strengthOf(40), 'Good');
});

test('CSV has a header, one row per post and quick-post links', () => {
  const plan = buildSchedule([{ name: 'transbbws', scores: flat() }], { perWeek: 2 });
  const csv = scheduleToCSV(plan, { timeZone: 'UTC', hourText: (h) => `${h}:00` });
  const lines = csv.trim().split('\r\n');
  assert.equal(lines.length, 3);
  assert.match(lines[1], /https:\/\/www\.reddit\.com\/r\/transbbws\/submit/);
});

test('next occurrence is later this week, or next week once the hour has passed', () => {
  const wedNoonUTC = Date.UTC(2026, 10, 25, 12); // Wednesday 25 Nov 2026
  assert.equal(nextOccurrence(3, 18, 'UTC', wedNoonUTC), '20261125T180000');
  assert.equal(nextOccurrence(3, 9, 'UTC', wedNoonUTC), '20261202T090000');
  assert.equal(nextOccurrence(5, 21, 'Europe/Madrid', wedNoonUTC), '20261127T210000');
});

test('calendar has one weekly event per post in the chosen zone', () => {
  const plan = buildSchedule([{ name: 'a', scores: flat() }], { perWeek: 3 });
  const ics = scheduleToICS(plan, { timeZone: 'Europe/Madrid', now: Date.UTC(2026, 10, 25, 12) });
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 3);
  assert.match(ics, /DTSTART;TZID=Europe\/Madrid:\d{8}T\d{6}/);
  assert.match(ics, /RRULE:FREQ=WEEKLY/);
});

/* ---------- windows and hand edits ---------- */
import { windowStart, windowStrength, topWindows, withWindows, applyEdits, editsOf, encodeEdits, decodeEdits, moveOptions, swapOptions, movePost, dayOverlap } from '../site/js/planner-core.js';

test('a window starts where the 3 hours around the planned hour score highest', () => {
  const a = flat(0);
  a[1 * 24 + 20] = 100; a[1 * 24 + 21] = 80; a[1 * 24 + 22] = 70; a[1 * 24 + 19] = 10;
  assert.equal(windowStart(a, 1 * 24 + 21), 1 * 24 + 20);
  assert.equal(windowStrength(a, 1 * 24 + 20), 'Peak');
  assert.deepEqual(topWindows(a, 1), [1 * 24 + 20]);
});

test('top windows never share an hour', () => {
  const a = flat(10);
  for (let k = 0; k < 6; k++) a[2 * 24 + 18 + k] = 90;
  const wins = topWindows(a, 3);
  const hours = wins.flatMap((w) => [w, w + 1, w + 2]);
  assert.equal(new Set(hours).size, hours.length);
});

const twoSubs = () => {
  const a = flat(10), b = flat(10);
  a[1 * 24 + 20] = 100; a[3 * 24 + 20] = 90; a[5 * 24 + 12] = 80;
  b[2 * 24 + 18] = 100; b[4 * 24 + 18] = 95;
  const scores = new Map([['a', a], ['b', b]]);
  const plan = withWindows(buildSchedule([{ name: 'a', scores: a }, { name: 'b', scores: b }], { perWeek: 2 }), scores);
  return { scores, plan };
};

test('moving a post marks it edited, and the edits rebuild the same plan', () => {
  const { scores, plan } = twoSubs();
  const post = plan.find((e) => e.name === 'a');
  const moved = movePost(plan, post, 5 * 24 + 11, scores);
  const edits = editsOf(moved);
  assert.equal(edits.length, 1);
  assert.ok(moved.find((e) => e.edited && e.win === 5 * 24 + 11));
  const rebuilt = applyEdits(plan, decodeEdits(encodeEdits(edits)), scores);
  assert.equal(rebuilt.dropped, 0);
  assert.deepEqual(rebuilt.plan.map((e) => [e.name, e.win]), moved.map((e) => [e.name, e.win]));
});

test('edits that no longer match the plan are dropped and counted', () => {
  const { scores, plan } = twoSubs();
  const { dropped } = applyEdits(plan, [{ name: 'a', from: 7, to: 30 }, { name: 'zz', from: 1, to: 2 }], scores);
  assert.equal(dropped, 2);
});

test('decodeEdits reads names with underscores and ignores junk', () => {
  assert.deepEqual(decodeEdits('trans_bbws.43.67_ab.1.2_bad.999.1'), [{ name: 'trans_bbws', from: 43, to: 67 }, { name: 'ab', from: 1, to: 2 }]);
});

test('moving onto another post swaps the two', () => {
  const { scores, plan } = twoSubs();
  const [p, q] = [plan.find((e) => e.name === 'a'), plan.find((e) => e.name === 'b')];
  const moved = movePost(plan, p, q.win, scores);
  assert.equal(moved.find((e) => e.name === 'b' && e.planned === q.planned).win, p.win);
});

test('move options put Peak before Strong before Good, and warn within a day of another post', () => {
  const { scores, plan } = twoSubs();
  const post = plan.find((e) => e.name === 'a');
  const { clean, warned } = moveOptions(plan, post, scores.get('a'), { look: 20, limit: 20 });
  const rank = { Peak: 0, Strong: 1, Good: 2 };
  for (let i = 1; i < clean.length; i++) assert.ok(rank[clean[i - 1].strength] <= rank[clean[i].strength]);
  for (const o of warned) assert.ok((o.near && o.near.name === 'a') || (o.takenNear && o.takenNear.name === o.taken.name));
  for (const o of clean) { assert.equal(o.near, null); assert.equal(o.takenNear, null); }
});

test('swap options leave out the same subreddit and rank warned swaps last', () => {
  const { scores, plan } = twoSubs();
  const post = plan.find((e) => e.name === 'a');
  const swaps = swapOptions(plan, post, scores);
  assert.ok(swaps.length > 0);
  assert.ok(swaps.every((s) => s.other.name !== 'a'));
  for (let i = 1; i < swaps.length; i++) assert.ok(swaps[i - 1].warn <= swaps[i].warn);
});

test('overlapping windows on a day are counted with their span', () => {
  assert.deepEqual(dayOverlap([{ hour: 19 }, { hour: 20 }, { hour: 9 }]), { count: 2, from: 20, to: 22 });
  assert.equal(dayOverlap([{ hour: 9 }, { hour: 12 }]), null);
});

test('spreadsheet lists the window and whether a post was edited', () => {
  const { scores, plan } = twoSubs();
  const moved = movePost(plan, plan[0], 6 * 24 + 9, scores);
  const csv = scheduleToCSV(moved, { timeZone: 'UTC', hourText: (h) => `${h}:00` });
  assert.match(csv, /Window/);
  assert.match(csv, /9:00 to 12:00/);
  assert.match(csv, /,Yes,/);
});

test('moving onto a post that would land near its own subreddit is warned', () => {
  const a = flat(10), b = flat(10);
  a[1 * 24 + 20] = 100; a[2 * 24 + 20] = 95;
  b[2 * 24 + 20] = 100; b[1 * 24 + 8] = 90;
  const scores = new Map([['a', a], ['b', b]]);
  const plan = withWindows(buildSchedule([{ name: 'a', scores: a }, { name: 'b', scores: b }], { perWeek: 2 }), scores);
  const post = plan.find((e) => e.name === 'a' && e.day === 1);
  const { clean, warned } = moveOptions(plan, post, a, { look: 30, limit: 30 });
  const onB = [...clean, ...warned].filter((o) => o.taken?.name === 'b');
  for (const o of onB) if (o.takenNear) assert.ok(warned.includes(o));
  assert.ok(clean.every((o) => !o.takenNear));
});

test('a Peak hour beats two higher-scoring Strong hours it would crowd out', () => {
  const a = flat(5);
  a[1 * 24 + 20] = 100; // Mon 20:00, #1
  a[3 * 24 + 8] = 91; // Wed 08:00, Peak, within a day of both Strong hours below
  a[2 * 24 + 20] = 89; // Tue 20:00, Strong
  a[3 * 24 + 21] = 89; // Wed 21:00, Strong
  const plan = buildSchedule([{ name: 'a', scores: a }], { perWeek: 3 });
  assert.ok(plan.some((e) => e.slot === 3 * 24 + 8), 'the Peak hour is planned');
  assert.ok(plan.some((e) => e.slot === 1 * 24 + 20), 'the #1 hour is kept');
});

test('postsPerWeekFor adds a post where the poster does well and drops one where they do poorly', async () => {
  const { postsPerWeekFor } = await import('../site/js/planner-core.js');
  assert.deepEqual(postsPerWeekFor(3, null), { perWeek: 3, change: 0 });
  assert.deepEqual(postsPerWeekFor(3, { beat: 0.7, ranked: 5 }), { perWeek: 4, change: 1 });
  assert.deepEqual(postsPerWeekFor(3, { beat: 0.3, ranked: 5 }), { perWeek: 2, change: -1 });
  assert.deepEqual(postsPerWeekFor(3, { beat: 0.5, ranked: 5 }), { perWeek: 3, change: 0 });
  assert.deepEqual(postsPerWeekFor(3, { beat: 0.9, ranked: 2 }), { perWeek: 3, change: 0 }, 'too few posts to go on');
  assert.deepEqual(postsPerWeekFor(7, { beat: 0.9, ranked: 9 }), { perWeek: 7, change: 0 }, 'never past daily');
  assert.deepEqual(postsPerWeekFor(1, { beat: 0.1, ranked: 9 }), { perWeek: 1, change: 0 }, 'never below one');
});

test('buildSchedule gives a subreddit its own number of posts when it has one', () => {
  const scores = () => flat().map((_, i) => 40 + ((i * 37) % 60));
  const plan = buildSchedule([{ name: 'a', scores: scores(), perWeek: 4 }, { name: 'b', scores: scores(), perWeek: 1 }, { name: 'c', scores: scores() }], { perWeek: 2 });
  const count = (n) => plan.filter((e) => e.name === n).length;
  assert.equal(count('a'), 4);
  assert.equal(count('b'), 1);
  assert.equal(count('c'), 2);
});
