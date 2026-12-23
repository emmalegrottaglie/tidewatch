// Account analysis: how one Reddit account's posts did in each subreddit, by kind of post, hour and
// title length, and what that suggests. Pure functions (no DOM, no network), tested in
// tests/account.test.mjs; the page code is in account.js.
//
// Every post is measured against its own subreddit: its percentile among that subreddit's settled
// posts (the share it beat, ties counting half). That lets a post in a 1-million-member subreddit
// and one in a 10,000-member subreddit be compared fairly. These numbers show what went well, not
// why: content, timing, luck and the subreddit all mix together in them.

import { dayHour } from './analysis.js';

/** Fewest posts behind a number before it is used for a suggestion. */
export const MIN_POSTS = 3;

/** Share of `sorted` (ascending scores) that `value` beat, ties counting half. */
export function percentileIn(sorted, value) {
  if (!sorted?.length) return null;
  let below = 0, equal = 0;
  for (const v of sorted) { if (v < value) below++; else if (v === value) equal++; }
  return (below + equal / 2) / sorted.length;
}

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const median = (xs) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

const BLOCKS = [
  { label: 'Night (midnight to 6 am)', from: 0 },
  { label: 'Morning (6 am to noon)', from: 6 },
  { label: 'Afternoon (noon to 6 pm)', from: 12 },
  { label: 'Evening (6 pm to midnight)', from: 18 },
];
const TITLES = [
  { label: 'Short titles (under 30 characters)', test: (n) => n < 30 },
  { label: 'Medium titles (30 to 60 characters)', test: (n) => n >= 30 && n <= 60 },
  { label: 'Long titles (over 60 characters)', test: (n) => n > 60 },
];

/** Group rows into { label, posts, beat } with beat = mean percentile of the posts that have one. */
function groupRows(rows, keyOf, labels) {
  const groups = new Map(labels.map((l) => [l, []]));
  for (const r of rows) { const k = keyOf(r); if (k) (groups.get(k) || groups.set(k, []).get(k)).push(r); }
  return [...groups].map(([label, rs]) => ({ label, posts: rs.length, beat: mean(rs.map((r) => r.pct).filter((x) => x !== null)) }))
    .filter((g) => g.posts > 0);
}

/**
 * Summarize an account.
 * posts: from readRedditAccount (sources.js). benchmarks: Map of lower-case subreddit name to sorted
 * upvote scores (subredditBenchmark), missing or null when unavailable.
 * Posts younger than `settleHours`, and ones marked `unsettled` because the archive never went back
 * for their final votes, are left out of the comparisons, and
 * posts on the account's own profile are counted but not compared.
 */
export function summarizeAccount(posts, benchmarks, { timeZone = 'UTC', now = Date.now(), settleHours = 48 } = {}) {
  const settled = posts.filter((p) => !p.unsettled && p.createdAt <= now - settleHours * 3600_000);
  const rows = settled.filter((p) => !p.profile).map((p) => {
    const bench = benchmarks.get(p.subreddit.toLowerCase());
    // A removed post nobody saw can't be ranked fairly; it is counted under removals instead.
    const unseen = p.removed && p.upvotes <= 1;
    return { ...p, pct: bench && !unseen ? percentileIn(bench, p.upvotes) : null };
  });

  const bySub = new Map();
  for (const r of rows) (bySub.get(r.subreddit) || bySub.set(r.subreddit, []).get(r.subreddit)).push(r);
  const subreddits = [...bySub].map(([name, rs]) => {
    const ranked = rs.map((r) => r.pct).filter((x) => x !== null);
    return {
      name,
      posts: rs.length,
      medianUpvotes: median(rs.map((r) => r.upvotes)),
      beat: mean(ranked),
      ranked: ranked.length,
      removed: rs.filter((r) => r.removed).length,
      removedByReddit: rs.filter((r) => r.removed === 'reddit').length,
      compared: benchmarks.has(name.toLowerCase()) && benchmarks.get(name.toLowerCase()) !== null,
      best: [...rs].filter((r) => !r.removed).sort((a, b) => b.upvotes - a.upvotes)[0] || null,
    };
  }).sort((a, b) => (b.ranked >= MIN_POSTS) - (a.ranked >= MIN_POSTS) || (b.beat ?? -1) - (a.beat ?? -1) || b.posts - a.posts);

  const kinds = groupRows(rows, (r) => r.kind, ['Image', 'Gallery', 'Video or GIF', 'Text', 'Link', 'Other']);
  const blocks = groupRows(rows, (r) => BLOCKS[Math.floor(dayHour(r.createdAt, timeZone).hour / 6)].label, BLOCKS.map((b) => b.label));
  const titles = groupRows(rows, (r) => TITLES.find((t) => t.test(r.title.length))?.label, TITLES.map((t) => t.label));
  const top = [...rows].filter((r) => r.pct !== null).sort((a, b) => b.pct - a.pct || b.upvotes - a.upvotes).slice(0, 5);

  // The busiest single day in one subreddit: many subreddits allow one post a day.
  const perDay = new Map();
  for (const r of rows) { const key = `${r.subreddit}|${new Date(r.createdAt).toISOString().slice(0, 10)}`; perDay.set(key, (perDay.get(key) || 0) + 1); }
  const sameDayRepeats = [...perDay.values()].filter((n) => n > 1).length;
  const days = Math.max(1, (now - Math.min(...posts.map((p) => p.createdAt))) / 86_400_000);

  const overview = {
    posts: posts.length,
    compared: rows.filter((r) => r.pct !== null).length,
    profilePosts: settled.filter((p) => p.profile).length,
    subreddits: subreddits.length,
    removed: rows.filter((r) => r.removed).length,
    removedByReddit: rows.filter((r) => r.removed === 'reddit').length,
    beat: mean(rows.map((r) => r.pct).filter((x) => x !== null)),
    postsPerWeek: (posts.length / days) * 7,
    young: posts.length - settled.length,
  };
  return { overview, subreddits, kinds, blocks, titles, top, sameDayRepeats, suggestions: suggest({ subreddits, kinds, blocks, titles, sameDayRepeats, overview }) };
}

