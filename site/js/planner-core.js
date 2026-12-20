// Posting planner logic with no DOM, so it can be tested in Node: turns each subreddit's
// best-time scores into a weekly schedule of 3-hour windows, applies hand edits (move and swap),
// and turns the schedule into a spreadsheet or a calendar.

import { DAYS, dayHour } from './analysis.js';

export const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0];

export const redditLinks = (name) => ({
  open: `https://www.reddit.com/r/${name}/`,
  post: `https://www.reddit.com/r/${name}/submit`,
  rules: `https://www.reddit.com/r/${name}/about/rules`,
});

/** How a slot compares with that subreddit's own best hour of the week. */
export function strengthOf(relative) {
  return relative >= 90 ? 'Peak' : relative >= 70 ? 'Strong' : 'Good';
}

/** Hours between two slots of the weekly grid, going the short way round the week. */
const gap = (a, b) => { const d = Math.abs(a - b) % 168; return Math.min(d, 168 - d); };

/** Fewest of the poster's own ranked posts in a subreddit before their results there change the plan. */
export const FIT_MIN_POSTS = 3;
/** Share of a subreddit's posts the poster's posts beat, on average, at or above which they get one more post there. */
export const FIT_GOOD = 0.6;
/** Below this they get one fewer (never fewer than one). */
export const FIT_POOR = 0.4;

/**
 * Posts a week for one subreddit, given the poster's own results there:
 * fit = { beat, ranked } from the account check (beat = the mean share of the subreddit's other
 * posts that their posts beat; ranked = how many of their posts could be compared), or null.
 * Where they usually do well (beat at least FIT_GOOD over FIT_MIN_POSTS posts or more) the
 * subreddit gets one more post a week, up to 7; where they usually do poorly (under FIT_POOR) one
 * fewer, down to 1; otherwise the chosen number. Returns { perWeek, change: 1 | 0 | -1 }.
 */
export function postsPerWeekFor(perWeek, fit) {
  if (!fit || !(fit.ranked >= FIT_MIN_POSTS) || !Number.isFinite(fit.beat)) return { perWeek, change: 0 };
  if (fit.beat >= FIT_GOOD && perWeek < 7) return { perWeek: perWeek + 1, change: 1 };
  if (fit.beat < FIT_POOR && perWeek > 1) return { perWeek: perWeek - 1, change: -1 };
  return { perWeek, change: 0 };
}

/**
 * Pick posting slots for every subreddit.
 * subs: [{ name, scores, perWeek? }], scores being 168 numbers (slot = day * 24 + hour) or nulls.
 *
 * Each subreddit gets up to `perWeek` slots (its own `perWeek` when it has one, as set from the
 * poster's own results by postsPerWeekFor), at least `minGapHours` apart (24 by default, the
 * usual "one post a day" rule, counted in hours so 11 pm and midnight don't count as different
 * days), and no two subreddits share an hour. A slot's value is its score relative to that
 * subreddit's own best hour (0 to 100), so busy and quiet subreddits compete fairly, plus a large
 * bonus on each subreddit's #1 hour so it is always kept when free, and bonuses that put Peak
 * hours ahead of Strong ones and Strong ahead of Good whatever their scores. The plan aims for the
 * highest total value:
 *
 * 1. Greedy start: slots are handed out best first across all subreddits.
 * 2. Improvement passes, repeated until nothing improves: re-pick each subreddit's whole set given
 *    the hours the others hold (an exact search over its own spacing rule), move a post to a better
 *    free hour, or give a post's hour to another subreddit when that subreddit gains more than the
 *    first one loses by moving to its next best hour.
 *
 * The result is the best plan in every way checked; a subreddit's #2 and #3 hours are left out
 * when they fall within a day of its #1, because posting twice that close breaks most subreddits'
 * rules.
 */
