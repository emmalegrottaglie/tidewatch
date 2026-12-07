// Posting planner logic with no DOM, so it can be tested in Node: turns each subreddit's
// best-time scores into a weekly schedule, and the schedule into a spreadsheet or a calendar.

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

/**
 * Pick posting slots for every subreddit.
 * subs: [{ name, scores }], scores being 168 numbers (slot = day * 24 + hour) or nulls.
 *
 * Each subreddit gets up to `perWeek` slots, at least `minGapHours` apart (24 by default, the
 * usual "one post a day" rule, counted in hours so 11 pm and midnight don't count as different
 * days), and no two subreddits share an hour. A slot's value is its score relative to that
 * subreddit's own best hour (0 to 100), so busy and quiet subreddits compete fairly, plus a large
 * bonus on each subreddit's #1 hour so it is always kept when free. The plan aims for the highest
 * total value:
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
    groups.push({ name: sub.name, rel, top: rel.indexOf(100), slots: [] });
  }
  if (!groups.length) return [];
  const k = Math.max(1, Math.min(perWeek, Math.floor(168 / minGapHours)));
  const owner = new Map(); // slot -> group index
  // A slot's value: its relative score, plus a bonus on the subreddit's own #1 hour so the plan
  // always keeps that hour when it is free (larger than anything the other slots can add up to).
  const TOP_BONUS = 1000, PER_POST = 10_000;
  const value = (g, slot) => g.rel[slot] + (slot === g.top ? TOP_BONUS : 0);
  const fits = (g, slot, ignore = null) => g.rel[slot] !== null && g.slots.every((t) => t === ignore || gap(t, slot) >= minGapHours);
  const place = (gi, slot) => { groups[gi].slots.push(slot); owner.set(slot, gi); };
  const remove = (gi, slot) => { const g = groups[gi]; g.slots.splice(g.slots.indexOf(slot), 1); owner.delete(slot); };

  // 1. Greedy start.
  const candidates = [];
  groups.forEach((g, gi) => g.rel.forEach((v, slot) => { if (v !== null) candidates.push({ gi, slot, v: value(g, slot) }); }));
  candidates.sort((a, b) => b.v - a.v || a.slot - b.slot || a.gi - b.gi);
  for (const c of candidates) {
    const g = groups[c.gi];
    if (g.slots.length < k && !owner.has(c.slot) && fits(g, c.slot)) place(c.gi, c.slot);
  }

  // The best set of up to k slots for one subreddit, at least minGapHours apart round the week,
  // among slots no other subreddit holds. More posts always beat fewer; then the highest total.
  const bestSet = (gi) => {
    const g = groups[gi];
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

const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

/** Spreadsheet of the schedule. The byte-order mark makes Excel read it as UTF-8. */
export function scheduleToCSV(entries, { timeZone, hourText }) {
  const rows = [['Day', `Time (${timeZone})`, 'Subreddit', 'Strength', 'Score vs its best hour', 'Post link', 'Subreddit', 'Rules']];
  for (const e of entries) {
    const l = redditLinks(e.name);
    rows.push([DAYS[e.day], hourText(e.hour), `r/${e.name}`, e.strength, e.relative, l.post, l.open, l.rules]);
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
 * Weekly repeating calendar reminders, one per scheduled post, with the post link attached.
 * Times are written in the chosen IANA zone (TZID), which Google, Apple and Outlook calendars
 * resolve themselves, so the reminders stay at the same local hour across daylight saving.
 */
export function scheduleToICS(entries, { timeZone, now = Date.now() }) {
  const stamp = new Date(now).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tidewatch//Posting planner//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Posting plan'];
  for (const e of entries) {
    const l = redditLinks(e.name);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.name.toLowerCase()}-${e.slot}@tidewatch`,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=${timeZone}:${nextOccurrence(e.day, e.hour, timeZone, now)}`,
      'DURATION:PT30M',
      'RRULE:FREQ=WEEKLY',
      `SUMMARY:${icsText(`Post to r/${e.name}`)}`,
      `DESCRIPTION:${icsText(`${e.strength} time for r/${e.name}. Post: ${l.post}\nRules: ${l.rules}`)}`,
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
