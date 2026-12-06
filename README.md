# Tidewatch

Find the best time to post in any community or on any account. Tidewatch reads recent posts from a
subreddit, a Bluesky or Mastodon account, a Mastodon hashtag, a Lemmy community or Hacker News, works
out which hours of the week those posts did best, and shows it as a heatmap, hourly and daily
charts, ranked recommendations, top sites, flair or hashtags, common phrases and top posts. The
[Planner](#posting-planner) does the same for a whole list of subreddits and lays out a week of posts.

It is a free, open-source alternative to hosted "best time to post" tools. There is no server: the
site is static HTML, CSS and JavaScript, requests go from your browser straight to the platform's
public API, and nothing is stored or tracked. A scheduled GitHub Actions job adds what a browser
can't do on its own: a platform-wide Bluesky benchmark and daily snapshots of popular subreddits
(see [Data pipeline](#data-pipeline)).

**Live site:** https://emmalegrottaglie.github.io/tidewatch/

## What it can analyze

| Platform | Input | Data source | Score |
| --- | --- | --- | --- |
| Reddit | `photography` | [Arctic Shift](https://github.com/ArthurHeitmann/arctic_shift) archive, last 28 days (up to 90 for quieter subreddits) | Upvotes and comments |
| Bluesky | `name.bsky.social` or a profile link | `public.api.bsky.app` | Likes, reposts, replies, quotes |
| Mastodon | `@user@server` or `#tag@server` | The account's own server | Favourites, boosts, replies |
| Lemmy | `community@server` | The community's server | Score and comments |
| Hacker News | `stories`, `show`, `ask` or a username | HN Search by Algolia | Points and comments |
| All of Bluesky | `all` or a language code (`en`, `ja`, `pt`, `es`, `de`, `ko`, `fr`) | The data pipeline's Bluesky benchmark | Likes, reposts, replies, quotes |
| Anything else | CSV or JSON export | Your file, read locally | Any number columns in it |

The importer recognizes an X/Twitter archive (`data/tweets.js`), a Reddit listing saved from a
signed-in browser (`top.json`), and analytics CSVs from Meta Business Suite, TikTok Studio,
LinkedIn, YouTube Studio and similar tools. Columns are detected automatically and can be changed
before analyzing.

### Why Reddit goes through an archive

reddit.com refuses requests from signed-out browsers (HTTP 403, no CORS headers), so a static site
can't read it directly. Arctic Shift captures each post seconds after it appears and fetches it again
about 36 hours later, updating its score and comment count. Tidewatch only scores posts older than 48
hours, so the numbers come from that second fetch. For very busy subreddits it reads one page of posts
every two hours across four weeks instead of everything, and the results page says so.

## How it differs from other best-time tools

Several Reddit best-time tools count the hours a subreddit's top posts went up (Reddit Timer
describes doing this with the top 500; Postpone doesn't publish its method). In creator subreddits a
few regulars make much of the posting, often at fixed hours, so that count mostly shows when they
post, and their results don't carry over to anyone else. On 13 trans creator subreddits the
top-posts approach did no better for a poster than random hours. Tidewatch instead compares each
post with its own poster's usual result, keeps an hour pattern only when it beats a permutation
test, and falls back to the hours with the most people online. The same text, written for visitors,
is on the analyzer's front page and at the top of the How it works page.

## How the scoring works

The main heatmap is a **best-time score** (0-100, 100 = best hour of the week) that blends when
the audience is active with how well posts published at each hour did.

1. Posts younger than 24 hours (48 on Reddit) are excluded; they are still collecting interactions.
   So are Reddit posts that Reddit's filters or the moderators removed and that never got past 1
   point, since nobody saw them. The share of posts Reddit's filters removed before anyone saw
   them is shown in the analysis notes and in the planner's best-times table (`removalStats`).
   Removal status (`removed_by_category`) only comes with the archive's full post records, which
   are about 19 times larger than trimmed ones, so only posts still at 1 point or less are looked
   up in full, 250 per request (`markRemovals`). When the archive's rate limit refuses a request
   (in a browser this shows up as a failed request), reads wait 3, 8 and then 20 seconds before
   giving up.
2. Each post gets its percentile rank among all posts read (the share of posts it beat, ties split),
   which is graded but bounded and indifferent to how skewed the platform's numbers are. In a
   community the rank is then measured against its author's usual rank on their other posts
   (`withinAuthor`), so an
   hour isn't credited because a popular regular habitually posts then. In many creator
   subreddits ten regulars make 40-66% of the posts, and without this step their habits looked
   like strong, consistent hour effects. A single account's posts all share one author, so this
   step is skipped there.
3. Ranks and counts are summed for each of the 168 hours of the week, in the chosen time zone,
   smoothed with neighbouring hours, and pooled toward the same hour on the other days (eight
   imaginary posts at the hour-of-day average, which is itself shrunk toward 50%).
4. A consistency check splits the posts into two halves by day (three different splits; each day
   starts at the hour, in UTC, when the community posts least, so the check doesn't depend on the
   viewer's time zone), scores each half and correlates them. The same check is run 99 times with
   each poster's results shuffled among that poster's own posts, so who posts when stays fixed and
   only "did the hour help the same person" is removed. The 95th percentile of those runs is the
   noise bar for this sample (never below 0.25), a one-sided 5% permutation test.
5. The best-time score mixes rescaled audience activity (comments or posts per hour, only where it
   describes the community rather than one account's posting habit) with rescaled performance.
   Performance gets up to 60% of the weight, in proportion to how far the consistency check is
   above the noise bar; otherwise the score follows the audience.

"How posts did" (50% = as usual; in a community, relative to each poster's usual) and the raw activity view remain available as
toggles. Today and the current hour, in the chosen time zone, are marked on the charts.

### How well it works

[`scripts/backtest-best-times.mjs`](scripts/backtest-best-times.mjs) checks the best hours against
posts the method hasn't seen: each saved subreddit is split by time (the oldest 60%, 70% and 80% of
posts train the method, the newest posts test it). Test posts published in each method's 18 best
hours of the week are scored against their own author's average over the test period: does the
same person do better in those hours than in their other hours? Random hours give the noise level.

On 13 trans creator subreddits (November 2026 snapshots, upvotes), posts in the best-time score's
top hours beat their poster's usual result 52.8% of the time, against 49.2% for random hours
(t = 2.4 across subreddits). Audience activity alone does as well, because in most of these
subreddits no hour does reliably better for the same poster and the score follows the audience.
Counting where the top 10% of posts were created (the method tools like Reddit Timer describe)
does slightly worse than random for the same poster: it points at the hours popular regulars post
in. The same comparison on plain ranks, which habitual posters inflate, is also printed. Across all
43 subreddits, including general ones, the same-poster edge is smaller and within noise. An
earlier version of this section reported that posts in the best hours beat 54% of other posts; that
measure counted regulars' habits as hour effects, and section 9 of the
[methodology paper](docs/methodology.md) records how the method and the figure were revised. The
takeaway for users: posting when the most people are online gives a modest but real edge, the
hour matters far more than the day, and what is posted matters more than when.

```sh
node scripts/backtest-best-times.mjs site/data/reddit --metric upvotes --top 18
node scripts/backtest-best-times.mjs site/data/reddit --subs dickgirls,gonewildtrans,smalldickgirls,sounding,tgooner,thicctranswomen,traaansbiansafterdark,transandchubby,transangel,transbbws,transgoonergirls,tspee,venustrans
```

`site/data/reddit` holds local copies of the published snapshots (`data/reddit/*.json` on the site).

The full explanation is on the site's [How it works](site/method.html) page, and the code is in
[`site/js/analysis.js`](site/js/analysis.js). The methodology paper,
[`docs/methodology.md`](docs/methodology.md), sets out each step with the research and standard
statistical methods behind it, the evaluation, and the limitations; the source review it draws on is
[`docs/research/posting-time-sources.md`](docs/research/posting-time-sources.md).

## Account check

[`site/account.html`](site/account.html) takes a Reddit username, reads that account's posts from
the last 90 days (up to 500, as full archive records so each post's kind and removal status are
known) and ranks every post against its own subreddit: its percentile among the subreddit's settled
posts, from the daily snapshot or browser copy when there is one, otherwise 200 posts read from the
archive. From that it shows where the account does better or worse than most, how many of its posts
were removed and by whom, how kinds of posts, times of day and title lengths compare, its standout
posts, and plain suggestions that each rest on at least three posts
([`site/js/account-core.js`](site/js/account-core.js), tested). It links to the planner with the
account's stronger subreddits filled in. Reddit's Contributor Quality Score can't be read from
outside Reddit, so the page explains the levels and links to r/WhatIsMyCQS. Any public username can
be checked; the page stores nothing and keeps the username in the URL's #hash, which browsers don't
send to the site.

## Feedback

[`site/feedback.html`](site/feedback.html) collects what the archive can't show: whether the
suggested times worked for someone (better, about the same or worse than usual), subreddit rules that
change when to post, and subreddits to add to the daily list. Only the fields a person fills in are
sent; nothing about the subreddits they looked up. GitHub Pages can't receive form posts, so answers
go to a form service: set `FEEDBACK_ENDPOINT` in
[`site/js/feedback-config.js`](site/js/feedback-config.js) to a Formspree form URL (or any service
that accepts a JSON POST). Until it is set, the page says feedback isn't open yet and nothing links to
it; once set, a "Send feedback" link appears in the analyzer and planner footers, under the planner's
best-times table, and in a Reddit analysis's notes with the subreddit filled in.

## Data pipeline

`.github/workflows/pipeline.yml` is scheduled every hour, but GitHub delays busy hourly schedules and
in practice it runs about once a day. Snapshots refresh once they are 20 hours old, and each run has
up to 140 minutes for Reddit (about a minute per subreddit), so every listed subreddit is refreshed
in one run:

1. **Bluesky benchmark** ([`scripts/bluesky-benchmark.mjs`](scripts/bluesky-benchmark.mjs)). Listens to
   [Jetstream](https://github.com/bluesky-social/jetstream) for five minutes, counts every new
   top-level post per minute and language, and keeps a uniform random sample of 100. Two days later
   it re-reads the sampled posts with `app.bsky.feed.getPosts` (25 per request) to get their settled
   counts. Because the job runs hourly, every hour of the week gets sampled on several days. The
   last 28 days are published as `data/bluesky.json` and shown under **All of Bluesky** on the
   analyzer, using the same scoring as everything else.
2. **Reddit snapshots** ([`scripts/reddit-snapshots.mjs`](scripts/reddit-snapshots.mjs)). Refreshes
   any subreddit in [`scripts/reddit-subreddits.txt`](scripts/reddit-subreddits.txt) whose snapshot is
   older than 20 hours, using the same code the browser runs. The list leads with trans creator
   subreddits (25 added in December 2026: NSFW trans subreddits with at least 25,000 members,
   several posts a day from many different posters, and rules that welcome creators' own posts;
   repost and aggregator subreddits were left out), followed by general ones. The analyzer and the
   planner load a snapshot when one exists and is under three days old, and offer to read the
   subreddit live instead. Subreddits without a snapshot are read live once and kept in the
   browser (IndexedDB): copies under 12 hours old open instantly, and copies up to 7 days old are
   re-read in the background, one at a time, about 15 seconds after the analyzer or planner opens
   (`refreshStaleReads` in [`site/js/sources.js`](site/js/sources.js)). It waits while the page
   runs its own read, stops when the tab is hidden, offline or on a data saver, and refreshes at
   most five per visit. Nothing about which subreddits a visitor uses leaves their browser except
   the archive requests themselves, the same ones a manual read makes. Copies older than 7 days are
   deleted, and the footer's "Forget the subreddits saved in this browser" button (shown only when
   something is saved) deletes them all at once (`forgetSavedReads`).

Results are force-pushed to the `data` branch as a single commit (so history doesn't grow), and
the Pages workflow copies its `public/` folder into the site as `data/`. The `state/` folder (posts
waiting to be re-read) is only used by the pipeline.

Run the steps locally into any folder:

```sh
node scripts/bluesky-benchmark.mjs ./data --sample-minutes 1
node scripts/reddit-snapshots.mjs ./data --only analog
```

Copy `./data/public` to `site/data` to see the results in a local server.

## Posting planner

The [Planner](site/planner.html) takes up to 25 subreddits, reads each one (snapshots and browser
copies all at once, the archive one subreddit at a time), and lays out a week of posts: each
subreddit gets up to the chosen number of posts a week at its strongest hours, at most one a day,
and no two subreddits share an hour. Every post has a link to Reddit's submit page and the
subreddit's rules. The plan downloads as a spreadsheet (CSV) or as weekly calendar reminders
(`.ics` in the chosen time zone), and the page link rebuilds it. Below the plan, a weekly heatmap
shows each subreddit's best-time score with its top three hours and the planned hours ringed, and
under it a best-times table gives each subreddit's top three hours as numbered chips in the
heatmap's colors, a tag for what the times are based on (a strong or some pattern among the same
posters, or the busiest hours), and its removal rate, tinted at 5% and 20%. On phones the table
becomes one card per subreddit. The scheduling and file formats are in [`site/js/planner-core.js`](site/js/planner-core.js), with tests.

## Other tools

The [Tools](site/tools.html) page has a character counter that checks a post against 13 platform
limits at once (X uses the weighted rules from
[twitter-text v3](https://github.com/twitter/twitter-text/blob/master/config/v3.json); Bluesky counts
graphemes), a UTM link builder and Unicode font styles.

Limits used, checked November 2026: X 280 (weighted), Bluesky 300 graphemes, Threads 500, Mastodon
500 (server default), Reddit title 300, Instagram caption 2,200, TikTok caption 4,000 in the app
(2,200 through the posting API), LinkedIn post 3,000, Facebook 63,206, YouTube title 100 and
description 5,000, Pinterest title 100 and description 800.

## Running it locally

No build step and no dependencies.

```sh
npm start          # serves site/ on http://localhost:8765
npm test           # unit tests (Node 22+ for the pipeline scripts, which use the built-in WebSocket)
npm run test:live  # hits the real APIs once per source
```

Any static file server works; the site must be served over HTTP rather than opened as a file,
because it uses ES modules.

## Deploying

`.github/workflows/pages.yml` runs the tests and publishes `site/` (plus the pipeline's data) to
GitHub Pages on every push to `main` and after every pipeline run. To use it in a fork, set
**Settings → Pages → Source** to **GitHub Actions**, then run **Data pipeline** once from the
Actions tab to create the `data` branch. Scheduled workflows don't run in forks until you enable
them.

## Project layout

```
site/
  index.html, planner.html, account.html, tools.html, method.html, feedback.html
  css/main.css          design tokens, layout, motion
  js/analysis.js        scoring (pure, tested)
  js/sources.js         one adapter per platform
  js/importer.js        CSV/JSON/X archive/Reddit listing import
  js/charts.js          heatmap, hourly area chart, daily bars
  js/app.js             analyzer page
  js/planner.js         planner page
  js/account.js         account check page; account-core.js has its summary logic (pure, tested)
  js/feedback.js        feedback form (checks pure, tested); feedback-config.js holds the endpoint
  js/planner-core.js    planner schedule, spreadsheet and calendar (pure, tested)
  js/ui.js              DOM, time-zone and download helpers shared by the pages
  js/tools.js           counters, UTM builder, font styles
scripts/                data pipeline (Bluesky benchmark, Reddit snapshots) and the backtest
tests/                  node --test suites and a live smoke test
docs/                   methodology paper and the source review behind it
```

## Credits

Data from Arctic Shift, the Bluesky AppView and Jetstream, Mastodon and Lemmy servers, and HN Search
by Algolia.
Fonts: Big Shoulders Display and IBM Plex Sans (SIL Open Font License), served by Google Fonts.

## License

MIT. See [LICENSE](LICENSE).