export function buildSchedule(subs, { perWeek = 3, minGapHours = 24 } = {}) {
  const groups = [];
  for (const sub of subs) {
    const max = Math.max(...sub.scores.filter((v) => Number.isFinite(v)));
    if (!(max > 0)) continue;
    const rel = sub.scores.map((v) => (Number.isFinite(v) ? (v / max) * 100 : null));
    const cap = Math.max(1, Math.min(sub.perWeek ?? perWeek, Math.floor(168 / minGapHours)));
    groups.push({ name: sub.name, rel, top: rel.indexOf(100), slots: [], k: cap });
  }
  if (!groups.length) return [];
  const owner = new Map(); // slot -> group index
  // A slot's value, in strict order of priority (each bonus outweighs everything below it):
  // 1. more posts (PER_POST, added in bestSet and total);
  // 2. the subreddit's own #1 hour, so the plan always keeps it when it is free (TOP_BONUS);
  // 3. Peak hours before Strong ones and Strong before Good (TIER): a plan never gives up a Peak
  //    post for any number of better-scoring Strong ones, and so on down;
  // 4. the relative score itself (0 to 100).
  // A subreddit has at most 7 posts, so the scores of a set add up to under 1,000 (below one
  // Strong bonus), seven Strong bonuses stay under one Peak bonus, seven Peak bonuses stay under the
  // #1 bonus, and the per-post value sits above all of it.
  const TIER = { Peak: 8_000, Strong: 1_000, Good: 0 };
  const TOP_BONUS = 100_000, PER_POST = 10_000_000;
  const value = (g, slot) => g.rel[slot] + TIER[strengthOf(g.rel[slot])] + (slot === g.top ? TOP_BONUS : 0);
  const fits = (g, slot, ignore = null) => g.rel[slot] !== null && g.slots.every((t) => t === ignore || gap(t, slot) >= minGapHours);
  const place = (gi, slot) => { groups[gi].slots.push(slot); owner.set(slot, gi); };
  const remove = (gi, slot) => { const g = groups[gi]; g.slots.splice(g.slots.indexOf(slot), 1); owner.delete(slot); };

  // 1. Greedy start.
  const candidates = [];
  groups.forEach((g, gi) => g.rel.forEach((v, slot) => { if (v !== null) candidates.push({ gi, slot, v: value(g, slot) }); }));
  candidates.sort((a, b) => b.v - a.v || a.slot - b.slot || a.gi - b.gi);
  for (const c of candidates) {
    const g = groups[c.gi];
    if (g.slots.length < g.k && !owner.has(c.slot) && fits(g, c.slot)) place(c.gi, c.slot);
  }

  // The best set of up to g.k slots for one subreddit, at least minGapHours apart round the week,
  // among slots no other subreddit holds. More posts always beat fewer; then the highest total.
  const bestSet = (gi) => {
    const g = groups[gi], k = g.k;
    const ok = (slot) => g.rel[slot] !== null && (!owner.has(slot) || owner.get(slot) === gi);
    const worth = (slot) => PER_POST + value(g, slot); // more posts first, then the most value
    let best = { value: 0, slots: [] };
    const span = 168 - 2 * minGapHours; // offsets after the first slot that stay a gap clear of it
    for (let first = 0; first < 168; first++) {
      if (!ok(first)) continue;
      if (worth(first) > best.value) best = { value: worth(first), slots: [first] };
      if (k === 1 || span < 0) continue;
      // dp[j][o]: best value of j more slots, the last at offset minGapHours + o after first.
      let prev = null;
      const back = [];
      for (let j = 1; j < k; j++) {
        const row = new Array(span + 1).fill(-Infinity), from = new Array(span + 1).fill(-1);
        let runMax = -Infinity, runArg = -1;
        for (let o = 0; o <= span; o++) {
          if (j > 1 && o - minGapHours >= 0 && prev[o - minGapHours] > runMax) { runMax = prev[o - minGapHours]; runArg = o - minGapHours; }
          const slot = (first + minGapHours + o) % 168;
          if (!ok(slot)) continue;
          const base = j === 1 ? 0 : runMax;
          if (base === -Infinity) continue;
          row[o] = base + worth(slot);
          from[o] = j === 1 ? -1 : runArg;
        }
        back.push(from);
        for (let o = 0; o <= span; o++) {
          if (row[o] + worth(first) > best.value) {
            const chosen = [first];
            let at = o;
            for (let jj = j; jj >= 1; jj--) { chosen.push((first + minGapHours + at) % 168); at = back[jj - 1][at]; }
            best = { value: row[o] + worth(first), slots: chosen };
          }
        }
        prev = row;
      }
    }
    return best;
  };
  const total = (gi) => groups[gi].slots.reduce((t, slot) => t + PER_POST + value(groups[gi], slot), 0);
  // Best free hour this subreddit could move `slot` to (or null).
  const bestMove = (gi, slot) => {
    const g = groups[gi];
    let best = null;
    for (let t = 0; t < 168; t++) {
      if (owner.has(t) || !fits(g, t, slot)) continue;
      if (best === null || value(g, t) > value(g, best)) best = t;
    }
    return best;
  };

  // 2. Improvement passes. Each accepted change raises the total, so this ends; the cap is a guard.
  for (let pass = 0; pass < 50; pass++) {
    let improved = false;
    for (let gi = 0; gi < groups.length; gi++) {
      const set = bestSet(gi);
      if (set.value > total(gi) + 1e-9) {
        for (const slot of [...groups[gi].slots]) remove(gi, slot);
        for (const slot of set.slots) place(gi, slot);
        improved = true;
      }
    }
    // Give an hour to another subreddit when it gains more than the holder loses by moving.
    for (let gi = 0; gi < groups.length; gi++) {
      for (const mine of [...groups[gi].slots]) {
        const g = groups[gi];
        for (let t = 0; t < 168; t++) {
          const other = owner.get(t);
          if (other === undefined || other === gi || !fits(g, t, mine) || !(value(g, t) > value(g, mine))) continue;
          const o = groups[other];
          remove(other, t);
          owner.set(t, gi); // reserved for this subreddit while the other looks for a new hour
          owner.delete(mine); // `mine` is free for the other subreddit to take
          const to = bestMove(other, null);
          owner.set(mine, gi);
          owner.delete(t);
          const gain = to === null ? -Infinity : (value(g, t) - value(g, mine)) - (value(o, t) - value(o, to));
          if (gain > 1e-9) {
            remove(gi, mine); place(gi, t); place(other, to);
            improved = true;
            break;
          }
          place(other, t); // undo
        }
      }
    }
    if (!improved) break;
  }

  const entries = [];
  groups.forEach((g) => g.slots.forEach((slot) => {
    const relative = g.rel[slot];
    entries.push({ name: g.name, day: Math.floor(slot / 24), hour: slot % 24, slot, relative: Math.round(relative), strength: strengthOf(relative) });
  }));
  return entries.sort((a, b) => MONDAY_FIRST.indexOf(a.day) - MONDAY_FIRST.indexOf(b.day) || a.hour - b.hour);
}

