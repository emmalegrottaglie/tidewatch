// Data sources. Each one turns a query into normalized posts (see analysis.js)
// using only public APIs that answer browser requests from any origin (CORS),
// so the whole site can run from GitHub Pages with no server and no keys.

const DAY = 86_400_000;

class SourceError extends Error {}

async function getJSON(url, { signal, retries = 2 } = {}) {
  for (let attempt = 0; ; attempt++) {
    let res;
    try {
      res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
    } catch (e) {
      if (e.name === 'AbortError') throw e;
      // In a browser, the archive's rate-limit answers (HTTP 429) carry no CORS header, so they
      // arrive as a failed request. Its limit window is about 20 seconds, so wait it out rather
      // than give up after a second or two: 3, 8 and 20 seconds, plus jitter.
      const waits = [3000, 8000, 20000];
      if (attempt < waits.length) { await sleep(waits[attempt] + Math.random() * 1500, signal); continue; }
      // While the archive is down its error answers carry no CORS header either, so they land here too.
      throw new SourceError(url.startsWith(ARCTIC)
        ? `Couldn't reach the Reddit archive. It may be down for now (${ARCTIC_STATUS} shows its state), or check your connection.`
        : `Couldn't reach ${new URL(url).host}. Check your connection, or try again in a minute.`);
    }
    if (res.status === 429 && attempt < retries) {
      const wait = Number(res.headers.get('retry-after') || res.headers.get('x-ratelimit-reset') || 5);
      await sleep(Math.min(wait, 30) * 1000, signal);
      continue;
    }
    if (res.status >= 500 && attempt < retries) { await sleep(1000 * (attempt + 1), signal); continue; }
    let body = null;
    try { body = await res.json(); } catch { /* non-JSON error page */ }
    // Arctic Shift reports overload as an error body ("Timeout. Maybe slow down a bit"); back off and retry.
    // The jitter keeps parallel requests from retrying in lockstep and hitting the archive together again.
    if (body && typeof body.error === 'string' && /timeout|slow down/i.test(body.error) && attempt < retries + 2) {
      await sleep(1500 * (attempt + 1) + Math.random() * 1500, signal);
      continue;
    }
    if (!res.ok || (body && body.data === null && body.error)) {
      const err = new SourceError((body && (body.error || body.message)) || `${new URL(url).host} replied with an error (${res.status}).`);
      err.status = res.status;
      throw err;
    }
    return body;
  }
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('Aborted', 'AbortError')); }, { once: true });
  });
}

export function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return null; }
}

function stripHTML(html) {
  if (!html) return '';
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n'), 'text/html');
    return (doc.body.textContent || '').trim();
  }
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Run async jobs with a concurrency limit. */
async function pool(jobs, limit) {
  const results = new Array(jobs.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, jobs.length) }, async () => {
    while (next < jobs.length) { const i = next++; results[i] = await jobs[i](); }
  }));
  return results;
}

/* ------------------------------------------------------------------ Reddit */
// reddit.com no longer answers logged-out browser requests (403, no CORS
// headers), so subreddit data comes from the Arctic Shift archive
// (https://arctic-shift.photon-reddit.com). It records each post seconds after
// it appears, then fetches it again about 36 hours later and updates its score
// and comment count, so posts older than two days carry real upvote and
// comment totals.

const ARCTIC = 'https://arctic-shift.photon-reddit.com/api';
const ARCTIC_STATUS = 'status.arctic-shift.photon-reddit.com';

/**
 * When the archive stopped collecting. It has recorded nothing since this moment, because Reddit
 * started blocking it (https://github.com/ArthurHeitmann/arctic_shift/issues/99). A copy read after
 * it has two faults, which skipArchiveGap corrects.
 */
export const ARCHIVE_STOPPED = Date.UTC(2026, 11, 17, 18, 10, 20);
/** Posts from the last two days before the stop missed the archive's second visit, so their vote counts are first impressions, not final. */
export const missedSecondVisit = (createdAt) => createdAt > ARCHIVE_STOPPED - REDDIT_SETTLED_HOURS * 3600_000 && createdAt <= ARCHIVE_STOPPED;

/**
 * Correct a subreddit read for the time the archive wasn't collecting. The hours after it stopped
 * would otherwise count as hours when nobody was online, so they are cut out of the activity
 * coverage, up to the first post or comment recorded afterwards (so coverage resumes by itself when
 * the archive does). Posts that missed its second visit are left out of the scores.
 * Coverage that ends before the stop is left as it is.
 */
export function skipArchiveGap(data) {
  const { activity } = data;
  const last = Math.max(0, ...(activity?.intervals || []).map(([, end]) => end));
  const posts = data.posts.map((p) => (missedSecondVisit(p.createdAt) ? { ...p, excludeFromPerformance: true } : p));
  if (last <= ARCHIVE_STOPPED) return { ...data, posts };
  const resumed = activity.timestamps.reduce((min, t) => (t > ARCHIVE_STOPPED && t < min ? t : min), Infinity);
  const intervals = activity.intervals.flatMap(([a, b]) => [[a, Math.min(b, ARCHIVE_STOPPED)], [Math.max(a, resumed), b]]).filter(([a, b]) => b > a);
  // The note on how much comment activity was read counted those hours too.
  const days = intervals.reduce((sum, [a, b]) => sum + b - a, 0) / DAY;
  const span = days < 1 ? `${Math.round(days * 24)} hours` : `${days.toFixed(1)} days`;
  const notes = data.notes?.map((n) => n.replace(/^(The comment activity view covers )[\d.]+ (?:hours|days)/, `$1${span}`));
  return { ...data, ...(notes && { notes }), posts, activity: { ...activity, intervals }, archiveStopped: resumed === Infinity ? ARCHIVE_STOPPED : null };
}
// Only posts this old are scored: the archive's second fetch happens around 36 hours.
const REDDIT_SETTLED_HOURS = 48;

/**
 * Fetch an archive endpoint backwards in time over several lanes at once.
 * The window is split into `lanes` equal slices; each lane pages back from its
 * slice end until it reaches the slice start or runs out of pages. Returns the
 * items and the time intervals that were fetched completely.
 *
 * When the archive is overloaded a page can keep failing after its retries. That
 * ends only its own lane: the pages read so far are kept and the interval stops
 * where the lane stopped. The read fails only when every lane failed outright.
 */
