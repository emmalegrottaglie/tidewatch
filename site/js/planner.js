// Posting planner page: reads several subreddits, then lays out a week of posts at their best hours.
import { SOURCES, scheduleBackgroundRefresh, savedReadCount, forgetSavedReads } from './sources.js';
import { analyze, DAYS, hourLabel, dayHour, rankSlots } from './analysis.js';
import { renderHeatmap, legend } from './charts.js';
import { buildSchedule, scheduleToCSV, scheduleToICS, parseSubreddits, redditLinks, MONDAY_FIRST } from './planner-core.js';
import { h, timeZones, download, localZone, hour12, setupForgetButton, setupFeedbackLink, feedbackHref } from './ui.js';
import { initTheme } from './theme.js';

initTheme();

const MAX_SUBS = 25;
const $ = (id) => document.getElementById(id);
const hourText = (hr) => hourLabel(hr, { hour12 });
const hourRange = (hr) => `${hourLabel(hr, { hour12, style: 'range' })} to ${hourLabel((hr + 1) % 24, { hour12, style: 'range' })}`;

/**
 * "r/traaansbiansAfterDark" with line-break chances between its words (lower case followed by
 * upper case, or an underscore), so long names wrap at a word instead of running under the
 * Post button or breaking mid-word.
 */
function subName(name) {
  const parts = `r/${name}`.split(/(?<=[a-z0-9])(?=[A-Z])|(?<=_)/);
  return parts.flatMap((part, i) => (i ? [h('wbr'), part] : [part]));
}

const state = {
  subs: [],
  reads: new Map(), // lower-case name -> { name, data } or { name, error }
  perWeek: 3,
  metric: 'upvotes',
  timeZone: localZone,
  controller: null,
  heatSub: null, // subreddit shown in the heatmap at the bottom
};

/* ---------- form ---------- */
const form = $('plan-form');
const subsInput = $('plan-subs');
const perSelect = $('plan-per');
const metricSelect = $('plan-metric');
const tzSelect = $('plan-tz');
for (const z of timeZones()) tzSelect.append(h('option', { value: z }, z === localZone ? `${z} (yours)` : z));

function syncURL() {
  const q = new URLSearchParams();
  if (state.subs.length) q.set('subs', state.subs.join(','));
  if (state.perWeek !== 3) q.set('per', state.perWeek);
  if (state.metric !== 'upvotes') q.set('metric', state.metric);
  if (state.timeZone !== localZone) q.set('tz', state.timeZone);
  history.replaceState(null, '', q.toString() ? `?${q}` : location.pathname);
}

function readForm() {
  state.perWeek = Number(perSelect.value);
  state.metric = metricSelect.value;
  state.timeZone = tzSelect.value;
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const subs = parseSubreddits(subsInput.value);
  const error = $('plan-error');
  if (!subs.length) { error.textContent = 'Add at least one subreddit name, like photography or r/analog.'; error.hidden = false; return; }
  if (subs.length > MAX_SUBS) { error.textContent = `That's ${subs.length} subreddits. The planner reads up to ${MAX_SUBS} at a time.`; error.hidden = false; return; }
  error.hidden = true;
  readForm();
  state.subs = subs;
  syncURL();
  readAll();
});
// Changing an option after the reads only redraws the plan; nothing is read again.
for (const el of [perSelect, metricSelect, tzSelect]) {
  el.addEventListener('change', () => { readForm(); syncURL(); if (state.reads.size) render(); });
}

/* ---------- reading ---------- */
const progressHost = $('plan-progress');
const rows = new Map();

function progressRow(name) {
  const bar = h('i');
  const status = h('span', { class: 'status' }, 'Waiting');
  const row = h('li', {}, h('span', { class: 'name' }, `r/${name}`), h('span', { class: 'meter', 'aria-hidden': 'true' }, bar), status);
  rows.set(name.toLowerCase(), { row, bar, status });
  return row;
}

function setRow(name, { fraction, text, state: s }) {
  const r = rows.get(name.toLowerCase());
  if (!r) return;
  if (fraction !== undefined) r.bar.style.transform = `scaleX(${fraction})`;
  if (text) r.status.textContent = text;
  if (s) r.row.dataset.state = s;
}

