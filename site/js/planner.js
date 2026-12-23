// Posting planner page: reads several subreddits, lays out a week of posts in their best 3-hour
// windows (printed zine style), and lets people move or swap posts in a Change dialog. With a Reddit
// username it also reads that account's posts and gives one more post a week to subreddits where
// they usually do well and one fewer where they usually do poorly (postsPerWeekFor). The username
// is kept out of the page link, so a copied plan doesn't name the account.
import { SOURCES, scheduleBackgroundRefresh, savedReadCount, forgetSavedReads, readRedditAccount, benchmarkFrom, SourceError } from './sources.js';
import { summarizeAccount } from './account-core.js';
import { analyze, DAYS, hourLabel, dayHour } from './analysis.js';
import { renderHeatmap, legend } from './charts.js';
import {
  buildSchedule, scheduleToCSV, scheduleToICS, parseSubreddits, redditLinks, MONDAY_FIRST, WINDOW_HOURS,
  withWindows, windowStrength, windowGap, topWindows, applyEdits, editsOf, encodeEdits, decodeEdits,
  moveOptions, swapOptions, movePost, nearbyPost, dayOverlap, postsPerWeekFor, FIT_MIN_POSTS,
} from './planner-core.js';
import { h, timeZones, download, localZone, hour12, setupForgetButton, setupFeedbackLink, feedbackHref, archiveStoppedNote } from './ui.js';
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
  // Posts moved by hand: [{ name, from, to }] in window start slots. They live in the page link
  // (edits=...), so a copied link, a reload or a bookmark keeps them; nothing else stores them.
  edits: [],
  droppedEdits: 0, // edits from the link that no longer matched the plan
  // The poster's own Reddit account, when a username is given: null, { loading: name },
  // { username, posts } or { error }. Never put in the page link.
  account: null,
  accountController: null,
};

/* ---------- form ---------- */
const form = $('plan-form');
const subsInput = $('plan-subs');
const perSelect = $('plan-per');
const metricSelect = $('plan-metric');
const tzSelect = $('plan-tz');
const userInput = $('plan-user');
for (const z of timeZones()) tzSelect.append(h('option', { value: z }, z === localZone ? `${z} (yours)` : z));

function syncURL() {
  const q = new URLSearchParams();
  if (state.subs.length) q.set('subs', state.subs.join(','));
  if (state.perWeek !== 3) q.set('per', state.perWeek);
  if (state.metric !== 'upvotes') q.set('metric', state.metric);
  if (state.timeZone !== localZone) q.set('tz', state.timeZone);
  if (state.edits.length) q.set('edits', encodeEdits(state.edits));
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
  clearEdits();
  syncURL();
  readAccount(userInput.value);
  readAll();
});
// Changing an option after the reads only redraws the plan; nothing is read again. Hand edits
// belong to the plan they were made on, so a new plan starts without them.
for (const el of [perSelect, metricSelect, tzSelect]) {
  el.addEventListener('change', () => { readForm(); clearEdits(); syncURL(); if (state.reads.size) render(); });
}
function clearEdits() { state.edits = []; state.droppedEdits = 0; }

