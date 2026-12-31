// Precomputes the Reddit fetch for a list of popular subreddits so the analyzer can show them
// instantly instead of making ~70 archive requests from each visitor's browser.
//
//   node scripts/reddit-snapshots.mjs <data-dir> [--max-age-hours 20] [--budget-minutes 45] [--only a,b]
//
// Writes <data-dir>/public/reddit/<name>.json (the same object SOURCES.reddit.fetch returns, plus
// fetchedAt) and <data-dir>/public/reddit/index.json. Subreddits whose snapshot is younger than
// --max-age-hours are skipped, so the job can run several times a day and only refresh what's due.
//
// Usernames are never published: before a snapshot is written, each poster's name is replaced by
// a stand-in that is only meaningful inside that one file (p1, p2, ...), which is all the analysis
// needs to compare a post with the same poster's other posts. Every run also rewrites any older
// snapshot that still holds real names, so none stay on the data branch.

import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { SOURCES } from '../site/js/sources.js';
import { identifyRequests, readJSON, argValue, isMain } from './util.mjs';

export const SUBREDDITS_FILE = new URL('./reddit-subreddits.txt', import.meta.url);

export async function loadSubreddits(file = SUBREDDITS_FILE) {
  const text = await readFile(file, 'utf8');
  return text.split(/\r?\n/).map((l) => l.replace(/#.*/, '').trim()).filter(Boolean);
}

// Names that say nothing about a person, kept as they are: the analysis and removal counts use them.
const KEEP_AUTHORS = new Set(['AutoModerator', '[deleted]']);
const PSEUDONYM = /^p\d+$/;

/**
 * Posts with each poster's username replaced by a stand-in numbered in order of first appearance
 * (p1, p2, ...), the same for all of one poster's posts in this list and unrelated to any other
 * list. AutoModerator and [deleted] are kept; posts with no author keep none.
 */
export function pseudonymizeAuthors(posts) {
  const ids = new Map();
  return posts.map((p) => {
    if (!p.author || KEEP_AUTHORS.has(p.author)) return p;
    if (!ids.has(p.author)) ids.set(p.author, `p${ids.size + 1}`);
    return { ...p, author: ids.get(p.author) };
  });
}

/** True when a snapshot's posts still carry real usernames. */
export const hasRealAuthors = (posts) => posts.some((p) => p.author && !KEEP_AUTHORS.has(p.author) && !PSEUDONYM.test(p.author));

/** Rewrites the snapshots in `dir` that still hold usernames; returns how many it rewrote. */
export async function scrubSnapshots(dir) {
  let n = 0;
  for (const file of await readdir(dir)) {
    if (!file.endsWith('.json') || file === 'index.json') continue;
    const data = await readJSON(join(dir, file), null);
    if (!data?.posts || !hasRealAuthors(data.posts)) continue;
    await writeFile(join(dir, file), JSON.stringify({ ...data, posts: pseudonymizeAuthors(data.posts) }));
    n++;
  }
  return n;
}

/**
 * Whether a new read should replace the saved copy. After an outage the archive can answer again
 * with nothing new, or with only the few days since it resumed, and the read's window (28 to 90
 * days back from now) then holds little or nothing. The saved copy can be the only one left, so it
 * is replaced only by a read with newer posts and at least half as many of them.
 */
export function worthReplacing(saved, read) {
  if (!saved?.posts?.length) return read.posts.length > 0;
  const newest = (posts) => posts.reduce((t, p) => Math.max(t, p.createdAt), 0);
  return newest(read.posts) > newest(saved.posts) && read.posts.length >= saved.posts.length / 2;
}

/** Which subreddits are due, oldest snapshot first so a short budget still rotates through all. */
export function dueSubreddits(subs, index, now, maxAgeMs) {
  return subs
    .map((name) => ({ name, fetchedAt: index.subs?.[name.toLowerCase()]?.fetchedAt ?? 0 }))
    .filter((s) => now - s.fetchedAt >= maxAgeMs)
    .sort((a, b) => a.fetchedAt - b.fetchedAt)
    .map((s) => s.name);
}

export async function updateRedditSnapshots(dataDir, { subs = null, maxAgeHours = 20, budgetMinutes = 45, log = console.log } = {}) {
  const dir = join(dataDir, 'public', 'reddit');
  await mkdir(dir, { recursive: true });
  const indexPath = join(dir, 'index.json');
  const index = await readJSON(indexPath, { subs: {} });
  const scrubbed = await scrubSnapshots(dir);
  if (scrubbed) log(`Reddit: replaced usernames in ${scrubbed} older snapshot(s)`);
  const started = Date.now();
  const due = dueSubreddits(subs || await loadSubreddits(), index, started, maxAgeHours * 3600_000);
  log(`Reddit: ${due.length} subreddit(s) due`);
  let ok = 0, kept = 0, failed = 0;
  for (const name of due) {
    if (Date.now() - started > budgetMinutes * 60_000) { log('Reddit: time budget used, the rest wait for the next run'); break; }
    try {
      const result = await SOURCES.reddit.fetch(name, { live: true });
      const fetchedAt = Date.now();
      const key = result.profile.name.replace(/^r\//, '').toLowerCase();
      if (!worthReplacing(await readJSON(join(dir, `${key}.json`), null), result)) {
        kept++;
        log(`Reddit: ${result.profile.name} read only ${result.posts.length} posts or nothing new, keeping the saved copy`);
        continue;
      }
      await writeFile(join(dir, `${key}.json`), JSON.stringify({ version: 1, fetchedAt, ...result, posts: pseudonymizeAuthors(result.posts) }));
      index.subs[key] = { name: result.profile.name, fetchedAt, posts: result.posts.length };
      ok++;
      log(`Reddit: ${result.profile.name} ${result.posts.length} posts in ${Math.round((fetchedAt - started) / 1000)}s total`);
    } catch (err) {
      // Keep the previous snapshot; the archive has short outages and the next run retries.
      failed++;
      log(`Reddit: r/${name} failed: ${err.message}`);
    }
  }
  index.generatedAt = Date.now();
  await writeFile(indexPath, JSON.stringify(index));
  log(`Reddit: ${ok} updated, ${kept} kept, ${failed} failed`);
  return { ok, kept, failed };
}

if (isMain(import.meta.url)) {
  const dataDir = process.argv[2];
  if (!dataDir) { console.error('usage: node scripts/reddit-snapshots.mjs <data-dir>'); process.exit(2); }
  identifyRequests();
  const { failed, ok, kept } = await updateRedditSnapshots(dataDir, {
    subs: argValue('--only', null)?.split(','),
    maxAgeHours: Number(argValue('--max-age-hours', 20)),
    budgetMinutes: Number(argValue('--budget-minutes', 45)),
  });
  // Fail the step only when nothing worked, so one bad subreddit doesn't block the other data.
  if (failed && !ok && !kept) process.exit(1);
}