/* ---------- 3-hour posting windows and hand edits ---------- */

/** Hours in a posting window. A post is planned for one hour; the window around it is when to post. */
export const WINDOW_HOURS = 3;

/** Score of the 3-hour window starting at slot `w`, relative to the subreddit's best hour (0 to 100). */
export function windowScore(scores, w) {
  const max = Math.max(...scores.filter((v) => Number.isFinite(v)));
  if (!(max > 0)) return 0;
  let t = 0;
  for (let k = 0; k < WINDOW_HOURS; k++) t += Number.isFinite(scores[(w + k) % 168]) ? scores[(w + k) % 168] : 0;
  return (t / WINDOW_HOURS / max) * 100;
}

/** Strength of a window: that of its best hour, so a window holding a Peak hour is a Peak window. */
export function windowStrength(scores, w) {
  const max = Math.max(...scores.filter((v) => Number.isFinite(v)));
  let best = 0;
  for (let k = 0; k < WINDOW_HOURS; k++) { const v = scores[(w + k) % 168]; if (Number.isFinite(v) && v > best) best = v; }
  return strengthOf(max > 0 ? (best / max) * 100 : 0);
}

/** The 3-hour window holding `slot` with the highest score: its start slot. */
export function windowStart(scores, slot) {
  let best = slot, bestScore = -Infinity;
  for (let back = WINDOW_HOURS - 1; back >= 0; back--) {
    const w = (slot - back + 168) % 168, s = windowScore(scores, w);
    if (s > bestScore) { bestScore = s; best = w; }
  }
  return best;
}