const pct = (x) => `${Math.round(x * 100)}%`;

/** Plain suggestions from the summary; each needs at least MIN_POSTS posts behind it. */
export function suggest({ subreddits, kinds, blocks, titles, sameDayRepeats, overview }) {
  const out = [];
  const enough = subreddits.filter((s) => s.ranked >= MIN_POSTS);
  const strong = enough.filter((s) => s.beat >= 0.6).slice(0, 3);
  const weak = enough.filter((s) => s.beat <= 0.4).sort((a, b) => a.beat - b.beat).slice(0, 3);
  if (strong.length) {
    out.push({ tone: 'good', text: `Your posts do best in ${strong.map((s) => `r/${s.name} (beating ${pct(s.beat)} of its posts)`).join(', ')}. Give these subreddits your best content and keep posting there regularly.` });
  }
  if (weak.length) {
    out.push({ tone: 'warn', text: `Your posts usually do worse than most in ${weak.map((s) => `r/${s.name} (${pct(s.beat)})`).join(', ')}. The people there may want something different. Try other content there, or put those posts into your stronger subreddits instead.` });
  }
  const removing = subreddits.filter((s) => s.removed >= 2 && s.removed / s.posts >= 0.3);
  if (removing.length) {
    out.push({ tone: 'warn', text: `${removing.map((s) => `r/${s.name} removed ${s.removed} of your ${s.posts} posts`).join('; ')}. If Reddit's filters removed them, ask that subreddit's moderators which filter caught them before you post there again. The subreddit's rules or filter settings are a more likely cause than your timing.` });
  }
  const bestOf = (groups, noun) => {
    const g = groups.filter((x) => x.posts >= MIN_POSTS + 2 && x.beat !== null);
    if (g.length < 2) return;
    const sorted = [...g].sort((a, b) => b.beat - a.beat);
    const [best, worst] = [sorted[0], sorted[sorted.length - 1]];
    if (best.beat - worst.beat >= 0.1) out.push({ tone: 'info', text: `${best.label} did better for you than ${worst.label.toLowerCase()}: they beat ${pct(best.beat)} of their subreddits' posts on average, against ${pct(worst.beat)} (${best.posts} and ${worst.posts} posts). ${noun}` });
  };
  bestOf(kinds, 'Try more of what works, but keep in mind that each subreddit has its own taste.');
  bestOf(blocks, 'With only this many posts, the difference could be chance. The planner works out each subreddit’s best hours from far more posts.');
  bestOf(titles, 'Titles are only part of it, but they’re an easy thing to try.');
  if (sameDayRepeats >= 3) out.push({ tone: 'info', text: `You posted more than once on the same day in the same subreddit ${sameDayRepeats} times. Many subreddits allow one post a day, and repeat posts can trip spam filters, so check each subreddit's rules.` });
  if (overview.compared < 10) out.push({ tone: 'info', text: 'There aren’t many posts to compare yet, so treat these numbers as a first look.' });
  return out;
}