async function fetchLanes({ path, params, start, end, lanes, pagesPerLane, signal, onPage }) {
  const span = (end - start) / lanes;
  const intervals = [];
  const items = [];
  const errors = [];
  const jobs = Array.from({ length: lanes }, (_, i) => async () => {
    const laneStart = start + i * span;
    const laneEnd = start + (i + 1) * span;
    let before = laneEnd;
    let reachedStart = false;
    for (let page = 0; page < pagesPerLane; page++) {
      const q = new URLSearchParams({ ...params, before: String(Math.floor(before / 1000)), after: String(Math.floor(laneStart / 1000)), sort: 'desc' });
      let body;
      try {
        body = await getJSON(`${ARCTIC}${path}?${q}`, { signal });
      } catch (e) {
        if (e.name === 'AbortError' || !(e instanceof SourceError)) throw e;
        errors.push(e);
        onPage?.(pagesPerLane - page); // count the lane's remaining pages so progress still reaches the end
        break;
      }
      const data = body.data || [];
      onPage?.();
      if (!data.length) { reachedStart = true; break; }
      for (const d of data) items.push(d);
      const oldest = Math.min(...data.map((d) => d.created_utc)) * 1000;
      if (oldest >= before) { reachedStart = true; break; } // no progress; treat as done
      before = oldest;
      if (before <= laneStart) { reachedStart = true; break; }
    }
    if (before < laneEnd || reachedStart) intervals.push([reachedStart ? laneStart : before, laneEnd]);
  });
  await pool(jobs, 3);
  if (!items.length && errors.length) throw errors[0];
  return { items, intervals: mergeIntervals(intervals), failedPages: errors.length };
}

/**
 * One page before each of `samples` moments, two hours apart, with consecutive
 * samples placed in different weeks so no single week dominates. Each page
 * covers a short stretch exactly, which is enough to estimate the rate at that
 * hour of the week and to collect posts published then.
 */
async function samplePages({ path, params, end, samples, signal, onPage }) {
  const items = [];
  const intervals = [];
  const errors = [];
  const hourAligned = Math.floor(end / 3600_000) * 3600_000;
  const jobs = Array.from({ length: samples }, (_, i) => async () => {
    const t = hourAligned - i * 2 * 3600_000 - (i % 4) * 7 * DAY + 50 * 60_000; // 50 minutes into the hour
    const q = new URLSearchParams({ ...params, before: String(Math.floor(t / 1000)), sort: 'desc' });
    let data;
    try {
      data = (await getJSON(`${ARCTIC}${path}?${q}`, { signal })).data || [];
    } catch (e) {
      // A sample the overloaded archive won't answer is left out, like an hour with no posts.
      if (e.name === 'AbortError' || !(e instanceof SourceError)) throw e;
      errors.push(e);
      onPage?.();
      return;
    }
    onPage?.();
    if (data.length < 2) return;
    for (const d of data) items.push(d);
    intervals.push([Math.min(...data.map((d) => d.created_utc)) * 1000, t]);
  });
  await pool(jobs, 3);
  if (!items.length && errors.length) throw errors[0];
  return { items, intervals: mergeIntervals(intervals), sampled: true, failedPages: errors.length };
}

function mergeIntervals(list) {
  const s = [...list].sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [a, b] of s) {
    const last = out[out.length - 1];
    if (last && a <= last[1] + 1000) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

function formatCount(n) {
  if (!Number.isFinite(n)) return '—';
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}m`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}k`;
  return String(n);
}
export { formatCount };

/** How long one page of posts lasted just before the settled cutoff, from a single probe read. */
async function postPageSpan(params, signal) {
  const before = Math.floor((Date.now() - REDDIT_SETTLED_HOURS * 3600_000) / 1000);
  const probe = (await getJSON(`${ARCTIC}/posts/search?${new URLSearchParams({ ...params, fields: 'created_utc', sort: 'desc', before: String(before) })}`, { signal })).data || [];
  return { count: probe.length, span: probe.length > 1 ? (probe[0].created_utc - probe[probe.length - 1].created_utc) * 1000 : DAY };
}

/**
 * Popular subreddits are precomputed every day by the data pipeline (scripts/reddit-snapshots.mjs)
 * and served from this site, which spares the archive and the visitor ~70 requests. Returns null
 * when there is no snapshot or it is more than 30 days old, and the caller reads live instead. The
 * pipeline refreshes them daily; the long limit is for when the archive is down, since the best
 * hours of a week change slowly and an older copy, shown with its date, beats an error.
 */
const SNAPSHOT_MAX_AGE = 30 * DAY;
let snapshotIndex = null;
async function redditSnapshot(name, signal) {
  try {
    snapshotIndex ??= fetch('data/reddit/index.json', { signal }).then((r) => (r.ok ? r.json() : { subs: {} }));
    const entry = (await snapshotIndex).subs?.[name.toLowerCase()];
    if (!entry || Date.now() - entry.fetchedAt > SNAPSHOT_MAX_AGE) return null;
    const res = await fetch(`data/reddit/${name.toLowerCase()}.json`, { signal });
    return res.ok ? { ...skipArchiveGap(await res.json()), audience: true, snapshot: { fetchedAt: entry.fetchedAt, kind: 'daily' } } : null;
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    snapshotIndex = null;
    return null; // no data folder (local runs, forks without the pipeline): read live
  }
}

/**
 * Subreddits outside the daily snapshots are read live, which takes a while, so each live read is
 * kept in this browser (IndexedDB) and opening the same subreddit again within 12 hours is
 * instant. Older copies are kept for up to 7 days, so refreshStaleReads can bring them up to date
 * in the background and a read that fails can fall back to them, and are deleted after that.
 * Nothing in the store leaves the browser.
 * Storage can be missing or blocked (private windows, Node in the pipeline); then nothing is kept.
 */