/** A subreddit's `n` strongest windows that don't share an hour, strongest first (start slots). */
export function topWindows(scores, n = 3) {
  const order = scores.map((_, w) => [windowScore(scores, w), w]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  const used = new Set(), out = [];
  for (const [, w] of order) {
    if (out.length >= n) break;
    const hours = Array.from({ length: WINDOW_HOURS }, (_, k) => (w + k) % 168);
    if (hours.some((x) => used.has(x))) continue;
    hours.forEach((x) => used.add(x));
    out.push(w);
  }
  return out;
}

const STRENGTH_RANK = { Peak: 0, Strong: 1, Good: 2 };

/**
 * Add each post's window to a plan from buildSchedule: `win` is the start slot of the strongest
 * 3-hour window holding the planned hour, and the post's day, hour and strength follow the window.
 * scoresByName: Map of subreddit name to its 168 scores.
 */
export function withWindows(plan, scoresByName) {
  return plan.map((e) => {
    const scores = scoresByName.get(e.name);
    const win = windowStart(scores, e.slot);
    return { ...e, win, planned: win, day: Math.floor(win / 24), hour: win % 24, strength: windowStrength(scores, win) };
  }).sort(byWindow);
}

/** Week order, Monday first, then by start hour. */
export const byWindow = (a, b) => MONDAY_FIRST.indexOf(a.day) - MONDAY_FIRST.indexOf(b.day) || a.hour - b.hour || a.name.localeCompare(b.name);

/** The same plan with one post moved to the window starting at `to`. */
function place(e, to, scores) {
  return { ...e, win: to, day: Math.floor(to / 24), hour: to % 24, strength: windowStrength(scores, to), edited: to !== e.planned };
}

/**
 * Apply hand edits to a windowed plan. edits: [{ name, from, to }], each moving the post of
 * subreddit `name` planned at window `from` to window `to`. Edits that no longer match the plan (the
 * data was updated since) are skipped and counted in `dropped`.
 */
export function applyEdits(plan, edits, scoresByName) {
  let dropped = 0;
  const out = plan.map((e) => ({ ...e }));
  for (const { name, from, to } of edits) {
    const i = out.findIndex((e) => e.name.toLowerCase() === name.toLowerCase() && e.planned === from);
    if (i < 0 || !(to >= 0 && to < 168)) { dropped++; continue; }
    out[i] = place(out[i], to, scoresByName.get(out[i].name));
  }
  return { plan: out.sort(byWindow), dropped };
}

/** The edits that turn the suggested plan into `plan`, for the share link and the browser. */
export const editsOf = (plan) => plan.filter((e) => e.win !== e.planned).map((e) => ({ name: e.name, from: e.planned, to: e.win }));

/** Edits as text for a link: "name.from.to" joined by "_", which needs no escaping. */
export const encodeEdits = (edits) => edits.map((x) => `${x.name}.${x.from}.${x.to}`).join('_');
export function decodeEdits(text) {
  // Subreddit names may contain "_", so each edit is read as name.from.to from the left.
  const out = [];
  const re = /([A-Za-z0-9_]{1,21})\.(\d{1,3})\.(\d{1,3})(?:_|$)/g;
  for (const m of String(text || '').matchAll(re)) {
    const from = Number(m[2]), to = Number(m[3]);
    if (from < 168 && to < 168) out.push({ name: m[1], from, to });
  }
  return out;
}

/** Hours between two windows' starts, the short way round the week. */
export const windowGap = gap;

/** Another post of the same subreddit less than a day from window `w` (ignoring `except`). */
export function nearbyPost(plan, name, w, except = null, minGapHours = 24) {
  return plan.find((o) => o !== except && o.name === name && gap(o.win, w) < minGapHours) || null;
}

/**
 * Where a post could move: its subreddit's strongest windows other than the current one, Peak
 * first, then Strong, then Good, each strongest first. `clean` keeps a day from the subreddit's
 * other posts; `warned` doesn't (`near` is the post it comes close to). When another post starts in
 * that window, `taken` is that post, and moving there swaps the two; if that swap lands the other
 * post within a day of a post in its own subreddit, `takenNear` is that post and the option is warned.
 */
export function moveOptions(plan, entry, scores, { limit = 4, look = 14 } = {}) {
  const clean = [], warned = [];
  const options = topWindows(scores, look).filter((w) => w !== entry.win)
    .map((w) => ({ win: w, strength: windowStrength(scores, w), score: windowScore(scores, w) }))
    .sort((a, b) => STRENGTH_RANK[a.strength] - STRENGTH_RANK[b.strength] || b.score - a.score);
  for (const o of options) {
    const near = nearbyPost(plan, entry.name, o.win, entry);
    const taken = plan.find((p) => p !== entry && p.win === o.win) || null;
    const takenNear = taken ? nearbyPost(plan, taken.name, entry.win, taken) : null;
    (near || takenNear ? warned : clean).push({ ...o, near, taken, takenNear });
  }
  return { clean: clean.slice(0, limit), warned: warned.slice(0, 2) };
}

/**
 * Posts to swap with, best for both first: the two windows' scores, each for the subreddit that
 * would move there, added up. Swaps that land a post within a day of another post in its
 * subreddit come last, with `warn` set.
 */
export function swapOptions(plan, entry, scoresByName, { limit = 5 } = {}) {
  const mine = scoresByName.get(entry.name);
  return plan.filter((o) => o !== entry && o.name !== entry.name && o.win !== entry.win).map((o) => {
    const theirs = scoresByName.get(o.name);
    const warn = nearbyPost(plan, entry.name, o.win, entry) || nearbyPost(plan, o.name, entry.win, o);
    return {
      other: o,
      mineGets: { win: o.win, strength: windowStrength(mine, o.win) },
      theirsGets: { win: entry.win, strength: windowStrength(theirs, entry.win) },
      value: windowScore(mine, o.win) + windowScore(theirs, entry.win),
      warn: Boolean(warn),
    };
  }).sort((a, b) => a.warn - b.warn || b.value - a.value).slice(0, limit);
}

/** Move one post; if another post starts in that window, the two swap. Returns the new plan. */
export function movePost(plan, entry, to, scoresByName) {
  const taken = plan.find((p) => p !== entry && p.win === to);
  return plan.map((p) => {
    if (p === entry) return place(p, to, scoresByName.get(p.name));
    if (p === taken) return place(p, entry.win, scoresByName.get(p.name));
    return p;
  }).sort(byWindow);
}

/**
 * Where a day's windows overlap: { count, from, to } in hours of that day (to may pass 24 when the
 * last window runs past midnight), or null. count is how many posts share some hour with another.
 */
export function dayOverlap(items) {
  const inOverlap = new Set();
  let from = null, to = null;
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const s = Math.max(items[i].hour, items[j].hour), e = Math.min(items[i].hour, items[j].hour) + WINDOW_HOURS;
      if (e > s) {
        inOverlap.add(i); inOverlap.add(j);
        from = from === null ? s : Math.min(from, s);
        to = to === null ? e : Math.max(to, e);
      }
    }
  }
  return inOverlap.size ? { count: inOverlap.size, from, to } : null;
}