/* ---------- the poster's own account (optional) ---------- */
async function readAccount(raw) {
  const name = raw.trim().replace(/^\/?u\//i, '');
  const error = $('plan-error');
  if (!name) { state.accountController?.abort(); state.account = null; return; }
  if (!/^[A-Za-z0-9_-]{3,20}$/.test(name)) {
    error.textContent = 'Reddit usernames are 3-20 letters, numbers, dashes or underscores. The plan is built without one.';
    error.hidden = false;
    state.account = null;
    return;
  }
  // Already read this visit: reuse it.
  if (state.account?.username?.toLowerCase() === name.toLowerCase()) return;
  state.accountController?.abort();
  const controller = new AbortController();
  state.accountController = controller;
  state.account = { loading: name };
  try {
    const { username, posts } = await readRedditAccount(name, { signal: controller.signal });
    state.account = { username, posts };
  } catch (err) {
    if (err.name === 'AbortError') return;
    state.account = { error: err instanceof SourceError ? err.message : `Couldn't read u/${name}'s posts from the archive just now, so the plan uses the same number of posts everywhere.` };
  }
  if (state.reads.size) render();
}

/**
 * The poster's results in each analyzed subreddit (lower-case name -> { beat, ranked, posts }),
 * each post ranked against that subreddit's loaded read. Empty without an account.
 */
function accountFits(analyzed) {
  if (!state.account?.posts) return new Map();
  const benchmarks = new Map(analyzed.map(({ name, data }) => [name.toLowerCase(), benchmarkFrom(data)]));
  const wanted = state.account.posts.filter((p) => benchmarks.has(p.subreddit.toLowerCase()));
  const { subreddits } = summarizeAccount(wanted, benchmarks);
  return new Map(subreddits.map((s) => [s.name.toLowerCase(), s]));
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

  const scoresByName = new Map(analyzed.map((a) => [a.name, a.scores]));
  const fits = accountFits(analyzed);
  for (const a of analyzed) {
    a.fit = fits.get(a.name.toLowerCase()) || null;
    Object.assign(a, postsPerWeekFor(state.perWeek, a.fit));
  }
  const suggested = withWindows(buildSchedule(analyzed, { perWeek: state.perWeek }), scoresByName);
  // Edits for subreddits still being read wait; the rest are applied, and ones that no longer
  // match the plan (the data changed since the link was made) are dropped and mentioned.
  const loaded = new Set(analyzed.map((a) => a.name.toLowerCase()));
  const pending = state.edits.filter((x) => !loaded.has(x.name.toLowerCase()));
  const { plan, dropped } = applyEdits(suggested, state.edits.filter((x) => loaded.has(x.name.toLowerCase())), scoresByName);
  if (dropped) state.droppedEdits += dropped;
  state.edits = [...editsOf(plan), ...pending];
  syncURL();
  view = { plan, scoresByName };

  const now = dayHour(Date.now(), state.timeZone);
  const weekKey = (day, hour) => MONDAY_FIRST.indexOf(day) * 24 + hour;
  const nowKey = weekKey(now.day, now.hour);
  const upcoming = plan.find((e) => weekKey(e.day, e.hour) >= nowKey) || plan[0];
  const fileBase = `posting-plan-${new Date().toISOString().slice(0, 10)}`;
  const editedCount = plan.filter((e) => e.edited).length;
  const subCount = new Set(plan.map((e) => e.name)).size;

  const days = MONDAY_FIRST.map((d) => {
    const items = plan.filter((e) => e.day === d);
    const isToday = d === now.day;
    const overlap = dayOverlap(items);
    return h('section', { class: `z-day${isToday ? ' today' : ''}`, 'aria-labelledby': `z-day-${d}` },
      h('div', { class: 'z-day-head' },
        h('h3', { id: `z-day-${d}` }, DAYS[d]),
        isToday ? h('span', { class: 'z-today' }, 'Today') : null,
        h('span', { class: 'z-count' }, items.length === 1 ? '1 post' : `${items.length} posts`)),
      items.length ? strip(items) : null,
      overlap ? h('p', { class: 'z-overlap' }, h('b', {}, `${overlap.count} windows overlap`), ` between ${hourText(overlap.from % 24)} and ${hourText(overlap.to % 24)}.`) : null,
      items.length
        ? h('ol', { class: 'z-rows' }, items.map((e) => postRow(e, e === upcoming, plan)))
        : h('p', { class: 'plan-empty' }, 'No posts planned'));
  });

  const actions = h('div', { class: 'z-actions' },
    h('button', { type: 'button', class: 'zbtn solid', onclick: () => download(`${fileBase}.csv`, scheduleToCSV(plan, { timeZone: state.timeZone, hourText }), 'text/csv;charset=utf-8') }, 'Download spreadsheet'),
    h('button', { type: 'button', class: 'zbtn', onclick: () => download(`${fileBase}.ics`, scheduleToICS(plan, { timeZone: state.timeZone }), 'text/calendar;charset=utf-8') }, 'Add to calendar'),
    h('button', { type: 'button', class: 'zbtn', onclick: (e) => copyLink(e.currentTarget) }, 'Copy link'));

  const words = h('span', { class: 'z-words' }, h('span', {}, 'Your'), ' ', h('span', {}, 'week'));
  const mast = h('header', { class: 'z-mast' },
    // The pink copy is printed slightly off register under the navy one; screen readers get one.
    h('h2', { class: 'z-title', tabindex: '-1' }, h('span', { class: 'plate-pink', 'aria-hidden': 'true' }, words.cloneNode(true)), h('span', { class: 'plate-ink' }, words)),
    h('div', { class: 'z-side' },
      h('p', { class: 'z-summary' }, h('b', {}, `${plan.length} ${plan.length === 1 ? 'post' : 'posts'} in ${subCount} ${subCount === 1 ? 'subreddit' : 'subreddits'}.`),
        ` Each one sits in one of that subreddit’s strongest ${WINDOW_HOURS}-hour windows, at least 24 hours from your other posts there. Times are ${state.timeZone}.`,
        fitSentence(analyzed)),
      actions,
      h('div', { class: 'z-key' },
        h('dl', { 'aria-label': 'How to read the strips' },
          [['peak', 'Peak'], ['strong', 'Strong'], ['good', 'Good'], ['over', 'Overlap']].map(([k, label]) => h('div', {}, h('dt', { class: `ink-${k}` }), h('dd', {}, label)))),
        h('p', {}, 'Peak windows hold an hour within 10% of that subreddit’s best hour of the week, Strong ones within 30%. Where windows overlap the inks print over each other; each post has its own start time, so posting at the start of its window keeps them apart.'))));

  const notices = [];
  const stopped = analyzed.find((a) => a.data.archiveStopped)?.data.archiveStopped;
  if (stopped) notices.push(h('p', { class: 'notice' }, archiveStoppedNote(stopped)));
  if (state.account?.loading) notices.push(h('p', { class: 'notice', role: 'status' }, `Reading u/${state.account.loading}’s posts to see where you do best… The plan updates when that’s done.`));
  if (state.account?.error) notices.push(h('p', { class: 'notice' }, state.account.error));
  if (editedCount) {
    notices.push(h('div', { class: 'z-stop', role: 'status' },
      h('p', {}, `You changed ${editedCount === 1 ? '1 post' : `${editedCount} posts`}. The spreadsheet, calendar reminders and link include your changes.`),
      h('button', { type: 'button', class: 'zbtn', onclick: resetEdits }, 'Reset to suggested plan')));
  }
  if (state.droppedEdits) {
    notices.push(h('p', { class: 'notice' }, `${state.droppedEdits === 1 ? '1 change' : `${state.droppedEdits} changes`} from this link no longer matched the plan, because the subreddits’ data was updated since, so ${state.droppedEdits === 1 ? 'it was' : 'they were'} left out.`));
  }

  const summaryRows = analyzed.map(({ name, data, r, scores }) => {
    const l = redditLinks(name);
    const members = data.profile.stats?.find((s) => s.label === 'Members')?.value;
    const conf = confidence(r);
    return h('tr', {},
      h('th', { scope: 'row' },
        h('a', { href: l.open, target: '_blank', rel: 'noopener noreferrer' }, subName(name)),
        h('span', { class: 'sub-meta' }, `${members ? `${members} members, ` : ''}${r.counts.eligible.toLocaleString()} posts read`)),
      // The same #1 to #3 marks as the heatmap below, darkest first.
      h('td', {}, h('ol', { class: 'time-chips', 'aria-label': 'Best windows, strongest first' },
        topWindows(scores).map((w, i) => h('li', { class: `chip chip-${i + 1}` }, h('span', { class: 'chip-rank', 'aria-hidden': 'true' }, String(i + 1)), `${DAYS[Math.floor(w / 24)].slice(0, 3)} ${windowText(w)}`)))),
      h('td', { 'data-label': 'Based on' }, h('span', { class: `tag tag-${conf.level}`, title: conf.tip }, conf.label)),
      state.account?.posts ? h('td', { 'data-label': 'Your posts' }, fitCell(fits.get(name.toLowerCase()), analyzed.find((a) => a.name === name))) : null,
      h('td', { class: 'num', 'data-label': 'Removed by Reddit' }, removalTag(r.removals)),
      h('td', { class: 'num' }, h('a', { href: `./?source=reddit&q=${encodeURIComponent(name)}`, 'aria-label': `Full analysis of r/${name}` }, 'Details')));
  });

  host.replaceChildren(...[
    h('div', { class: 'zine' }, mast, ...notices, h('div', { class: 'z-sheet' }, days),
      h('p', { class: 'planner-hint z-rules-hint' }, 'Check each subreddit’s rules before posting: many allow one post a day, and some need verification first. Change on any post shows its rules.')),
    analyzed.length ? heatPanel(analyzed, plan, now) : null,
    h('section', { class: 'panel planner-summary' },
      h('div', { class: 'panel-head' }, h('h3', {}, 'Best times by subreddit'), h('p', {}, `Each subreddit’s three strongest ${WINDOW_HOURS}-hour windows, numbered like the heatmap.`)),
      h('div', { class: 'table-scroll' }, h('table', { class: 'data' },
        h('thead', {}, h('tr', {}, ['Subreddit', 'Best windows', 'Based on', state.account?.posts ? 'Your posts' : null, 'Removed by Reddit', '']
          .filter((c) => c !== null).map((c, i, all) => h('th', { scope: 'col', class: i >= all.length - 2 ? 'num' : null }, c)))),
        h('tbody', {}, summaryRows))),
      tagKey(analyzed),
      feedbackHref() ? h('p', { class: 'panel-foot' }, h('span', {}, 'Posted at these times? ', h('a', { href: feedbackHref({ topic: 'times' }) }, 'Tell us how it went'), ', or suggest a subreddit to load every day.')) : null),
    failed.length ? h('div', { class: 'notice' }, h('strong', {}, 'Left out of the plan: '),
      failed.map((f, i) => [i ? '; ' : '', `r/${f.name} (${f.error})`])) : null].filter(Boolean));
  drawHeat?.();
}

/** One sentence on how the poster's own results changed the plan, or null. */
function fitSentence(analyzed) {
  if (!state.account?.posts) return null;
  const list = (xs) => xs.map((a) => `r/${a.name}`).join(', ');
  const more = analyzed.filter((a) => a.change > 0), fewer = analyzed.filter((a) => a.change < 0);
  const who = `u/${state.account.username}`;
  if (!more.length && !fewer.length) return ` ${who}’s posts don’t clearly do better or worse in any of these subreddits yet, so each gets the same number.`;
  const parts = [];
  if (more.length) parts.push(`one more post a week in ${list(more)}, where your posts usually beat most others`);
  if (fewer.length) parts.push(`one fewer in ${list(fewer)}, where they usually don’t`);
  return ` From ${who}’s last 90 days: ${parts.join('; ')}.`;
}

/** "Beat 71% of posts" over how many of the poster's posts, and the change it made, for the table. */
function fitCell(fit, a) {
  if (!fit || !fit.ranked) return h('span', { class: 'sub-meta' }, 'No posts here yet');
  const text = `Beat ${Math.round(fit.beat * 100)}% (${fit.ranked} ${fit.ranked === 1 ? 'post' : 'posts'})`;
  if (fit.ranked < FIT_MIN_POSTS) return h('span', { title: `Fewer than ${FIT_MIN_POSTS} posts, so the plan doesn't change for it yet.` }, text);
  const change = a?.change > 0 ? h('span', { class: 'tag tag-strong' }, '+1 a week') : a?.change < 0 ? h('span', { class: 'tag tag-removed-mid' }, '−1 a week') : null;
  return h('span', {}, text, change ? ' ' : null, change);
}

/* ---------- the week, zine style ---------- */
let view = null; // { plan, scoresByName } of the last render, for the Change dialog
const windowText = (w) => `${hourText(w % 24)} to ${hourText((w + WINDOW_HOURS) % 24)}`;
const shortWhen = (w) => `${DAYS[Math.floor(w / 24)].slice(0, 3)} ${hourText(w % 24)}`;
const postKey = (e) => `${e.name}|${e.planned}`;
const mark = (strength) => h('span', { class: `z-str ink-${strength.toLowerCase()}` }, strength);
const WARN_PATH = 'M10.3 4.6 3 17.5A2 2 0 0 0 4.7 20.5h14.6a2 2 0 0 0 1.7-3L13.7 4.6a2 2 0 0 0-3.4 0ZM12 10v4M12 17h.01';
function warnIcon() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'z-icon'); svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', WARN_PATH);
  svg.append(path);
  return svg;
}
const warning = (text) => h('span', { class: 'z-warn' }, warnIcon(), h('span', {}, h('b', {}, 'Warning. '), text));