const BROWSER_CACHE_MAX_AGE = 12 * 3600_000;
const BROWSER_KEEP_MAX_AGE = 7 * DAY;
function withReadStore(mode, use) {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { resolve(null); return; }
    const open = indexedDB.open('tidewatch', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('reads');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('reads', mode);
      const req = use(tx.objectStore('reads'));
      tx.oncomplete = () => { db.close(); resolve(req?.result ?? null); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}
async function browserCachedRead(key, maxAge = BROWSER_CACHE_MAX_AGE) {
  try {
    const entry = await withReadStore('readonly', (store) => store.get(key));
    return entry && Date.now() - entry.fetchedAt < maxAge
      ? { ...skipArchiveGap(entry.data), snapshot: { fetchedAt: entry.fetchedAt, kind: 'browser' } }
      : null;
  } catch { return null; }
}
async function browserSaveRead(key, data) {
  try {
    await withReadStore('readwrite', (store) => {
      // Drop reads past the keep window so the store doesn't grow with every subreddit ever opened.
      store.openCursor().onsuccess = (e) => {
        const cursor = e.target.result;
        if (!cursor) return;
        if (Date.now() - cursor.value.fetchedAt >= BROWSER_KEEP_MAX_AGE) cursor.delete();
        cursor.continue();
      };
      return store.put({ fetchedAt: Date.now(), data }, key);
    });
  } catch { /* storage full or blocked: the read still shows, it just isn't kept */ }
}

/** Saved Reddit reads in this browser: [{ key, name, fetchedAt }]. */
async function savedRedditReads() {
  try {
    const all = await withReadStore('readonly', (store) => store.getAll());
    const keys = await withReadStore('readonly', (store) => store.getAllKeys());
    return (keys || []).map((key, i) => ({ key, name: String(key).slice('reddit:'.length), fetchedAt: all[i]?.fetchedAt ?? 0 }))
      .filter((r) => String(r.key).startsWith('reddit:'));
  } catch { return []; }
}
async function browserDeleteRead(key) {
  try { await withReadStore('readwrite', (store) => store.delete(key)); } catch { /* nothing to do */ }
}

// Bumped by forgetSavedReads so a background refresh already under way doesn't save its read back.
let forgetGeneration = 0;

/** How many subreddits this browser has saved copies of (0 when storage is unavailable). */
export async function savedReadCount() {
  return (await savedRedditReads()).length;
}

/** Delete every subreddit copy saved in this browser. Returns how many were deleted. */
export async function forgetSavedReads() {
  forgetGeneration += 1;
  const count = await savedReadCount();
  try { await withReadStore('readwrite', (store) => store.clear()); } catch { return 0; }
  return count;
}

// Live reads the page itself has asked for; background refreshes wait while any is running.
let foregroundReads = 0;

/**
 * Bring this browser's saved subreddit reads up to date in the background, so a returning visitor's
 * planner and analyzer open instantly. Only reads already saved here (subreddits this browser looked
 * up in the last 7 days) are refreshed, one at a time, oldest first, and only once they are past the
 * 12-hour mark. A subreddit that now has a daily snapshot is dropped instead of re-read. It stops
 * when the page is hidden, offline or on a data saver, while the page runs its own read, and after
 * `max` refreshes. Other tabs of the site skip it while one tab is refreshing.
 * Returns the names refreshed.
 */
export async function refreshStaleReads({ signal, max = 5, now = () => Date.now() } = {}) {
  const run = async () => {
    const done = [];
    const due = (await savedRedditReads())
      .filter((r) => now() - r.fetchedAt >= BROWSER_CACHE_MAX_AGE && now() - r.fetchedAt < BROWSER_KEEP_MAX_AGE)
      .sort((a, b) => a.fetchedAt - b.fetchedAt);
    for (const read of due) {
      if (done.length >= max || signal?.aborted || !refreshAllowed()) break;
      while (foregroundReads > 0 && !signal?.aborted) await new Promise((r) => setTimeout(r, 2000));
      if (signal?.aborted) break;
      try {
        if (await redditSnapshot(read.name, signal)) { await browserDeleteRead(read.key); continue; }
        const generation = forgetGeneration;
        const result = await readSubreddit(read.name, { signal, onProgress: () => {} });
        if (generation !== forgetGeneration) break; // the visitor asked to forget their subreddits
        await browserSaveRead(read.key, result);
        done.push(read.name);
      } catch (e) {
        if (e.name === 'AbortError') break;
        // The archive is busy or the subreddit is gone; try again next visit.
      }
    }
    return done;
  };
  const locks = typeof navigator !== 'undefined' ? navigator.locks : null;
  return locks ? locks.request('tidewatch-background-refresh', { ifAvailable: true }, (lock) => (lock ? run() : [])) : run();
}

function refreshAllowed() {
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return false;
  if (typeof navigator !== 'undefined' && (navigator.onLine === false || navigator.connection?.saveData)) return false;
  return true;
}

/** Start refreshStaleReads once the page has been idle for a while. Call once per page. */
export function scheduleBackgroundRefresh({ delayMs = 15_000 } = {}) {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') return;
  const controller = new AbortController();
  window.addEventListener('pagehide', () => controller.abort(), { once: true });
  const start = () => refreshStaleReads({ signal: controller.signal }).catch(() => {});
  setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(start, { timeout: 10_000 }) : start()), delayMs);
}

/** Posts to aim for when choosing how far back to read (the full read caps at 2,000). */
const REDDIT_TARGET_POSTS = 1800;