const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

/**
 * Spreadsheet of the schedule. The byte-order mark makes Excel read it as UTF-8. Day and time are
 * the window's start (when to post), Window its full span, and Edited says whether the person
 * moved the post from where the planner put it.
 */
export function scheduleToCSV(entries, { timeZone, hourText }) {
  const rows = [['Day', `Time (${timeZone})`, 'Window', 'Subreddit', 'Strength', 'Edited', 'Post link', 'Subreddit', 'Rules']];
  for (const e of entries) {
    const l = redditLinks(e.name);
    const window = `${hourText(e.hour)} to ${hourText((e.hour + WINDOW_HOURS) % 24)}`;
    rows.push([DAYS[e.day], hourText(e.hour), window, `r/${e.name}`, e.strength, e.edited ? 'Yes' : 'No', l.post, l.open, l.rules]);
  }
  return '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

const icsText = (s) => String(s).replace(/\\/g, '\\\\').replace(/[,;]/g, (m) => `\\${m}`).replace(/\n/g, '\\n');
const pad = (n) => String(n).padStart(2, '0');

/** Calendar date (y, m, d) of a moment in a time zone. */
function localDate(ms, timeZone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric' })
    .formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
  return { y: Number(parts.year), m: Number(parts.month), d: Number(parts.day) };
}

/** The next time the weekly slot comes round, as an iCalendar local date-time. */
export function nextOccurrence(day, hour, timeZone, now = Date.now()) {
  const today = dayHour(now, timeZone);
  let ahead = (day - today.day + 7) % 7;
  if (ahead === 0 && hour <= today.hour) ahead = 7;
  const { y, m, d } = localDate(now, timeZone);
  const date = new Date(Date.UTC(y, m - 1, d + ahead));
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(hour)}0000`;
}

/**
 * Weekly repeating calendar reminders, one per scheduled post, with the post link attached. Each
 * event covers the post's 3-hour window and reminds at its start. Times are written in the chosen
 * IANA zone (TZID), which Google, Apple and Outlook calendars resolve themselves, so the reminders
 * stay at the same local hour across daylight saving.
 */
export function scheduleToICS(entries, { timeZone, now = Date.now() }) {
  const stamp = new Date(now).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tidewatch//Posting planner//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Posting plan'];
  for (const e of entries) {
    const l = redditLinks(e.name);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.name.toLowerCase()}-${e.win ?? e.slot}@tidewatch`,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=${timeZone}:${nextOccurrence(e.day, e.hour, timeZone, now)}`,
      `DURATION:PT${WINDOW_HOURS}H`,
      'RRULE:FREQ=WEEKLY',
      `SUMMARY:${icsText(`Post to r/${e.name}`)}`,
      `DESCRIPTION:${icsText(`${e.strength} ${WINDOW_HOURS}-hour window for r/${e.name}. Post: ${l.post}\nRules: ${l.rules}`)}`,
      `URL:${l.post}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(`Post to r/${e.name}`)}`, 'TRIGGER:PT0M', 'END:VALARM',
      'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

/** Subreddit names from free text: commas, spaces or new lines; r/ prefixes and reddit links work. */
export function parseSubreddits(text) {
  const seen = new Set();
  const out = [];
  for (const raw of String(text).split(/[\s,;]+/)) {
    const name = raw.replace(/^https?:\/\/(www\.|old\.)?reddit\.com\//i, '').replace(/^\/?r\//i, '').replace(/\/.*$/, '');
    if (!/^[A-Za-z0-9_]{2,21}$/.test(name) || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push(name);
  }
  return out;
}
