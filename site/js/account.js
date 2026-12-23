// Account check page: reads one Reddit account's posts, ranks each against its subreddit, and shows
// where it does best, what kinds of posts and hours work, removals and suggestions.
// The username lives in the page's #hash (never sent to any server but the archive) so a link can
// reopen the same check.
import { readRedditAccount, subredditBenchmark, SourceError } from './sources.js';
import { summarizeAccount, MIN_POSTS } from './account-core.js';
import { initTheme } from './theme.js';
import { h, timeZones, localZone } from './ui.js';

initTheme();
const $ = (id) => document.getElementById(id);
const form = $('account-form');
const userInput = $('account-user');
const tzSelect = $('account-tz');
const errorBox = $('account-error');
const progress = $('account-progress');
const results = $('account-results');
let controller = null;
let last = null; // { account, benchmarks } so a time zone change redraws without reading again

tzSelect.append(...timeZones().map((z) => h('option', { value: z, selected: z === localZone }, z === localZone ? `${z} (yours)` : z)));
tzSelect.addEventListener('change', () => { if (last) draw(last.account, last.benchmarks); });

const pct = (x) => (x === null || x === undefined ? '—' : `${Math.round(x * 100)}%`);
const beatCell = (x) => h('td', { class: 'num' }, x === null || x === undefined ? '—' : h('span', { class: 'beat' }, pct(x), h('i', { 'aria-hidden': 'true' }, h('b', { style: `width:${Math.round(x * 100)}%` }))));

form.addEventListener('submit', (e) => { e.preventDefault(); run(userInput.value); });

