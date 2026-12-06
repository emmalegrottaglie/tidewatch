import { test } from 'node:test';
import assert from 'node:assert/strict';
import { percentileIn, summarizeAccount, MIN_POSTS } from '../site/js/account-core.js';
import { postKind } from '../site/js/sources.js';

const NOW = Date.UTC(2026, 11, 6, 12);
const DAY = 86_400_000;
const post = (subreddit, upvotes, daysAgo, extra = {}) => ({
  id: `${subreddit}${upvotes}${daysAgo}`, subreddit, upvotes, comments: 0, removed: null, kind: 'Gallery',
  title: 'a title of medium length for testing it', profile: false, crosspost: false,
  createdAt: NOW - daysAgo * DAY, ...extra,
});

test('percentileIn counts ties as half', () => {
  assert.equal(percentileIn([1, 2, 3, 4], 3), 0.625);
  assert.equal(percentileIn([5, 5], 5), 0.5);
  assert.equal(percentileIn([], 3), null);
});

test('each post is ranked against its own subreddit, and suggestions name strong and weak ones', () => {
  const bench = new Map([['big', Array.from({ length: 100 }, (_, i) => i * 10)], ['small', Array.from({ length: 100 }, (_, i) => i)]]);
  const posts = [
    post('big', 900, 3), post('big', 950, 4), post('big', 800, 5),   // top of a busy subreddit
    post('small', 5, 3), post('small', 10, 4), post('small', 2, 5),  // bottom of a quiet one
    post('u_me', 50, 3, { profile: true }),
    post('small', 99, 0.5),                                           // too young to compare
  ];
  const s = summarizeAccount(posts, bench, { now: NOW, timeZone: 'UTC' });
  assert.equal(s.overview.posts, 8);
  assert.equal(s.overview.young, 1);
  assert.equal(s.overview.profilePosts, 1);
  assert.deepEqual(s.subreddits.map((x) => x.name), ['big', 'small']);
  assert.ok(s.subreddits[0].beat > 0.8 && s.subreddits[1].beat < 0.1);
  assert.match(s.suggestions.find((x) => x.tone === 'good').text, /r\/big/);
  assert.match(s.suggestions.find((x) => x.tone === 'warn').text, /r\/small/);
});

test('removed posts nobody saw are counted as removals, not ranked, and repeated removals are flagged', () => {
  const bench = new Map([['strict', Array.from({ length: 50 }, (_, i) => i)]]);
  const posts = [post('strict', 1, 3, { removed: 'reddit' }), post('strict', 1, 4, { removed: 'reddit' }), post('strict', 30, 5)];
  const s = summarizeAccount(posts, bench, { now: NOW });
  assert.equal(s.subreddits[0].removedByReddit, 2);
  assert.equal(s.subreddits[0].ranked, 1);
  assert.match(s.suggestions.map((x) => x.text).join(' '), /removed 2 of your 3 posts/);
  assert.ok(MIN_POSTS >= 3);
});

test('postKind tells galleries, videos, images and text apart', () => {
  assert.equal(postKind({ is_gallery: true, domain: 'reddit.com' }), 'Gallery');
  assert.equal(postKind({ domain: 'redgifs.com', post_hint: 'rich:video' }), 'Video or GIF');
  assert.equal(postKind({ domain: 'i.redd.it', post_hint: 'image' }), 'Image');
  assert.equal(postKind({ is_self: true }), 'Text');
  assert.equal(postKind({ domain: 'reddit.com' }), 'Other');
});