/** A day's windows printed on one 24-hour strip; overlapping inks blend. Decorative: the rows say it all. */
function strip(items) {
  const bed = h('div', { class: 'z-bed' });
  for (const e of items) {
    const bar = h('i', { class: `ink-${e.strength.toLowerCase()}` });
    bar.style.setProperty('--s', e.hour);
    bar.style.setProperty('--e', Math.min(e.hour + WINDOW_HOURS, 24));
    bed.append(bar);
  }
  const tick = (at, text) => { const b = h('b', {}, text); b.style.left = `${at}%`; return b; };
  return h('div', { class: 'z-strip', 'aria-hidden': 'true' }, bed,
    h('div', { class: 'z-ticks' }, tick(0, hourText(0)), tick(25, hourText(6)), tick(50, hourText(12)), tick(75, hourText(18)), tick(100, hourText(0))));
}

function postRow(e, isNext, plan) {
  const l = redditLinks(e.name);
  const near = e.edited ? nearbyPost(plan, e.name, e.win, e) : null;
  return h('li', { class: `z-row${isNext ? ' next' : ''}${e.edited ? ' edited' : ''}` },
    h('span', { class: 'z-t' }, h('b', {}, hourText(e.hour)), h('span', {}, `to ${hourText((e.hour + WINDOW_HOURS) % 24)}`)),
    h('span', { class: 'z-who' },
      h('a', { class: 'z-name', href: l.open, target: '_blank', rel: 'noopener noreferrer' }, subName(e.name)),
      mark(e.strength),
      isNext ? h('span', { class: 'z-next' }, 'Next') : null,
      e.edited ? h('span', { class: 'z-edited' }, 'Changed by you') : null),
    h('span', { class: 'z-acts' },
      h('a', { class: `zbtn${isNext ? ' solid' : ''}`, href: l.post, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Post to r/${e.name}` }, 'Post'),
      h('button', { type: 'button', class: 'zbtn quiet', 'data-post': postKey(e), 'aria-label': `Change the r/${e.name} post on ${DAYS[e.day]} at ${hourText(e.hour)}`, onclick: () => openChange(e) }, 'Change')),
    near ? h('p', { class: 'z-row-warn' }, warning(`Within a day of your ${DAYS[near.day]} ${hourText(near.hour)} post here. Many subreddits allow one post a day.`)) : null);
}

/* ---------- editing: the Change dialog ---------- */
function commit(newPlan, focusKey) {
  state.edits = [...editsOf(newPlan), ...state.edits.filter((x) => !newPlan.some((e) => e.name.toLowerCase() === x.name.toLowerCase()))];
  render();
  // The rows were redrawn, so put focus back on the moved post's Change button.
  document.querySelector(`[data-post="${CSS.escape(focusKey)}"]`)?.focus();
}

function resetEdits() {
  state.edits = [];
  state.droppedEdits = 0;
  render();
  $('plan-results').querySelector('.z-title')?.focus();
}

function openChange(entry) {
  const { plan, scoresByName } = view;
  const scores = scoresByName.get(entry.name);
  const l = redditLinks(entry.name);
  const dialog = h('dialog', { class: 'z-slip', 'aria-labelledby': 'z-slip-title' });
  const body = h('div', { class: 'z-slip-body' });
  const done = (newPlan) => { dialog.close(); commit(newPlan, postKey(entry)); };

  const option = ({ when, strength, notes = [], label, onclick, current = false, extraClass = '' }) => h('div', { class: `z-opt${current ? ' current' : ''}${extraClass}` },
    h('span', { class: 'z-when' }, ...when),
    h('span', { class: 'z-meta' }, strength ? mark(strength) : null, ...notes),
    h('button', { type: 'button', class: `zbtn${current ? '' : ' solid'}`, onclick }, label));
  const whenOf = (w) => [h('b', {}, shortWhen(w)), h('span', {}, `to ${hourText((w + WINDOW_HOURS) % 24)}`)];

  const moveTab = () => {
    const { clean, warned } = moveOptions(plan, entry, scores);
    const toOption = (o) => option({
      when: whenOf(o.win),
      strength: o.strength,
      notes: [
        o.near ? warning(`Within a day of your ${DAYS[o.near.day]} ${hourText(o.near.hour)} post here.`) : null,
        o.taken ? h('span', {}, `Swaps with r/${o.taken.name}, which moves to ${DAYS[entry.day]} ${windowText(entry.win)}.`) : null,
        o.takenNear ? warning(`That puts r/${o.taken.name} within a day of its ${DAYS[o.takenNear.day]} ${hourText(o.takenNear.hour)} post.`) : null,
      ].filter(Boolean),
      label: 'Move here',
      onclick: () => done(movePost(plan, entry, o.win, scoresByName)),
    });
    return [
      option({ when: [...whenOf(entry.win), h('span', { class: 'z-next' }, 'Now')], strength: entry.strength, label: 'Keep', current: true, onclick: () => dialog.close() }),
      clean.length ? [h('h3', { class: 'z-group' }, 'Best open times'), clean.map(toOption)] : null,
      entry.planned !== entry.win ? option({ when: whenOf(entry.planned), strength: windowStrength(scores, entry.planned), notes: [h('span', {}, 'Where the planner put it')], label: 'Move back', onclick: () => done(movePost(plan, entry, entry.planned, scoresByName)) }) : null,
      warned.length ? [h('h3', { class: 'z-group' }, 'Also possible, with a warning'), warned.map(toOption)] : null,
    ].flat(2).filter(Boolean);
  };

  const swapTab = () => {
    const swaps = swapOptions(plan, entry, scoresByName);
    if (!swaps.length) return [h('p', { class: 'z-empty' }, 'There are no posts in other subreddits to swap with.')];
    return [h('h3', { class: 'z-group' }, 'Best swaps for both'), ...swaps.map((s) => option({
      extraClass: ' swap',
      when: [h('b', {}, `r/${s.other.name}`), h('span', {}, `now ${shortWhen(s.other.win)} to ${hourText((s.other.win + WINDOW_HOURS) % 24)}`)],
      notes: [h('span', { class: 'z-land' },
        h('span', {}, `r/${entry.name} moves to ${DAYS[s.other.day].slice(0, 3)} ${windowText(s.other.win)} `, mark(s.mineGets.strength)),
        h('span', {}, `r/${s.other.name} moves to ${DAYS[entry.day].slice(0, 3)} ${windowText(entry.win)} `, mark(s.theirsGets.strength)),
        s.warn ? warning('One of them lands within a day of another post in its subreddit.') : null)],
      label: 'Swap',
      onclick: () => done(movePost(plan, entry, s.other.win, scoresByName)),
    }))];
  };

  const tabs = [['move', 'Move to another time', moveTab], ['swap', 'Swap with another post', swapTab]];
  const tabButtons = tabs.map(([key, label, fill]) => h('button', { type: 'button', 'aria-pressed': String(key === 'move'), onclick: (ev) => {
    for (const b of tabButtons) b.setAttribute('aria-pressed', String(b === ev.currentTarget));
    body.replaceChildren(...fill());
    body.scrollTop = 0;
  } }, label));
  body.replaceChildren(...moveTab());

  dialog.append(
    h('div', { class: 'z-slip-head' },
      h('h2', { id: 'z-slip-title' }, `r/${entry.name}, ${DAYS[entry.day]}`),
      h('p', { class: 'z-now' }, `Now ${windowText(entry.win)}, ${entry.strength}. `, h('a', { href: l.rules, target: '_blank', rel: 'noopener noreferrer' }, 'Subreddit rules')),
      h('div', { class: 'z-tabs', role: 'group', 'aria-label': 'How to change this post' }, tabButtons)),
    body,
    h('div', { class: 'z-slip-foot' }, h('span', {}, 'Warnings never block a change.'), h('button', { type: 'button', class: 'zbtn', onclick: () => dialog.close() }, 'Cancel')));
  // A click on the dimmed backdrop (the dialog element itself, outside its content) closes it.
  dialog.addEventListener('click', (ev) => { if (ev.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}

/* ---------- weekly heatmap, one subreddit at a time ---------- */
let drawHeat = null;

/** Why one of a subreddit's top windows isn't in the plan, in a short sentence (null if it is). */
function whyNotPlanned(w, name, plan) {
  const mine = plan.filter((e) => e.name === name);
  if (mine.some((e) => windowGap(e.win, w) < WINDOW_HOURS)) return null;
  const near = mine.find((e) => windowGap(e.win, w) < 24);
  if (near) return `within a day of your ${DAYS[near.day]} ${hourText(near.hour)} post here, and posts in one subreddit stay at least 24 hours apart`;
  const other = plan.find((e) => e.win === w);
  if (other) return `taken by your r/${other.name} post, and no two posts start at the same hour`;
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
    const mine = plan.filter((e) => e.name === name);
    // Every hour of each planned window is ringed.
    const planned = new Set(mine.flatMap((e) => Array.from({ length: WINDOW_HOURS }, (_, k) => (e.win + k) % 168)));
    // #1 to #3 sit on the first hour of the subreddit's three strongest windows.
    const tops = topWindows(scores, 3);
    const ranks = new Map(tops.map((w, i) => [w, i + 1]));
    const base = r.basis === 'best'
      ? `Every hour of the week for r/${name}. The stronger the blue, the better; #1 to #3 start its three strongest ${WINDOW_HOURS}-hour windows, and ringed hours are your planned windows.`
      : `Every hour of the week for r/${name}, based on when it is most active. The stronger the blue, the busier; ringed hours are your planned windows.`;
    // Say why a top window isn't in the plan, so a missing #2 or #3 doesn't look like a mistake.
    const byReason = new Map();
    tops.forEach((w, i) => {
      const why = whyNotPlanned(w, name, plan);
      if (why) (byReason.get(why) || byReason.set(why, []).get(why)).push(`#${i + 1}`);
    });
    const reasons = [...byReason].map(([why, rs]) => `${rs.join(' and ')} ${rs.length === 1 ? 'is' : 'are'} ${why}.`);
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
        const rank = ranks.get(slot);
        return [
          `${DAYS[d]} ${hourRange(hr)}${rank ? ` · #${rank}` : ''}${slot === now.day * 24 + now.hour ? ' (now)' : d === now.day ? ' (today)' : ''}`,
          v === null ? 'No data for this hour' : `Score ${Math.round(v)} of 100`,
          planned.has(slot) ? 'In your plan' : rank ? `Window #${rank} not in your plan: ${whyNotPlanned(slot, name, plan)}` : '',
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
  setTimeout(() => { button.textContent = 'Copy link'; }, 2500);
}

/* ---------- start from a shared link ---------- */
const params = new URLSearchParams(location.search);
const sharedSubs = parseSubreddits(params.get('subs') || '').slice(0, MAX_SUBS);
if (params.get('per') && [...perSelect.options].some((o) => o.value === params.get('per'))) perSelect.value = params.get('per');
if (params.get('metric') && [...metricSelect.options].some((o) => o.value === params.get('metric'))) metricSelect.value = params.get('metric');
tzSelect.value = [...tzSelect.options].some((o) => o.value === params.get('tz')) ? params.get('tz') : localZone;
readForm();
state.edits = decodeEdits(params.get('edits'));
if (sharedSubs.length) {
  subsInput.value = sharedSubs.join(', ');
  state.subs = sharedSubs;
  readAll();
}

// Bring subreddits this browser looked up recently up to date while the page sits idle.
scheduleBackgroundRefresh();
setupForgetButton({ count: savedReadCount, forget: forgetSavedReads });
setupFeedbackLink();