async function run(raw) {
  const name = raw.trim().replace(/^\/?u\//i, '');
  errorBox.hidden = true;
  if (!/^[A-Za-z0-9_-]{3,20}$/.test(name)) { showError('Reddit usernames are 3-20 letters, numbers, dashes or underscores.'); return; }
  history.replaceState(null, '', `#u=${encodeURIComponent(name)}`);
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  $('account-go').disabled = true;
  results.hidden = true;
  progress.hidden = false;
  progress.textContent = `Reading u/${name}'s posts from the archive…`;
  try {
    const account = await readRedditAccount(name, { signal, onProgress: (_, text) => { progress.textContent = `${text}…`; } });
    const subs = [...new Set(account.posts.filter((p) => !p.profile).map((p) => p.subreddit))];
    const benchmarks = new Map();
    for (const [i, sub] of subs.entries()) {
      progress.textContent = `Comparing with r/${sub} (${i + 1} of ${subs.length})…`;
      try { benchmarks.set(sub.toLowerCase(), await subredditBenchmark(sub, { signal })); } catch (err) {
        if (err.name === 'AbortError') throw err;
        benchmarks.set(sub.toLowerCase(), null); // archive busy or subreddit gone: shown without a comparison
      }
    }
    last = { account, benchmarks };
    progress.hidden = true;
    draw(account, benchmarks);
  } catch (err) {
    if (err.name === 'AbortError') return;
    progress.hidden = true;
    showError(err instanceof SourceError ? err.message : 'Something went wrong reading the archive. Try again in a minute.');
  } finally {
    $('account-go').disabled = false;
  }
}

function showError(text) {
  errorBox.textContent = text;
  errorBox.hidden = false;
}

function table(head, rows, numeric = []) {
  return h('div', { class: 'table-scroll' }, h('table', { class: 'data' },
    h('thead', {}, h('tr', {}, head.map((c, i) => h('th', { scope: 'col', class: numeric.includes(i) ? 'num' : null }, c)))),
    h('tbody', {}, rows)));
}

function groupPanel(title, desc, groups) {
  if (!groups.length) return null;
  return h('section', { class: 'panel' },
    h('div', { class: 'panel-head' }, h('h2', {}, title), h('p', {}, desc)),
    table(['', 'Posts', 'Beat their subreddit'], groups.map((g) => h('tr', {},
      h('th', { scope: 'row' }, g.label), h('td', { class: 'num' }, String(g.posts)), beatCell(g.beat))), [1, 2]));
}

function draw(account, benchmarks) {
  const timeZone = tzSelect.value;
  const s = summarizeAccount(account.posts, benchmarks, { timeZone });
  const o = s.overview;
  const name = account.username;
  const headline = h('p', { class: 'account-headline' },
    `u/${name} made `, h('strong', {}, `${o.posts} posts`), ` in the last ${account.days} days (about ${o.postsPerWeek.toFixed(1)} a week) across ${o.subreddits} subreddit${o.subreddits === 1 ? '' : 's'}. `,
    o.beat !== null ? ['On average, a post beat ', h('strong', {}, pct(o.beat)), ' of the other posts in its subreddit, where 50% is typical. '] : '',
    o.removed ? `${o.removed} of them ${o.removed === 1 ? 'was' : 'were'} removed${o.removedByReddit ? ` (${o.removedByReddit} by Reddit's filters)` : ''}.` : 'None were removed.');
  const notes = [];
  if (o.young) notes.push(`${o.young} post${o.young === 1 ? ' is' : 's are'} too new for the archive to have a final vote count, so ${o.young === 1 ? 'it is' : 'they are'} counted but not compared yet.`);
  if (o.profilePosts) notes.push(`${o.profilePosts} post${o.profilePosts === 1 ? ' is' : 's are'} on the profile itself and aren't compared with a subreddit.`);
  const missing = s.subreddits.filter((x) => !x.compared).map((x) => `r/${x.name}`);
  if (missing.length) notes.push(`The archive couldn't give a comparison for ${missing.join(', ')}, so posts there show no ranking.`);

  const subRows = s.subreddits.map((x) => h('tr', {},
    h('th', { scope: 'row' }, h('a', { href: `https://www.reddit.com/r/${x.name}/`, target: '_blank', rel: 'noopener noreferrer' }, `r/${x.name}`)),
    h('td', { class: 'num' }, String(x.posts)),
    h('td', { class: 'num' }, x.medianUpvotes === null ? '—' : String(x.medianUpvotes)),
    beatCell(x.ranked ? x.beat : null),
    h('td', { class: 'num' }, x.removed ? `${x.removed}${x.removedByReddit ? ` (${x.removedByReddit} Reddit)` : ''}` : '0'),
    h('td', {}, x.best ? h('a', { href: x.best.url, target: '_blank', rel: 'noopener noreferrer' }, `${x.best.upvotes} upvotes`) : '—')));

  const strong = s.subreddits.filter((x) => x.ranked >= MIN_POSTS && x.beat >= 0.5).slice(0, 8).map((x) => x.name);
  const plannerLink = strong.length ? h('p', {}, 'Plan a week in the subreddits where you do better than most: ', h('a', { href: `planner.html?subs=${encodeURIComponent(strong.join(','))}` }, `open the planner with ${strong.map((n) => `r/${n}`).join(', ')}`), '.') : null;

  results.replaceChildren(...[
    h('section', { class: 'panel' },
      h('div', { class: 'panel-head' }, h('h2', {}, `u/${name}`), h('p', {}, `Times are in ${timeZone}.`)),
      headline,
      notes.length ? h('div', { class: 'notes', style: 'margin-top:12px' }, notes.map((n) => h('p', {}, n))) : null),
    s.suggestions.length ? h('section', { class: 'panel' },
      h('div', { class: 'panel-head' }, h('h2', {}, 'What to try'), h('p', {}, 'These come from this account’s own numbers. They show what went well and what didn’t, but not why: content, timing and luck all play a part.')),
      h('div', { class: 'suggestions' }, s.suggestions.map((x) => h('p', { class: x.tone }, x.text))),
      plannerLink) : null,
    h('section', { class: 'panel' },
      h('div', { class: 'panel-head' }, h('h2', {}, 'Subreddits'), h('p', {}, '“Beat” is how a post’s upvotes compare with the other posts in that subreddit, averaged over this account’s posts there. Above 50% means its posts usually do better than most.')),
      table(['Subreddit', 'Posts', 'Median upvotes', 'Beat', 'Removed', 'Best post'], subRows, [1, 2, 3, 4])),
    h('div', { class: 'account-grid' },
      groupPanel('Kinds of posts', 'How each kind of post did against its subreddit.', s.kinds),
      groupPanel('Time of day', `When the posts went up, in ${timeZone}. With a few dozen posts this is a rough guide.`, s.blocks),
      groupPanel('Title length', 'How posts did by the length of their title.', s.titles)),
    s.top.length ? h('section', { class: 'panel' },
      h('div', { class: 'panel-head' }, h('h2', {}, 'Standout posts'), h('p', {}, 'The posts that did best compared with their subreddit.')),
      h('ol', { class: 'top-posts' }, s.top.map((p) => h('li', {}, h('a', { href: p.url, target: '_blank', rel: 'noopener noreferrer' }, p.title || 'Untitled'),
        ` in r/${p.subreddit}: ${p.upvotes} upvotes, beat ${pct(p.pct)} of its posts`)))) : null,
  ].filter(Boolean));
  results.hidden = false;
}

const fromHash = new URLSearchParams(location.hash.slice(1)).get('u');
if (fromHash) { userInput.value = fromHash; run(fromHash); }