async function readAll() {
  state.controller?.abort();
  const controller = new AbortController();
  state.controller = controller;
  rows.clear();
  const cancel = h('button', { type: 'button', class: 'btn btn-quiet', onclick: () => controller.abort() }, 'Stop reading');
  progressHost.replaceChildren(
    h('div', { class: 'planner-progress-head' }, h('h2', {}, 'Reading subreddits'), cancel),
    h('p', { class: 'planner-hint' }, 'Popular subreddits load straight away from the daily update. Others take up to a minute each and are read one at a time, so the archive can keep up. You’ll see results as each one finishes.'),
    h('ol', { class: 'progress-list' }, state.subs.map(progressRow)));
  progressHost.hidden = false;
  $('plan-go').disabled = true;
  try {
    // Saved copies are plain files, so fetch them all at once; only the archive needs one at a time.
    await Promise.all(state.subs.map(async (name) => {
      const key = name.toLowerCase();
      if (state.reads.get(key)?.data) { setRow(name, { fraction: 1, text: 'Ready', state: 'done' }); return; }
      // A browser can briefly hold an older sources.js without cached() after a deploy; then
      // every subreddit goes through the one-at-a-time loop below, which still uses saved copies.
      const data = SOURCES.reddit.cached ? await SOURCES.reddit.cached(name, { signal: controller.signal }) : null;
      if (!data) return;
      state.reads.set(key, { name: data.profile.name.replace(/^r\//, ''), data });
      setRow(name, { fraction: 1, text: 'Ready (saved copy)', state: 'done' });
    }));
    render();
    for (const name of state.subs) {
      const key = name.toLowerCase();
      if (state.reads.get(key)?.data) continue;
      setRow(name, { fraction: 0.02, text: 'Reading…', state: 'busy' });
      try {
        const data = await SOURCES.reddit.fetch(name, {
          signal: controller.signal,
          onProgress: (f) => setRow(name, { fraction: Math.max(0.02, f), text: `Reading… ${Math.round(f * 100)}%` }),
        });
        state.reads.set(key, { name: data.profile.name.replace(/^r\//, ''), data });
        setRow(name, { fraction: 1, text: data.snapshot ? 'Ready (saved copy)' : 'Ready', state: 'done' });
      } catch (err) {
        if (err.name === 'AbortError') throw err;
        state.reads.set(key, { name, error: err.message });
        setRow(name, { fraction: 1, text: err.message, state: 'failed' });
      }
      render();
    }
    cancel.remove();
  } catch (err) {
    if (err.name !== 'AbortError') throw err;
    for (const name of state.subs) if (!state.reads.has(name.toLowerCase())) setRow(name, { text: 'Stopped', state: 'failed' });
    cancel.remove();
  } finally {
    if (state.controller === controller) $('plan-go').disabled = false;
  }
}

/* ---------- plan ---------- */
/** Share of posts removed, as a whole percentage ("<1%" for a few, "0%" for none). */
function removedShare(share) {
  if (share === 0) return '0%';
  return share < 0.01 ? '<1%' : `${Math.round(share * 100)}%`;
}

/** Where a subreddit's best times come from: { level, label, tip } for a colored tag. */
function confidence(r) {
  if (r.lowSample) return { level: 'few', label: 'Few posts', tip: 'Only a few posts could be scored, so treat these times as a rough guide.' };
  // trust: how far "the same posters do better at these hours" clears what chance gives for this
  // many posts. Without it the hours follow when the audience is active.
  if (r.basis === 'best' && r.trust >= 1 / 3) return { level: 'strong', label: 'Strong pattern', tip: 'The same people did better posting at these hours, on different days, clearly more than chance would explain.' };
  if (r.basis === 'best' && r.trust > 0) return { level: 'some', label: 'Some pattern', tip: 'The same people did somewhat better at these hours; the times also lean on when people are online.' };
  return { level: 'busy', label: 'Busiest hours', tip: 'No hour reliably did better for the same poster, so these are the hours when the most people are online.' };
}

/** Key for the tags in the best-times table, listing only the ones that appear in it. */
const TAG_KEY = [
  ['strong', 'Strong pattern', 'the same people did clearly better posting at these hours'],
  ['some', 'Some pattern', 'the same people did somewhat better at these hours; the times also lean on when people are online'],
  ['busy', 'Busiest hours', 'no hour did reliably better, so these are when the most people are online'],
  ['few', 'Few posts', 'too few posts to go on, so treat these times as a rough guide'],
];
function tagKey(analyzed) {
  const levels = new Set(analyzed.map(({ r }) => confidence(r).level));
  const rows = TAG_KEY.filter(([level]) => levels.has(level))
    .map(([level, label, text]) => h('div', {}, h('dt', {}, h('span', { class: `tag tag-${level}` }, label)), h('dd', {}, text)));
  if (analyzed.some(({ r }) => r.removals?.redditShare >= 0.2)) {
    rows.push(h('div', {}, h('dt', {}, h('span', { class: 'tag tag-removed-high' }, '20%+')), h('dd', {}, 'Reddit’s filters remove many posts there, whatever the time')));
  }
  return rows.length ? h('dl', { class: 'tag-key' }, rows) : null;
}

/** Removal share as a colored tag: low, notable (5% or more) or high (20% or more). */
function removalTag(removals) {
  if (!removals) return h('span', { class: 'tag tag-none', title: 'Not recorded in this copy yet; it appears after the next daily update or a fresh read.' }, '—');
  const share = removals.redditShare;
  const level = share >= 0.2 ? 'high' : share >= 0.05 ? 'mid' : 'low';
  return h('span', { class: `tag tag-removed-${level}`, title: `Reddit's filters removed ${removals.reddit.toLocaleString()} of ${removals.total.toLocaleString()} posts read before anyone saw them.` }, removedShare(share));
}

// Analyses are kept per subreddit read and settings, so switching the heatmap's subreddit redraws
// without re-scoring every subreddit (the permutation test makes each analysis take ~70 ms).
const analyses = new WeakMap(); // data -> Map(settings key -> result)
function analyzeOnce(data) {
  const key = `${state.timeZone}|${state.metric}`;
  let byKey = analyses.get(data);
  if (!byKey) analyses.set(data, (byKey = new Map()));
  if (!byKey.has(key)) byKey.set(key, analyze(data, { timeZone: state.timeZone, metric: state.metric, minAgeHours: data.minAgeHours ?? 24 }));
  return byKey.get(key);
}

function render() {
  const analyzed = [];
  const failed = [];
  for (const name of state.subs) {
    const read = state.reads.get(name.toLowerCase());
    if (!read) continue;
    if (read.error) { failed.push(read); continue; }
    const r = analyzeOnce(read.data);
    if (r.basis === 'none') { failed.push({ name: read.name, error: 'Not enough posts to find a pattern.' }); continue; }
    analyzed.push({ name: read.name, data: read.data, r, scores: r.rankingScores });
  }
  const host = $('plan-results');
  if (!analyzed.length && !failed.length) { host.hidden = true; return; }
  host.hidden = false;

  const plan = buildSchedule(analyzed, { perWeek: state.perWeek });
  const now = dayHour(Date.now(), state.timeZone);
  const nowKey = (MONDAY_FIRST.indexOf(now.day) * 24) + now.hour;
  const upcoming = plan.find((e) => MONDAY_FIRST.indexOf(e.day) * 24 + e.hour >= nowKey) || plan[0];
  const fileBase = `posting-plan-${new Date().toISOString().slice(0, 10)}`;

  const actions = h('div', { class: 'planner-actions' },
    h('button', { type: 'button', class: 'btn btn-quiet', onclick: () => download(`${fileBase}.csv`, scheduleToCSV(plan, { timeZone: state.timeZone, hourText }), 'text/csv;charset=utf-8') }, 'Download spreadsheet'),
    h('button', { type: 'button', class: 'btn btn-quiet', onclick: () => download(`${fileBase}.ics`, scheduleToICS(plan, { timeZone: state.timeZone }), 'text/calendar;charset=utf-8') }, 'Add reminders to calendar'),
    h('button', { type: 'button', class: 'btn btn-quiet', onclick: (e) => copyLink(e.currentTarget) }, 'Copy link to this plan'));

  const days = MONDAY_FIRST.map((d) => {
    const items = plan.filter((e) => e.day === d);
    const isToday = d === now.day;
    return h('section', { class: `plan-day${isToday ? ' today' : ''}` },
      h('h3', {}, DAYS[d], isToday ? h('span', { class: 'today-tag' }, 'Today') : null),
      items.length
        ? h('ol', { class: 'plan-list' }, items.map((e) => {
          const l = redditLinks(e.name);
          return h('li', { class: e === upcoming ? 'next' : null },
            h('span', { class: 'time' }, hourText(e.hour)),
            h('span', { class: 'sub' }, h('a', { href: l.open, target: '_blank', rel: 'noopener noreferrer' }, subName(e.name)),
              h('span', { class: `strength ${e.strength.toLowerCase()}` }, e.strength),
              e === upcoming ? h('span', { class: 'next-tag' }, 'Next') : null),
            h('span', { class: 'links' },
              h('a', { class: 'post-link', href: l.post, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Post to r/${e.name}` }, 'Post'),
              h('a', { href: l.rules, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Rules of r/${e.name}` }, 'Rules')));
        }))
        : h('p', { class: 'plan-empty' }, 'No posts planned'));
  });

  const summaryRows = analyzed.map(({ name, data, r }) => {
    const l = redditLinks(name);
    const members = data.profile.stats?.find((s) => s.label === 'Members')?.value;
    const conf = confidence(r);
    return h('tr', {},
      h('th', { scope: 'row' },
        h('a', { href: l.open, target: '_blank', rel: 'noopener noreferrer' }, subName(name)),
        h('span', { class: 'sub-meta' }, `${members ? `${members} members, ` : ''}${r.counts.eligible.toLocaleString()} posts read`)),
      // The same #1 to #3 marks as the heatmap above, darkest first.
      h('td', {}, h('ol', { class: 'time-chips', 'aria-label': 'Best times, strongest first' },
        r.top.slice(0, 3).map((s, i) => h('li', { class: `chip chip-${i + 1}` }, h('span', { class: 'chip-rank', 'aria-hidden': 'true' }, String(i + 1)), `${DAYS[s.day].slice(0, 3)} ${hourText(s.hour)}`)))),
      h('td', { 'data-label': 'Based on' }, h('span', { class: `tag tag-${conf.level}`, title: conf.tip }, conf.label)),
      h('td', { class: 'num', 'data-label': 'Removed by Reddit' }, removalTag(r.removals)),
      h('td', { class: 'num' }, h('a', { href: `./?source=reddit&q=${encodeURIComponent(name)}`, 'aria-label': `Full analysis of r/${name}` }, 'Details')));
  });

  host.replaceChildren(...[
    h('div', { class: 'planner-head' },
      h('div', {}, h('h2', {}, 'Your week'),
        h('p', {}, `${plan.length} posts across ${analyzed.length} subreddit${analyzed.length === 1 ? '' : 's'}, each at one of its strongest hours. Posts in the same subreddit are at least 24 hours apart, and no two posts share an hour. Times are in ${state.timeZone}.`)),
      actions),
    h('div', { class: 'plan-week' }, days),
    h('p', { class: 'planner-hint' }, 'Peak means within 10% of that subreddit’s best hour of the week, and Strong means within 30%. Check each subreddit’s rules before posting: many allow one post a day, and some need verification first.'),
    analyzed.length ? heatPanel(analyzed, plan, now) : null,
    h('section', { class: 'panel planner-summary' },
      h('div', { class: 'panel-head' }, h('h3', {}, 'Best times by subreddit'), h('p', {}, 'Each subreddit’s three strongest hours, numbered like the heatmap.')),
      h('div', { class: 'table-scroll' }, h('table', { class: 'data' },
        h('thead', {}, h('tr', {}, ['Subreddit', 'Best times', 'Based on', 'Removed by Reddit', ''].map((c, i) => h('th', { scope: 'col', class: i >= 3 ? 'num' : null }, c)))),
        h('tbody', {}, summaryRows))),
      tagKey(analyzed),
      feedbackHref() ? h('p', { class: 'panel-foot' }, h('span', {}, 'Posted at these times? ', h('a', { href: feedbackHref({ topic: 'times' }) }, 'Tell us how it went'), ', or suggest a subreddit to load every day.')) : null),
    failed.length ? h('div', { class: 'notice' }, h('strong', {}, 'Left out of the plan: '),
      failed.map((f, i) => [i ? '; ' : '', `r/${f.name} (${f.error})`])) : null].filter(Boolean));
  drawHeat?.();
}

/* ---------- weekly heatmap, one subreddit at a time ---------- */
let drawHeat = null;

/** Why one of a subreddit's top hours isn't in the plan, in a short sentence (null if it is). */
function whyNotPlanned(slot, name, plan) {
  const mine = plan.filter((e) => e.name === name);
  if (mine.some((e) => e.slot === slot)) return null;
  const near = mine.find((e) => { const d = Math.abs(e.slot - slot) % 168; return Math.min(d, 168 - d) < 24; });
  if (near) return `within a day of your ${DAYS[near.day]} ${hourText(near.hour)} post here, and posts in one subreddit stay at least 24 hours apart`;
  const other = plan.find((e) => e.slot === slot);
  if (other) return `taken by your r/${other.name} post, and the plan never puts two posts in the same hour`;
  return `left out because your plan already has ${mine.length} post${mine.length === 1 ? '' : 's'} here this week`;
}
function heatPanel(analyzed, plan, now) {
  if (!analyzed.some((a) => a.name === state.heatSub)) state.heatSub = analyzed[0].name;
  const host = h('div', { class: 'heat-container' });
  const desc = h('p', {});
  const picker = h('div', { class: 'segmented heat-picker', role: 'group', 'aria-label': 'Subreddit shown in the heatmap' },
    analyzed.map((a) => h('button', { type: 'button', 'aria-pressed': String(a.name === state.heatSub), onclick: () => { state.heatSub = a.name; render(); } }, `r/${a.name}`)));
  drawHeat = () => {
    drawHeat = null;
    const { name, r, scores } = analyzed.find((a) => a.name === state.heatSub);
    const planned = new Set(plan.filter((e) => e.name === name).map((e) => e.slot));
    const ranks = new Map(rankSlots(scores, 3).map((s, i) => [s.slot, i + 1]));
    const base = r.basis === 'best'
      ? `Every hour of the week for r/${name}. The stronger the blue, the better; #1 to #3 are its strongest hours, and ringed hours are in your plan.`
      : `Every hour of the week for r/${name}, based on when it is most active. The stronger the blue, the busier; ringed hours are in your plan.`;
    // Say why a top-three hour isn't in the plan, so a missing #2 or #3 doesn't look like a mistake.
    const skipped = [...ranks].filter(([slot]) => !planned.has(slot));
    const byReason = new Map();
    for (const [slot, rank] of skipped) { const why = whyNotPlanned(slot, name, plan); (byReason.get(why) || byReason.set(why, []).get(why)).push(`#${rank}`); }
    const reasons = [...byReason].map(([why, ranks2]) => `${ranks2.join(' and ')} ${ranks2.length === 1 ? 'is' : 'are'} ${why}.`);
    desc.textContent = reasons.length ? `${base} ${reasons.join(' ')}` : base;
    renderHeatmap(host, {
      values: scores,
      ranks,
      now,
      dayNames: DAYS,
      hourLabel: hourText,
      label: `Heatmap of the best times to post on r/${name} by day and hour`,
      tipLines: (slot) => {
        const d = Math.floor(slot / 24), hr = slot % 24, v = scores[slot];
        return [
          `${DAYS[d]} ${hourRange(hr)}${ranks.get(slot) ? ` · #${ranks.get(slot)}` : ''}${slot === now.day * 24 + now.hour ? ' (now)' : d === now.day ? ' (today)' : ''}`,
          v === null ? 'No data for this hour' : `Score ${Math.round(v)} of 100`,
          planned.has(slot) ? 'In your plan' : ranks.get(slot) ? `Not in your plan: ${whyNotPlanned(slot, name, plan)}` : '',
        ].filter(Boolean);
      },
    });
    for (const slot of planned) host.querySelector(`.cell[data-slot="${slot}"]`)?.classList.add('planned');
  };
  return h('section', { class: 'panel planner-heat' },
    h('div', { class: 'panel-head' }, h('h3', {}, 'Best hours of the week'), desc, picker),
    host,
    h('div', { class: 'panel-foot' }, legend('Weaker', 'Best'), h('span', { class: 'planned-key' }, h('i', { 'aria-hidden': 'true' }), 'In your plan'), h('span', { class: 'now-key' }, h('i', { 'aria-hidden': 'true' }), 'Now'), h('span', {}, `Time zone: ${state.timeZone}`)));
}

async function copyLink(button) {
  try {
    await navigator.clipboard.writeText(location.href);
    button.textContent = 'Link copied';
  } catch {
    button.textContent = 'Couldn’t copy. Use the address bar.';
  }
  setTimeout(() => { button.textContent = 'Copy link to this plan'; }, 2500);
}

/* ---------- start from a shared link ---------- */
const params = new URLSearchParams(location.search);
const sharedSubs = parseSubreddits(params.get('subs') || '').slice(0, MAX_SUBS);
if (params.get('per') && [...perSelect.options].some((o) => o.value === params.get('per'))) perSelect.value = params.get('per');
if (params.get('metric') && [...metricSelect.options].some((o) => o.value === params.get('metric'))) metricSelect.value = params.get('metric');
tzSelect.value = [...tzSelect.options].some((o) => o.value === params.get('tz')) ? params.get('tz') : localZone;
readForm();
if (sharedSubs.length) {
  subsInput.value = sharedSubs.join(', ');
  state.subs = sharedSubs;
  readAll();
}

// Bring subreddits this browser looked up recently up to date while the page sits idle.
scheduleBackgroundRefresh();
setupForgetButton({ count: savedReadCount, forget: forgetSavedReads });
setupFeedbackLink();