const reddit = {
  id: 'reddit',
  label: 'Reddit',
  noun: 'subreddit',
  tagNoun: 'flair',
  prefix: 'r/',
  placeholder: 'photography',
  examples: ['photography', 'gaming', 'technology', 'science', 'AskReddit', 'SideProject', 'analog', 'webdev'],
  metrics: [
    { id: 'upvotes', label: 'Upvotes', noun: 'upvotes' },
    { id: 'comments', label: 'Comments', noun: 'comments' },
    { id: 'engagement', label: 'Upvotes + comments' },
  ],
  defaultMetric: 'upvotes',
  normalize: (q) => q.trim().replace(/^https?:\/\/(www\.|old\.)?reddit\.com\//i, '').replace(/^\/?r\//i, '').replace(/\/.*$/, ''),
  validate: (q) => /^[A-Za-z0-9_]{2,21}$/.test(q) || 'Subreddit names are 2-21 letters, numbers or underscores.',
  title: (q) => `r/${q}`,
  /** The daily snapshot or this browser's saved read, or null; never reads the archive. */
  async cached(name, { signal } = {}) {
    return await redditSnapshot(name, signal) ?? await browserCachedRead(`reddit:${name.toLowerCase()}`);
  },
  async fetch(name, { signal, onProgress, live = false }) {
    const cacheKey = `reddit:${name.toLowerCase()}`;
    if (!live) {
      const snapshot = await this.cached(name, { signal });
      if (snapshot) return snapshot;
    }
    foregroundReads += 1;
    try {
      const result = await readSubreddit(name, { signal, onProgress });
      await browserSaveRead(cacheKey, result);
      return result;
    } catch (e) {
      // The archive is down or busy: an older copy in this browser beats an error, unless the
      // visitor asked for a fresh read.
      const saved = live || !(e instanceof SourceError) ? null : await browserCachedRead(cacheKey, BROWSER_KEEP_MAX_AGE);
      if (saved) return saved;
      throw e;
    } finally {
      foregroundReads -= 1;
    }
  },
};

/**
 * Who removed a post, from the archive's removed_by_category as recorded when it first read the
 * post (usually within a minute of posting): 'reddit' for Reddit's sitewide filters and safety
 * teams, 'moderator' for the subreddit's moderators and AutoModerator, or null when it is up
 * (or its author deleted it, which says nothing about filtering).
 */
export function removalOf(category) {
  if (['reddit', 'anti_evil_ops', 'community_ops', 'content_takedown', 'copyright_takedown'].includes(category)) return 'reddit';
  if (['moderator', 'automod_filtered'].includes(category)) return 'moderator';
  return null;
}

/**
 * Mark posts that were removed before anyone saw them. The archive's `fields` filter can't return
 * removed_by_category, and full records are about 19 times larger than trimmed ones, so only posts
 * still at 1 point or less are looked up in full (250 per request): a removed post that scored more
 * was approved or seen before removal and needs no special treatment. Marked posts get `removed`
 * and are left out of the performance scores, since their score says nothing about their hour.
 * Returns false (and marks nothing) when a lookup fails, so no copy shows a partial removal rate.
 */
async function markRemovals(posts, { signal, onPage } = {}) {
  const low = posts.filter((p) => p.metrics.upvotes <= 1 && p.author !== 'AutoModerator');
  const byId = new Map(low.map((p) => [p.id, p]));
  const found = new Map();
  try {
    for (let i = 0; i < low.length; i += 250) {
      const ids = low.slice(i, i + 250).map((p) => p.id).join(',');
      const body = await getJSON(`${ARCTIC}/posts/ids?${new URLSearchParams({ ids })}`, { signal });
      for (const r of body.data || []) { const who = removalOf(r.removed_by_category); if (who && byId.has(r.id)) found.set(r.id, who); }
      onPage?.(0);
    }
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    return false;
  }
  for (const [id, who] of found) { const p = byId.get(id); p.removed = who; p.excludeFromPerformance = true; }
  return true;
}

/** Rough kind of a Reddit post from its archive record, for comparing what works. */
export function postKind(r) {
  if (r.is_self) return 'Text';
  if (r.is_gallery) return 'Gallery';
  const domain = String(r.domain || '');
  if (r.is_video || /video/.test(r.post_hint || '') || /(^|\.)(v\.redd\.it|redgifs\.com|gfycat\.com)$/.test(domain)) return 'Video or GIF';
  if (r.post_hint === 'image' || /^(i\.redd\.it|i\.imgur\.com)$/.test(domain)) return 'Image';
  return domain === 'reddit.com' || !domain ? 'Other' : 'Link';
}

/**
 * One Reddit account's own posts from the last `days` days (at most `maxPosts`), read newest first
 * from the archive. Accounts post far less than subreddits, so full records are affordable here and
 * give each post's kind and whether it was removed. Throws when the archive has no posts by them.
 */
export async function readRedditAccount(username, { signal, onProgress, days = 90, maxPosts = 500 } = {}) {
  const name = username.trim().replace(/^\/?u\//i, '');
  if (!/^[A-Za-z0-9_-]{3,20}$/.test(name)) throw new SourceError('Reddit usernames are 3-20 letters, numbers, dashes or underscores.');
  const since = Date.now() - days * DAY;
  const records = [];
  let before = Math.floor(Date.now() / 1000);
  while (records.length < maxPosts) {
    const body = await getJSON(`${ARCTIC}/posts/search?${new URLSearchParams({ author: name, limit: '100', sort: 'desc', before: String(before) })}`, { signal });
    const page = (body.data || []).filter((r) => r.created_utc * 1000 >= since);
    records.push(...page);
    onProgress?.(Math.min(1, records.length / maxPosts), `Reading u/${name}'s posts`);
    if (page.length < (body.data || []).length || (body.data || []).length < 100) break;
    before = body.data[body.data.length - 1].created_utc;
  }
  if (!records.length) throw new SourceError(`The archive has no posts by u/${name} from the last ${days} days. Check the spelling, or the account may be new or quiet.`);
  const seen = new Set();
  const posts = [];
  for (const r of records.slice(0, maxPosts)) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    posts.push({
      id: r.id,
      subreddit: r.subreddit,
      createdAt: r.created_utc * 1000,
      upvotes: Math.max(0, r.score || 0),
      comments: r.num_comments || 0,
      removed: removalOf(r.removed_by_category),
      kind: postKind(r),
      title: r.title || '',
      url: `https://www.reddit.com/r/${r.subreddit}/comments/${r.id}/`,
      profile: /^u_/i.test(r.subreddit),
      unsettled: missedSecondVisit(r.created_utc * 1000),
      crosspost: Boolean(r.crosspost_parent),
    });
  }
  return { username: records[0].author || name, posts, days, fetchedAt: Date.now() };
}

/**
 * Upvote scores of the settled posts in a subreddit read that is already loaded (a snapshot or a
 * fresh read), sorted ascending, for ranking an account's posts against; removed posts nobody saw
 * are left out, as in the main scores.
 */
export function benchmarkFrom(data, now = data.snapshot?.fetchedAt ?? Date.now()) {
  const settled = now - REDDIT_SETTLED_HOURS * 3600_000;
  return data.posts.filter((p) => !p.excludeFromPerformance && p.createdAt <= settled).map((p) => p.metrics.upvotes).sort((a, b) => a - b);
}

/**
 * Upvote scores of a subreddit's settled posts, sorted, to rank an account's posts against: the
 * daily snapshot or this browser's saved read when there is one, otherwise two pages (200 posts) from
 * before the last two days. Removed posts nobody saw are left out, as in the main scores. Returns
 * null when the archive has nothing for it.
 */
export async function subredditBenchmark(name, { signal } = {}) {
  const cached = await SOURCES.reddit.cached(name, { signal });
  if (cached?.posts?.length >= 50) return benchmarkFrom(cached);
  const settled = Date.now() - REDDIT_SETTLED_HOURS * 3600_000;
  const scores = [];
  let before = Math.floor(settled / 1000);
  for (let page = 0; page < 2; page++) {
    const body = await getJSON(`${ARCTIC}/posts/search?${new URLSearchParams({ subreddit: name, limit: '100', sort: 'desc', before: String(before), fields: 'created_utc,score,author' })}`, { signal });
    const rows = (body.data || []).filter((r) => r.author !== 'AutoModerator');
    scores.push(...rows.map((r) => Math.max(0, r.score || 0)));
    if ((body.data || []).length < 100) break;
    before = body.data[body.data.length - 1].created_utc;
  }
  return scores.length >= 20 ? scores.sort((a, b) => a - b) : null;
}

async function readSubreddit(name, { signal, onProgress }) {
  const end = Date.now();
  const metaBody = await getJSON(`${ARCTIC}/subreddits/search?${new URLSearchParams({ subreddit: name, fields: 'display_name,subscribers,public_description,created_utc' })}`, { signal });
  const meta = (metaBody.data || []).find((d) => d.display_name.toLowerCase() === name.toLowerCase());
  if (!meta) throw new SourceError(`The archive has no subreddit called r/${name}. Check the spelling.`);

  const sub = meta.display_name;
  const postParams = { subreddit: sub, limit: '100', fields: 'id,created_utc,title,url,link_flair_text,author,over_18,score,num_comments' };
  const commentParams = { subreddit: sub, limit: 'auto', fields: 'created_utc' };
  // Many short comment lanes spread the reads over the whole window, so every weekday and hour
  // gets sampled several times instead of a few long stretches.
  const postLanes = 4, postPagesPerLane = 5, commentLanes = 12, commentPagesPerLane = 4, samples = 84;
  // Busy subreddits publish more posts than we can afford to read over four weeks, so they
  // get a spread-out sample instead: one page every two hours, rotated across the weeks.
  const probe = await postPageSpan(postParams, signal);
  // Quieter subreddits are read further back, up to 90 days, so each hour of the week has
  // enough posts to compare; busy ones stay at 28 days to keep the results recent.
  const perDay = probe.count >= 100 ? (probe.count / Math.max(probe.span, 3600_000)) * DAY : 0;
  const days = perDay ? Math.min(90, Math.max(28, Math.round(REDDIT_TARGET_POSTS / perDay))) : 90;
  const start = end - days * DAY;
  const sampled = probe.count >= 50 && probe.span * postLanes * postPagesPerLane < (end - start) * 0.6;

  let pages = 0;
  const totalPages = sampled ? samples : postLanes * postPagesPerLane + commentLanes * commentPagesPerLane;
  const tick = (n = 1) => onProgress?.(Math.min(1, (pages += n) / totalPages), `Reading r/${sub} from the archive`);
  // One endpoint at a time keeps us to three requests in flight, which the archive tolerates.
  const postsRes = sampled
    ? await samplePages({ path: '/posts/search', params: postParams, end: end - REDDIT_SETTLED_HOURS * 3600_000, samples, signal, onPage: tick })
    : await fetchLanes({ path: '/posts/search', params: postParams, start, end, lanes: postLanes, pagesPerLane: postPagesPerLane, signal, onPage: tick });
  // For subreddits small enough to read in full, comments show when people are around.
  const commentsRes = sampled ? null
    : await fetchLanes({ path: '/comments/search', params: commentParams, start, end, lanes: commentLanes, pagesPerLane: commentPagesPerLane, signal, onPage: tick });

  const seen = new Set();
  const posts = [];
  for (const p of postsRes.items) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    const isSelf = !p.url || /reddit\.com\/r\/[^/]+\/comments\//.test(p.url);
    const host = isSelf ? 'Text post' : hostOf(p.url);
    posts.push({
      id: p.id,
      createdAt: p.created_utc * 1000,
      metrics: { upvotes: Math.max(0, p.score || 0), comments: p.num_comments || 0 },
      title: p.title,
      url: `https://www.reddit.com/r/${sub}/comments/${p.id}/`,
      domain: host === 'i.redd.it' || host === 'v.redd.it' || host === 'reddit.com' ? (host === 'v.redd.it' ? 'Reddit video' : host === 'i.redd.it' ? 'Reddit image' : 'Reddit gallery') : host,
      tags: p.link_flair_text ? [p.link_flair_text] : [],
      author: p.author,
      // Scheduled AutoModerator threads would teach us when the mods post, not when people engage.
      excludeFromPerformance: p.author === 'AutoModerator',
    });
  }
  const removalInfo = await markRemovals(posts, { signal, onPage: tick });
  const notes = [];
  if (postsRes.failedPages) notes.push(`The archive was too busy to answer ${postsRes.failedPages} request${postsRes.failedPages === 1 ? '' : 's'} for posts, so some stretches of time are missing. Reading it again later may fill them in.`);
  const covered = (list) => list.reduce((s, [a, b]) => s + (b - a), 0);
  let activity;
  if (sampled) {
    notes.push(`r/${sub} gets too many posts to read four weeks in full, so these results come from ${postsRes.intervals.length} short samples taken every two hours across four weeks (${posts.length.toLocaleString()} posts).`);
    activity = { timestamps: posts.map((p) => p.createdAt), intervals: postsRes.intervals, label: 'posts per hour' };
  } else {
    const commentDays = covered(commentsRes.intervals) / DAY;
    const why = commentsRes.failedPages ? 'because the archive was too busy to answer every request' : `because r/${sub} gets more comments than can be read in one go`;
    if (commentDays < days * 0.9) notes.push(`The comment activity view covers ${commentDays < 1 ? `${Math.round(commentDays * 24)} hours` : `${commentDays.toFixed(1)} days`} of the last ${days}, ${why}. Hours outside it are left blank there.`);
    activity = { timestamps: commentsRes.items.map((c) => c.created_utc * 1000), intervals: commentsRes.intervals, label: 'comments per hour' };
  }
  return skipArchiveGap({
    profile: {
      name: `r/${sub}`,
      url: `https://www.reddit.com/r/${sub}/`,
      description: meta.public_description,
      stats: [
        { label: 'Members', value: formatCount(meta.subscribers) },
        { label: 'Created', value: new Date(meta.created_utc * 1000).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) },
      ],
    },
    posts,
    removalInfo, // posts carry `removed` (false when the lookup failed, and in older copies)
    minAgeHours: REDDIT_SETTLED_HOURS,
    activity,
    audience: true,
    notes,
    method: 'Each post is scored by its upvotes and comments as the archive recorded them on its second visit, about 36 hours after posting. Posts younger than two days are left out because they haven’t been re-read yet.',
    sourceCredit: { label: 'Arctic Shift archive', url: 'https://github.com/ArthurHeitmann/arctic_shift' },
  });
}

