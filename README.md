# Tidewatch

Find the best time to post in any community or on any account. Tidewatch reads recent posts from a
subreddit, a Bluesky or Mastodon account, a Mastodon hashtag, a Lemmy community or Hacker News, works
out which hours of the week those posts did best, and shows it as a heatmap, hourly and daily
charts, ranked recommendations, top sites, flair or hashtags, common phrases and top posts. The
[Planner](#posting-planner) does the same for a whole list of subreddits and lays out a week of posts.

Tidewatch is a free, open-source alternative to hosted "best time to post" tools. There is no
server. The site is static HTML, CSS and JavaScript, your browser sends requests straight to each
platform's public API, and nothing is stored or tracked. A scheduled GitHub Actions job covers what
a browser can't do on its own: a platform-wide Bluesky benchmark and daily snapshots of popular
subreddits (see [Data pipeline](#data-pipeline)).

The live site is at https://emmalegrottaglie.github.io/tidewatch/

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
LinkedIn, YouTube Studio and similar tools. It detects the columns automatically, and you can change
them before analyzing.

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
post, and their results don't carry over to anyone else. On 38 trans creator subreddits (December
2026) the top-posts approach did no better for a poster than random hours. Tidewatch instead compares each
post with its own poster's usual result, keeps an hour pattern only when it beats a permutation
test, and otherwise falls back to the hours with the most people online. A version of this text
written for visitors is on the analyzer's front page and at the top of the How it works page.

## How the scoring works

The main heatmap shows a best-time score from 0 to 100, where 100 is the best hour of the week. It
blends when the audience is active with how well posts published at each hour did.

1. Posts younger than 24 hours (48 on Reddit) are left out because they are still collecting
   interactions. So are Reddit posts that Reddit's filters or the moderators removed and that never
   got past 1 point, since nobody saw them. The analysis notes and the planner's best-times table
   show the share of posts Reddit's filters removed before anyone saw them (`removalStats`).
   Removal status (`removed_by_category`) only comes with the archive's full post records, which
   are about 19 times larger than trimmed ones. So only posts still at 1 point or less are looked
   up in full, 250 per request (`markRemovals`). When the archive's rate limit refuses a request
   (a browser shows this as a failed request), reads wait 3, 8 and then 20 seconds before giving
   up.
2. Each post gets its percentile rank among all posts read: the share of posts it beat, with ties
   split. A rank is graded but bounded, and it is indifferent to how skewed the platform's numbers
   are. In a community, the rank is then measured against its author's usual rank on their other
   posts (`withinAuthor`), so an hour isn't credited because a popular regular habitually posts
   then. In many creator subreddits ten regulars make 40-66% of the posts, and without this step
   their habits looked like strong, consistent hour effects. A single account's posts all share one
   author, so this step is skipped there.
3. Ranks and counts are summed for each of the 168 hours of the week, in the chosen time zone,
   smoothed with neighbouring hours, and pooled toward the same hour on the other days (eight
   imaginary posts at the hour-of-day average, which is itself shrunk toward 50%).
4. A consistency check splits the posts into two halves by day, scores each half and correlates
   them. It uses three different splits. Each day starts at the hour (in UTC) when the community
   posts least, so the check doesn't depend on the viewer's time zone. The same check is run 99
   times with each poster's results shuffled among that poster's own posts. That keeps who posts
   when fixed and removes only "did the hour help the same person". The 95th percentile of those
   runs is the noise bar for this sample (never below 0.25), which makes this a one-sided 5%
   permutation test.
5. The best-time score mixes rescaled audience activity (comments or posts per hour, only where it
   describes the community rather than one account's posting habit) with rescaled performance.
   Performance gets up to 60% of the weight, in proportion to how far the consistency check is
   above the noise bar; otherwise the score follows the audience.

"How posts did" (50% = as usual; in a community, relative to each poster's usual) and the raw
activity view are still available as toggles. The charts mark today and the current hour in the
chosen time zone.

### How well it works

[`scripts/backtest-best-times.mjs`](scripts/backtest-best-times.mjs) checks the best hours against
posts the method hasn't seen. Each saved subreddit is split by time: the oldest 60%, 70% and 80% of
posts train the method, and the newest posts test it. Test posts published in each method's 18 best
hours of the week are scored against their own author's average over the test period, to see
whether the same person does better in those hours than in their other hours. Random hours give the
noise level.

On 38 trans creator subreddits (December 2026 snapshots, upvotes, 113 splits), no method gave the
same poster a measurable edge. Posts in the best-time score's top hours scored 0.500 against their
poster's usual result, against 0.501 for random hours (t = -0.09 across subreddits), and beat their
poster's usual 50.1% of the time against 49.5%. Scoring by comments gave 0.504 against 0.501
(t = 0.84). Audience activity alone and counting where the top 10% of posts were created (the
method tools like Reddit Timer describe) did no better. On plain ranks, which habitual posters
inflate, the best-time hours scored 0.521 against 0.500. Across all 66 subreddits, including general
ones, the same-poster result was also within noise (0.503 against 0.500).

A first run in November 2026 on 13 of these subreddits had found 52.8% against 49.2% on the "beat
own usual" measure (t = 2.4). Re-run on December data, the same 13 gave 53.1% against 49.8%
(t = 1.96) and 0.508 against 0.501 on the same-poster measure (t = 1.32), and adding 25 more
creator subreddits removed the edge.

Earlier versions of this section reported 54% (plain ranks, which counted regulars' habits as hour
effects) and then 52.8% (the 13-subreddit November run above); section 9 of the
[methodology paper](docs/methodology.md) records how the method and the figure were revised.

For users, this means the score is a modest guide, not a guarantee: in most creator subreddits
it follows when the community is most active, the hour matters far more than the day, and what is
posted matters more than when.

```sh
node scripts/backtest-best-times.mjs site/data/reddit --metric upvotes --top 18
node scripts/check-staleness.mjs site/data/reddit --tz Europe/Madrid   # do active hours change over weeks?
node scripts/backtest-best-times.mjs site/data/reddit --subs dickgirls,gonewildtrans,smalldickgirls,sounding,tgooner,thicctranswomen,traaansbiansafterdark,transandchubby,transangel,transbbws,transgoonergirls,tspee,venustrans
```

`site/data/reddit` holds local copies of the published snapshots (`data/reddit/*.json` on the site).

The full explanation is on the site's [How it works](site/method.html) page, and the code is in
[`site/js/analysis.js`](site/js/analysis.js). The methodology paper,
[`docs/methodology.md`](docs/methodology.md), sets out each step with the research and standard
statistical methods behind it, the evaluation, and the limitations; the source review it draws on is
[`docs/research/posting-time-sources.md`](docs/research/posting-time-sources.md). Later research
notes in [`docs/research/`](docs/research/README.md) add the 2026 Reddit timing studies
([`reddit-posting-times.md`](docs/research/reddit-posting-times.md)), a safety-first review of
online posting evidence for trans sex worker communities
([`trans-sex-worker-online-strategies.md`](docs/research/trans-sex-worker-online-strategies.md)) and
external evidence on NSFW and Fansly posting times plus practitioner claims
([`nsfw-social-media-posting-times.md`](docs/research/nsfw-social-media-posting-times.md)).

Mandatory rules for checking sources, recomputing numbers, keeping trusted baselines and guarding
against data poisoning are in [`docs/integrity-and-bookkeeping.md`](docs/integrity-and-bookkeeping.md);
[`AGENTS.md`](AGENTS.md) points agents to them.

## Account check

[`site/account.html`](site/account.html) takes a Reddit username and reads that account's posts from
the last 90 days (up to 500, as full archive records so each post's kind and removal status are
known). It ranks every post against its own subreddit by its percentile among the subreddit's
settled posts. Those come from the daily snapshot or browser copy when there is one, and otherwise
from 200 posts read from the archive. The page then shows where the account does better or worse
than most, how many of its posts were removed and by whom, how kinds of posts, times of day and
title lengths compare, its standout posts, and plain suggestions that each rest on at least three
posts ([`site/js/account-core.js`](site/js/account-core.js), tested). It links to the planner with
the account's stronger subreddits filled in. Reddit's Contributor Quality Score can't be read from
outside Reddit, so the page explains the levels and links to r/WhatIsMyCQS. Any public username can
be checked. The page stores nothing and keeps the username in the URL's #hash, which browsers don't
send to the site.

## Feedback

[`site/feedback.html`](site/feedback.html) collects what the archive can't show: whether the
suggested times worked for someone (better, about the same or worse than usual), subreddit rules that
change when to post, and subreddits to add to the daily list. Only the fields a person fills in are
sent, and nothing about the subreddits they looked up. GitHub Pages can't receive form posts, so
answers go to a form service: set `FEEDBACK_ENDPOINT` in
[`site/js/feedback-config.js`](site/js/feedback-config.js) to a Formspree form URL (or any service
that accepts a JSON POST). Until it is set, the page says feedback isn't open yet and nothing links to
it. Once it is set, a "Send feedback" link appears in the analyzer and planner footers, under the
planner's best-times table, and in a Reddit analysis's notes with the subreddit filled in.

## Data pipeline

`.github/workflows/pipeline.yml` is scheduled every hour, but GitHub delays busy hourly schedules and
in practice it starts two or three times a day, at irregular hours (December 2026). Snapshots refresh once they are 20 hours old, and each run has
up to 140 minutes for Reddit (about a minute per subreddit), so every listed subreddit is refreshed
in one run. A run has two steps:

1. **Bluesky benchmark** ([`scripts/bluesky-benchmark.mjs`](scripts/bluesky-benchmark.mjs)). Listens to
   [Jetstream](https://github.com/bluesky-social/jetstream) for five minutes, counts every new
   top-level post per minute and language, and keeps a uniform random sample of 100. Two days later
   it re-reads the sampled posts with `app.bsky.feed.getPosts` (25 per request) to get their settled
   counts. The job is scheduled hourly so that every hour of the week gets sampled on several days;
   because GitHub starts it less often and at irregular hours, the hours fill in more slowly and
   less evenly than that. The
   last 28 days are published as `data/bluesky.json` and shown under **All of Bluesky** on the
   analyzer, using the same scoring as everything else.
2. **Reddit snapshots** ([`scripts/reddit-snapshots.mjs`](scripts/reddit-snapshots.mjs)). Refreshes
   any subreddit in [`scripts/reddit-subreddits.txt`](scripts/reddit-subreddits.txt) whose snapshot is
   older than 20 hours, using the same code the browser runs. The list leads with trans creator
   subreddits, followed by general ones. Of the trans creator subreddits, 25 were added in December
   2026: NSFW trans subreddits with at least 25,000 members, several posts a day from many
   different posters, and rules that welcome creators' own posts. Repost and aggregator subreddits
   were left out.

   Snapshots never hold usernames. Before a snapshot is written, each poster's name is replaced by a
   stand-in numbered within that one file (`p1`, `p2`, ...; `pseudonymizeAuthors`), which is all the
   analysis needs to compare a post with the same poster's other posts and gives identical scores.
   AutoModerator and `[deleted]` are kept. Each run also rewrites any older snapshot that still holds
   real names (`scrubSnapshots`), and the data branch is replaced whole on each run, so no names
   stay on it. Posts keep their Reddit link, which the analysis uses to show top posts, so the
   archive and Reddit itself still show who posted each one.

   The archive stopped collecting on 17 December 2026 at 18:10 UTC, when Reddit began blocking it
   ([issue 99](https://github.com/ArthurHeitmann/arctic_shift/issues/99)), and its API has been
   failing since 21 December. `skipArchiveGap` in [`site/js/sources.js`](site/js/sources.js) corrects
   every copy read after the stop: the hours without data are cut out of the audience signal, up to
   the first post or comment recorded afterwards, and posts from the last two days before the stop
   are left out of the scores because the archive never re-read their votes. The analyzer and planner
   say when results end at the stop.

   When the archive is down, the Reddit step fails without failing the run: the previous snapshots
   stay and the Bluesky update is still published. If the existing data couldn't be checked out
   either, the run stops, so it can't publish an empty set. When the archive answers again, a saved
   copy is replaced only by a read with newer posts and at least half as many of them
   (`worthReplacing`). Without that rule, an archive that came back with nothing new, or with a few
   days of posts, would overwrite a full copy that can't be read again.

   The analyzer and the planner load a snapshot when one exists, however old it is, and offer to
   read the subreddit live instead. The pipeline refreshes them daily while the archive works, and
   the pages say when the data ends; from 90 days after the archive stopped, they call the results a
   rough guide. Removing a subreddit from the list leaves its last copy in place, so delete that
   file and its `index.json` entry from the data branch too. A saved copy is scored as of when it was read, so posts that
   were under two days old then stay out of the scores. Subreddits without a snapshot are read live
   once and kept in the browser (IndexedDB). Copies under 12 hours old open instantly, and older ones
   are used when a live read fails. Copies up to 7 days old are re-read in the background, one at a
   time, about 15 seconds after the analyzer or planner opens (`refreshStaleReads` in [`site/js/sources.js`](site/js/sources.js)). This background
   refresh waits while the page runs its own read, stops when the tab is hidden, offline or on a
   data saver, and refreshes at most five per visit. Nothing about which subreddits a visitor uses
   leaves their browser except the archive requests themselves, which are the same ones a manual
   read makes. Copies older than 7 days are deleted, and the footer's "Forget the subreddits saved
   in this browser" button (shown only when something is saved) deletes them all at once
   (`forgetSavedReads`).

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

The [Planner](site/planner.html) takes up to 25 subreddits and reads each one (snapshots and
browser copies all at once, the archive one subreddit at a time). A progress list shows each
subreddit's name, status and bar, in up to three columns on a wide window and one on a phone. It
then lays out a week of posts:
each subreddit gets up to the chosen number of posts a week at its strongest hours, at least 24
hours apart (so 11 pm and midnight count as the same day), and no two subreddits share an hour.
Each subreddit's #1 hour is always kept when no other subreddit holds it, and Peak hours always come
before Strong ones (and Strong before Good), whatever the scores add up to. Within that, slots are valued
by each subreddit's score relative to its own best hour, and the plan aims for the highest total: a greedy start, then passes that re-pick each subreddit's whole set given the hours
the others hold, and that give an hour to another subreddit when it gains more than the holder loses
by moving (`buildSchedule` in [`site/js/planner-core.js`](site/js/planner-core.js)).

Each planned hour is then shown as a 3-hour window: the strongest three hours that hold it
(`withWindows`). The post's time is the window's start, and its strength (Peak, Strong or Good) is
that of the window's best hour. The week is laid out like a printed zine: one strip per day prints
every window in its ink (pink Peak, blue Strong, dotted Good), overlapping windows print over each
other, and each day says where its windows overlap. The next post coming up is marked "Next" and
gets a pink highlighter swipe. Every post links to Reddit's submit page, and its
Change button opens a dialog with the subreddit's rules and two ways to edit the plan: move the post
to another of its subreddit's strong windows (best open times first, then times within a day of
another post there, with a warning), or swap it with another subreddit's post (best for both
first). Warnings never block a change. Moving a post onto a window another post starts in swaps the
two. Edits are kept only in the page link (`edits=name.from.to`), so a copied link, a reload or a
bookmark keeps them, and "Reset to suggested plan" undoes them; changing the subreddits or options
builds a fresh plan without them. The heatmap rings the planned windows, marks the start of each
subreddit's three strongest windows #1 to #3, and says why any of them isn't in the plan. The plan,
with any edits, downloads as a spreadsheet (CSV, with each post's window and whether it was edited)
or as weekly calendar reminders (`.ics` in the chosen time zone, one event per window, reminding at
its start).

Below the plan, a weekly heatmap shows each subreddit's best-time score with its top three hours
and the planned hours ringed. Under the heatmap, a best-times table gives each subreddit's top
three hours as numbered chips in the heatmap's colors, a tag for what the times are based on (a
strong or some pattern among the same posters, or the busiest hours), and its removal rate, tinted
at 5% and 20%. On phones the table becomes one block per subreddit. The scheduling and file formats
are in [`site/js/planner-core.js`](site/js/planner-core.js), with tests.

An optional Reddit username field fits the plan to the poster. The planner reads that account's
public posts from the last 90 days (the same read as the Account page) and ranks each post in a
planned subreddit against that subreddit's loaded posts (`benchmarkFrom` and `summarizeAccount`).
Where the account's posts beat at least 60% of the subreddit's posts on average, over three or more
posts, the subreddit gets one more post a week (up to 7); where they beat under 40%, one fewer (down
to 1); otherwise the chosen number (`postsPerWeekFor`). The plan's summary names the subreddits that
changed, and the best-times table adds a "Your posts" column with each share and change. The
username is not added to the page link, so a copied plan doesn't name the account.

## Other tools

The [Tools](site/tools.html) page has a character counter that checks a post against 13 platform
limits at once (X uses the weighted rules from
[twitter-text v3](https://github.com/twitter/twitter-text/blob/master/config/v3.json); Bluesky counts
graphemes), a UTM link builder and Unicode font styles.

The limits, checked in November 2026, are: X 280 (weighted), Bluesky 300 graphemes, Threads 500, Mastodon
500 (server default), Reddit title 300, Instagram caption 2,200, TikTok caption 4,000 in the app
(2,200 through the posting API), LinkedIn post 3,000, Facebook 63,206, YouTube title 100 and
description 5,000, Pinterest title 100 and description 800.

## Running it locally

There is no build step and there are no dependencies.

```sh
npm start          # serves site/ on http://localhost:8765
npm test           # unit tests (Node 22+ for the pipeline scripts, which use the built-in WebSocket)
npm run test:live  # hits the real APIs once per source
```

Any static file server works. The site uses ES modules, so it must be served over HTTP rather than
opened as a file.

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
  css/main.css          design tokens, layout, motion, and the zine look shared by every page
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
docs/                   methodology paper, integrity rules, research notes and source review
```

## Credits

Data from Arctic Shift, the Bluesky AppView and Jetstream, Mastodon and Lemmy servers, and HN Search
by Algolia.
Fonts: Big Shoulders Display and IBM Plex Sans (SIL Open Font License), served by Google Fonts.

## License

MIT. See [LICENSE](LICENSE).
