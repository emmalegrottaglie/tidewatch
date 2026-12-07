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
  // The #1 hour (Mon 12:00) is always kept. After it, greedy would take the 90 at Wed 12:00, which
  // blocks both 85s; the best set is #1 plus the two 85s.
  const a = flat(0);
  a[1 * 24 + 12] = 100; a[3 * 24 + 12] = 90; a[3 * 24 + 0] = 85; a[4 * 24 + 0] = 85; a[6 * 24 + 12] = 5;
  const plan = buildSchedule([{ name: 'a', scores: a }], { perWeek: 3 });
  assert.deepEqual(plan.map((e) => e.slot).sort((x, y) => x - y), [1 * 24 + 12, 3 * 24, 4 * 24]);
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