/* ----------------------------------------------------------------- Bluesky */
const BSKY = 'https://public.api.bsky.app/xrpc';

const bluesky = {
  id: 'bluesky',
  label: 'Bluesky',
  noun: 'account',
  prefix: '@',
  placeholder: 'bsky.app',
  examples: ['bsky.app', 'atproto.com', 'pfrazee.com', 'nytimes.com', 'theonion.com', 'npr.org'],
  metrics: [
    { id: 'engagement', label: 'All interactions' },
    { id: 'likes', label: 'Likes' },
    { id: 'reposts', label: 'Reposts' },
    { id: 'replies', label: 'Replies' },
    { id: 'quotes', label: 'Quotes' },
  ],
  defaultMetric: 'engagement',
  normalize: (q) => {
    let s = q.trim().replace(/^@/, '');
    const m = s.match(/bsky\.app\/profile\/([^/?#]+)/i);
    if (m) s = decodeURIComponent(m[1]);
    if (!s.includes('.') && !s.startsWith('did:')) s += '.bsky.social';
    return s.toLowerCase();
  },
  validate: (q) => /^(did:[a-z]+:[A-Za-z0-9._:%-]+|[a-z0-9.-]+\.[a-z]{2,})$/i.test(q) || 'Enter a Bluesky handle like name.bsky.social, or a profile link.',
  title: (q) => `@${q}`,
  async fetch(actor, { signal, onProgress, maxPages = 10, days = 365 }) {
    const profile = await getJSON(`${BSKY}/app.bsky.actor.getProfile?actor=${encodeURIComponent(actor)}`, { signal }).catch((e) => {
      throw new SourceError(e.status === 400 ? `No Bluesky account @${actor}. Check the handle.` : e.message);
    });
    const posts = [];
    const stopAt = Date.now() - days * DAY;
    let cursor;
    for (let page = 0; page < maxPages; page++) {
      const q = new URLSearchParams({ actor: profile.did, limit: '100', filter: 'posts_no_replies' });
      if (cursor) q.set('cursor', cursor);
      const body = await getJSON(`${BSKY}/app.bsky.feed.getAuthorFeed?${q}`, { signal });
      onProgress?.((page + 1) / maxPages, `Reading posts by @${profile.handle}`);
      let oldest = Infinity;
      for (const item of body.feed || []) {
        if (item.reason) continue; // reposts of other people's posts
        const p = item.post;
        if (p.author.did !== profile.did) continue;
        const rec = p.record || {};
        const createdAt = Date.parse(rec.createdAt || p.indexedAt);
        oldest = Math.min(oldest, createdAt);
        const link = rec.embed?.external?.uri || p.embed?.external?.uri || rec.facets?.flatMap((f) => f.features || []).find((f) => f.uri)?.uri;
        const tags = [
          ...(rec.facets || []).flatMap((f) => f.features || []).filter((f) => f.tag).map((f) => `#${f.tag}`),
          ...(rec.tags || []).map((t) => `#${t}`),
        ];
        const embedType = (p.embed?.$type || '').split('.').pop().replace('#view', '');
        posts.push({
          id: p.uri,
          createdAt,
          metrics: { likes: p.likeCount || 0, reposts: p.repostCount || 0, replies: p.replyCount || 0, quotes: p.quoteCount || 0 },
          text: rec.text || '',
          url: `https://bsky.app/profile/${profile.handle}/post/${p.uri.split('/').pop()}`,
          domain: link ? hostOf(link) : { images: 'Image post', video: 'Video post', record: 'Quote post', recordWithMedia: 'Quote post' }[embedType] || 'Text post',
          tags,
        });
      }
      cursor = body.cursor;
      if (!cursor || oldest < stopAt) break;
    }
    return {
      profile: {
        name: profile.displayName || `@${profile.handle}`,
        handle: `@${profile.handle}`,
        url: `https://bsky.app/profile/${profile.handle}`,
        avatar: profile.avatar,
        description: profile.description,
        stats: [
          { label: 'Followers', value: formatCount(profile.followersCount) },
          { label: 'Posts', value: formatCount(profile.postsCount) },
        ],
      },
      posts,
      activity: null,
      notes: [],
      method: 'Each post is scored by its likes, reposts, replies and quotes as Bluesky reports them now. Replies and reposts of other accounts are left out.',
      sourceCredit: { label: 'Bluesky public API', url: 'https://docs.bsky.app/' },
    };
  },
};

/* ---------------------------------------------------------------- Mastodon */
const mastodon = {
  id: 'mastodon',
  label: 'Mastodon',
  noun: 'account or #hashtag',
  prefix: '',
  placeholder: '@Gargron@mastodon.social',
  examples: ['@Gargron@mastodon.social', '@ProPublica@newsie.social', '#photography@mastodon.social', '#gamedev@mastodon.social'],
  metrics: [
    { id: 'engagement', label: 'All interactions' },
    { id: 'favourites', label: 'Favourites' },
    { id: 'boosts', label: 'Boosts' },
    { id: 'replies', label: 'Replies' },
  ],
  defaultMetric: 'engagement',
  normalize: (q) => {
    let s = q.trim();
    const url = s.match(/^https?:\/\/([^/]+)\/@([^/?#]+)/i);
    if (url) s = `@${url[2]}@${url[1]}`;
    const tagUrl = s.match(/^https?:\/\/([^/]+)\/tags\/([^/?#]+)/i);
    if (tagUrl) s = `#${tagUrl[2]}@${tagUrl[1]}`;
    if (s.startsWith('#') && !s.includes('@')) s += '@mastodon.social';
    if (!s.startsWith('#') && !s.startsWith('@')) s = `@${s}`;
    return s;
  },
  validate: (q) => /^[@#][\p{L}\p{N}_.]+@[a-z0-9.-]+\.[a-z]{2,}$/iu.test(q) || 'Use @user@instance (like @Gargron@mastodon.social) or #tag@instance.',
  title: (q) => q,
  async fetch(query, { signal, onProgress, days = 365 }) {
    const [, kind, name, instance] = query.match(/^([@#])([^@]+)@(.+)$/);
    // Busy hashtags fill 40 posts in minutes, so they get more pages to reach past the first day.
    const maxPages = kind === '#' ? 30 : 20;
    const base = `https://${instance}/api/v1`;
    let profile;
    let path;
    if (kind === '@') {
      const acct = await getJSON(`${base}/accounts/lookup?acct=${encodeURIComponent(name)}`, { signal }).catch((e) => {
        throw new SourceError(e.status === 404 ? `Couldn't find the account ${query}. Use the server the account lives on.` : e.message);
      });
      profile = {
        name: acct.display_name || acct.username,
        handle: `@${acct.username}@${instance}`,
        url: acct.url,
        avatar: acct.avatar_static,
        description: stripHTML(acct.note),
        stats: [
          { label: 'Followers', value: formatCount(acct.followers_count) },
          { label: 'Posts', value: formatCount(acct.statuses_count) },
        ],
      };
      path = `${base}/accounts/${acct.id}/statuses?exclude_reblogs=true&exclude_replies=true&limit=40`;
    } else {
      profile = { name: `#${name}`, handle: `on ${instance}`, url: `https://${instance}/tags/${encodeURIComponent(name)}`, description: `Public posts tagged #${name} as seen from ${instance}.`, stats: [] };
      path = `${base}/timelines/tag/${encodeURIComponent(name)}?limit=40`;
    }
    const posts = [];
    const stopAt = Date.now() - days * DAY;
    let maxId = '';
    for (let page = 0; page < maxPages; page++) {
      const list = await getJSON(path + (maxId ? `&max_id=${maxId}` : ''), { signal });
      onProgress?.((page + 1) / maxPages, `Reading ${query}`);
      if (!list.length) break;
      for (const s of list) {
        posts.push({
          id: s.id,
          createdAt: Date.parse(s.created_at),
          metrics: { favourites: s.favourites_count || 0, boosts: s.reblogs_count || 0, replies: s.replies_count || 0 },
          text: stripHTML(s.content),
          url: s.url || s.uri,
          domain: s.card?.url ? hostOf(s.card.url) : s.media_attachments?.length ? `${s.media_attachments[0].type === 'image' ? 'Image' : 'Media'} post` : 'Text post',
          tags: (s.tags || []).map((t) => `#${t.name.toLowerCase()}`),
          author: s.account?.acct,
        });
      }
      maxId = list[list.length - 1].id;
      if (Date.parse(list[list.length - 1].created_at) < stopAt) break;
    }
    const notes = kind === '#'
      ? [`Counts come from ${instance}. Interactions that happened on other servers may not have reached it, so popular posts can read lower than they are.`]
      : [];
    return {
      // A hashtag's posting times are the crowd's; an account's are only its owner's habits.
      profile, posts, activity: null, audience: kind === '#', notes,
      method: 'Each post is scored by favourites, boosts and replies as its server reports them now. Boosts of other accounts and replies are left out.',
      sourceCredit: { label: `${instance} public API`, url: 'https://docs.joinmastodon.org/api/' },
    };
  },
};

/* ------------------------------------------------------------- Hacker News */
const HN = 'https://hn.algolia.com/api/v1';

const hackernews = {
  id: 'hackernews',
  label: 'Hacker News',
  noun: 'feed or user',
  tagNoun: 'post types',
  prefix: '',
  placeholder: 'show',
  examples: ['stories', 'show', 'ask', 'pg', 'dang'],
  metrics: [
    { id: 'engagement', label: 'Points + comments' },
    { id: 'points', label: 'Points' },
    { id: 'comments', label: 'Comments' },
  ],
  defaultMetric: 'points',
  normalize: (q) => q.trim().replace(/^https?:\/\/news\.ycombinator\.com\/user\?id=/i, '').toLowerCase(),
  validate: (q) => /^[a-z0-9_-]{2,20}$/i.test(q) || 'Enter stories, show, ask, or a Hacker News username.',
  title: (q) => ({ stories: 'Hacker News stories', show: 'Show HN', ask: 'Ask HN' }[q] || `HN user ${q}`),
  async fetch(query, { signal, onProgress, days = 30 }) {
    const feeds = { stories: 'story', show: 'show_hn', ask: 'ask_hn' };
    const end = Math.floor(Date.now() / 1000);
    const hits = [];
    if (feeds[query]) {
      // Algolia returns at most 1000 hits per query, so walk the window in slices.
      const slice = query === 'stories' ? 86400 : 7 * 86400;
      const jobs = [];
      let done = 0;
      for (let t = end - days * 86400; t < end; t += slice) {
        const a = t, b = Math.min(end, t + slice);
        jobs.push(async () => {
          const q = new URLSearchParams({ tags: feeds[query], numericFilters: `created_at_i>=${a},created_at_i<${b}`, hitsPerPage: '1000' });
          const body = await getJSON(`${HN}/search_by_date?${q}`, { signal });
          onProgress?.(++done / jobs.length, `Reading ${this.title(query)}`);
          return body.hits || [];
        });
      }
      for (const list of await pool(jobs, 4)) hits.push(...list);
    } else {
      const user = await getJSON(`${HN}/users/${encodeURIComponent(query)}`, { signal }).catch(() => null);
      if (!user) throw new SourceError(`No Hacker News user called ${query}.`);
      for (let page = 0; page < 5; page++) {
        const q = new URLSearchParams({ tags: `story,author_${query}`, hitsPerPage: '1000', page: String(page) });
        const body = await getJSON(`${HN}/search_by_date?${q}`, { signal });
        onProgress?.((page + 1) / 5, `Reading stories by ${query}`);
        hits.push(...(body.hits || []));
        if (page + 1 >= body.nbPages) break;
      }
    }
    const posts = hits.map((h) => ({
      id: h.objectID,
      createdAt: h.created_at_i * 1000,
      metrics: { points: h.points || 0, comments: h.num_comments || 0 },
      title: h.title || h.story_title || '',
      url: `https://news.ycombinator.com/item?id=${h.objectID}`,
      domain: h.url ? hostOf(h.url) : 'Text post',
      tags: (h._tags || []).filter((t) => t === 'show_hn' || t === 'ask_hn').map((t) => (t === 'show_hn' ? 'Show HN' : 'Ask HN')),
      author: h.author,
    }));
    return {
      profile: {
        name: this.title(query),
        url: feeds[query] ? `https://news.ycombinator.com/${query === 'stories' ? 'newest' : query}` : `https://news.ycombinator.com/user?id=${query}`,
        description: feeds[query] ? `Every ${feeds[query] === 'story' ? 'story' : this.title(query) + ' post'} submitted in the last ${days} days.` : '',
        stats: [{ label: 'Stories', value: formatCount(posts.length) }],
      },
      posts, activity: null, audience: Boolean(feeds[query]), notes: [],
      method: 'Each story is scored by its points (or comments) as Hacker News reports them now.',
      sourceCredit: { label: 'HN Search by Algolia', url: 'https://hn.algolia.com/api' },
    };
  },
};

/* ------------------------------------------------------------------- Lemmy */
const lemmy = {
  id: 'lemmy',
  label: 'Lemmy',
  noun: 'community',
  prefix: '!',
  placeholder: 'technology@lemmy.world',
  examples: ['technology@lemmy.world', 'worldnews@lemmy.world', 'linux@lemmy.ml', 'photography@lemmy.world'],
  metrics: [
    { id: 'engagement', label: 'Score + comments' },
    { id: 'score', label: 'Score' },
    { id: 'comments', label: 'Comments' },
  ],
  defaultMetric: 'engagement',
  normalize: (q) => {
    let s = q.trim().replace(/^!/, '');
    const url = s.match(/^https?:\/\/([^/]+)\/c\/([^/?#@]+)(?:@([^/?#]+))?/i);
    if (url) s = `${url[2]}@${url[3] || url[1]}`;
    return s.toLowerCase();
  },
  validate: (q) => /^[a-z0-9_]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(q) || 'Use community@instance, like technology@lemmy.world.',
  title: (q) => `!${q}`,
  async fetch(query, { signal, onProgress, maxPages = 20, days = 90 }) {
    const [name, instance] = query.split('@');
    const base = `https://${instance}/api/v3`;
    const info = await getJSON(`${base}/community?name=${encodeURIComponent(query)}`, { signal }).catch((e) => {
      throw new SourceError(e.status === 404 || e.status === 400 ? `Couldn't find the community !${query}.` : e.message);
    });
    const c = info.community_view;
    const posts = [];
    const stopAt = Date.now() - days * DAY;
    for (let page = 1; page <= maxPages; page++) {
      const q = new URLSearchParams({ community_name: query, sort: 'New', limit: '50', page: String(page) });
      const body = await getJSON(`${base}/post/list?${q}`, { signal });
      onProgress?.(page / maxPages, `Reading !${query}`);
      const list = body.posts || [];
      if (!list.length) break;
      for (const v of list) {
        posts.push({
          id: String(v.post.id),
          createdAt: Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(v.post.published) ? v.post.published : `${v.post.published}Z`),
          metrics: { score: v.counts.score || 0, comments: v.counts.comments || 0 },
          title: v.post.name,
          url: v.post.ap_id || `https://${instance}/post/${v.post.id}`,
          domain: v.post.url ? hostOf(v.post.url) : 'Text post',
          tags: [],
          author: v.creator?.name,
        });
      }
      if (posts[posts.length - 1].createdAt < stopAt) break;
    }
    return {
      profile: {
        name: c.community.title || `!${name}`,
        handle: `!${query}`,
        url: c.community.actor_id,
        avatar: c.community.icon,
        description: (c.community.description || '').split('\n')[0].slice(0, 280),
        stats: [
          { label: 'Subscribers', value: formatCount(c.counts.subscribers) },
          { label: 'Posts', value: formatCount(c.counts.posts) },
        ],
      },
      posts, activity: null, audience: true,
      notes: [`Counts come from ${instance}; votes cast on other servers may arrive late or not at all.`],
      method: 'Each post is scored by its score and comment count as reported by the community’s server.',
      sourceCredit: { label: `${instance} Lemmy API`, url: 'https://join-lemmy.org/docs/' },
    };
  },
};

/* ------------------------------------------------------ Platform-wide benchmarks */
// Built by the data pipeline (scripts/bluesky-benchmark.mjs): a random sample of every new
// top-level Bluesky post, re-read two days later for its settled counts. Rows are
// [timestampMs, likes, reposts, replies, quotes, languageIndex]; activity rows are
// [timestampMs, totalPosts, ...postsPerLanguage] counted over the sampled minutes.
const LANGUAGE_NAMES = { en: 'English', ja: 'Japanese', pt: 'Portuguese', es: 'Spanish', de: 'German', ko: 'Korean', fr: 'French' };

const benchmark = {
  id: 'benchmark',
  label: 'All of Bluesky',
  noun: 'language',
  prefix: '',
  placeholder: 'all, or a language code like en',
  examples: ['all', 'en', 'ja', 'pt', 'es', 'de'],
  metrics: bluesky.metrics,
  defaultMetric: 'likes',
  normalize: (q) => q.trim().toLowerCase().replace(/^bluesky:?/, '') || 'all',
  validate: (q) => q === 'all' || q in LANGUAGE_NAMES || `Pick all, or one of: ${Object.keys(LANGUAGE_NAMES).join(', ')}.`,
  title: (q) => (q === 'all' ? 'all of Bluesky' : `${LANGUAGE_NAMES[q]} posts on Bluesky`),
  async fetch(lang, { signal, onProgress }) {
    onProgress?.(0.3, 'Loading the Bluesky benchmark');
    let res;
    try {
      res = await fetch('data/bluesky.json', { signal });
    } catch (e) {
      if (e.name === 'AbortError') throw e;
      res = null;
    }
    if (!res || !res.ok) throw new SourceError('The Bluesky benchmark isn’t available yet. The data pipeline rebuilds it a few times a day, so try again later.');
    const bench = await res.json();
    const li = lang === 'all' ? -1 : bench.langs.indexOf(lang);
    const rows = bench.posts.filter((r) => li === -1 || r[5] === li);
    if (!rows.length) {
      const first = bench.intervals[0]?.[0];
      const ready = first ? ` First results are due around ${new Date(first + bench.settleHours * 3600_000 + 3600_000).toLocaleString(undefined, { weekday: 'long', hour: 'numeric', minute: '2-digit' })}.` : '';
      throw new SourceError(`The Bluesky benchmark is still collecting posts. Each sampled post is re-read ${bench.settleHours / 24} days after it goes up.${ready}`);
    }
    const act = bench.activity.filter((r) => (li === -1 ? r[1] : r[2 + li]) > 0);
    const days = bench.intervals.length ? (Date.now() - bench.intervals[0][0]) / DAY : 0;
    const sampledHours = bench.intervals.reduce((s, [a, b]) => s + (b - a), 0) / 3600_000;
    const name = lang === 'all' ? 'Bluesky' : `Bluesky (${LANGUAGE_NAMES[lang]})`;
    return {
      profile: {
        name,
        url: 'https://bsky.app/',
        description: `A random sample of new ${lang === 'all' ? '' : `${LANGUAGE_NAMES[lang]} `}top-level posts from across Bluesky, each re-read two days after it went up. Updated every hour.`,
        stats: [{ label: 'Hours sampled', value: sampledHours.toFixed(1) }],
      },
      posts: rows.map(([t, likes, reposts, replies, quotes], i) => ({ id: String(i), createdAt: t, metrics: { likes, reposts, replies, quotes } })),
      activity: {
        timestamps: act.map((r) => r[0]),
        weights: act.map((r) => (li === -1 ? r[1] : r[2 + li])),
        intervals: bench.intervals,
        label: 'new posts per hour',
      },
      minAgeHours: bench.settleHours,
      audience: true,
      notes: [
        `Built from ${sampledHours.toFixed(1)} hours of samples over the last ${Math.round(Math.min(days, bench.windowDays))} days, last updated ${new Date(bench.generatedAt).toLocaleString()}.${days < 14 ? ' The benchmark is still filling in, so hours of the week that haven’t been sampled yet are blank.' : ''}`,
        'This compares posts from everyone, so it mostly shows when engaged audiences are online, not what would work for one account. To see that, analyze your own account.',
      ],
      method: 'Every hour, Tidewatch listens to the Bluesky firehose (Jetstream) for five minutes, counts every new top-level post for the activity view, and keeps a random sample of 100. Two days later it re-reads those posts through the public Bluesky API to get their settled likes, reposts, replies and quotes. Posts deleted in the meantime drop out.',
      sourceCredit: { label: 'Bluesky Jetstream and AppView', url: 'https://github.com/bluesky-social/jetstream' },
    };
  },
};

export const SOURCES = { reddit, bluesky, mastodon, hackernews, lemmy, benchmark };
export { SourceError };
