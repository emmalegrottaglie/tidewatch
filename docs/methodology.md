# How Tidewatch finds the best time to post on Reddit

*Methodology paper, 30 November 2026. Numbered citations refer to the reference list at the end. The
longer source review, with pinpoint locations and the sources that could not be verified, is in
[`research/posting-time-sources.md`](research/posting-time-sources.md). Later research notes
(compiled 17 December 2026) add the 2026 timing studies in
[`research/reddit-posting-times.md`](research/reddit-posting-times.md) and a safety-first review for
trans sex worker communities in
[`research/trans-sex-worker-online-strategies.md`](research/trans-sex-worker-online-strategies.md);
[`research/README.md`](research/README.md) indexes them.*

## Abstract

Tidewatch recommends hours of the week to post in a subreddit. It combines when the community is
active with how well posts published at each hour did, where "how well" means how much better the
same person did when posting at that hour than they usually do. Comparing each post with its own
poster's usual result turned out to be essential: in creator subreddits the ten most active posters
make up to two thirds of the posts and each tends to post at the same time every day, so plain
per-hour averages showed strong, consistent "best hours" that were really those regulars' habits.
Performance only influences the recommendation as far as a split-half reliability check clears a
permutation-based noise bar for that subreddit; in most creator subreddits it does not, and the
recommendation follows when the audience is most active. A time-based holdout test first run on 13
trans creator subreddits in November 2026 found that posts in the recommended hours beat their own
poster's usual result 52.8% of the time, against 49.2% for random hours. Re-run in December 2026 on
38 creator subreddits, no method of picking hours, Tidewatch's included, gave the same poster an edge
that could be told apart from chance (50.1% against 49.5%). The recommended hours are therefore best
described as when the community is most active: a sensible default, not a demonstrated gain. Counting
where top posts were created, the approach other tools describe, did no better. Timing's effect for
an individual creator is too small to measure with the data available, and the hour of day matters
far more than the day of the week.

## 1. The question

A user wants to know when to post in a given subreddit so that the post is seen and upvoted.

Two forces pull in different directions. More people online means more potential voters, but it also
means more competing posts. Reddit's open-sourced "hot" ranking [1] adds the logarithm of a post's net
score to its submission time, so that a post submitted 12.5 hours later needs one tenth of the score to
rank level: a post competes mainly with others from roughly the same day, and the votes it gets early
matter most. Field evidence agrees that early votes are amplified. In a randomized experiment on 93,019
Reddit posts, a single early upvote raised final scores by 11.02% on average and a single early
downvote lowered them by 5.15% [2]. On Hacker News, articles that happened to first appear on the
front page received 57 more upvotes on average than comparable articles first seen on later pages,
after controls for time and day of submission [3].

Because more readers and more competition rise together, the busiest hour is not automatically the
best one. Lakkaraju, McAuley and Leskovec found that the success of Reddit submissions follows a daily
cycle whose peak "does not occur when the website is most active" [4]. Olson, measuring the share of
each hour's posts that passed 100 points across about 550,000 posts, found the best hour had roughly
twice the success rate of the worst [5]. Other datasets show no hour effect at all: in five Romanian
subreddits the authors saw "a consistent trend across all time intervals" [6]. The answer is therefore
an empirical question for each community, not a property of Reddit as a whole, and a tool has to be
able to say "no clear pattern" as well as name hours.

## 2. Data

**Source.** reddit.com refuses requests from signed-out browsers, so posts come from the Arctic
Shift archive, which records each post at submission and re-reads it about 36 hours later to update
its score and comment count. Tidewatch only scores posts older than 48 hours, so every score comes
from that second reading.

The archive stopped collecting on 17 December 2026 at 18:10 UTC, when Reddit began blocking it. In
copies read after that, posts from the 48 hours before the stop never got their second reading, so
they are left out: of those from the final six hours, about 60% stood at 1 point or less, against
about 28% normally. Until 23 December 2026 Tidewatch scored them, and also counted the 25 to 88
silent hours in each published copy as hours when nobody was online, which pulled best times away
from Thursday evening to Monday. Both are now corrected when a copy is loaded.

**Window.** The last 28 days for busy subreddits, up to 90 days for quiet ones, aiming at about 1,800
posts. Very busy subreddits are sampled: one page of posts before each of 84 moments, two hours apart,
rotated across four weeks.

**Audience signal.** Comment timestamps over the same window, read in 12 time lanes. Each hour of the
week is divided by how many times it occurs in the period read (its exposure), so a window with two
Tuesdays and one Wednesday does not make Tuesday look busier.

**Exclusions.** AutoModerator posts (scheduled, so they describe the moderators' habits), posts
under 48 hours old, and removed posts that never scored above 1 point. The archive records, when it
first reads a post (usually within a minute), whether Reddit's sitewide filters or the subreddit's
moderators removed it. A removed post that stayed at 1 point was never seen, so its rank would count
as a flop at its hour although no one had the chance to vote; a removed post with more points was
approved or seen before removal and is kept. Removal is common in some creator subreddits: in a read
of r/transgoonergirls on 6 December 2026, Reddit's filters had removed 313 of 1,854 posts (17%)
before anyone saw them, and moderators 92 (5%); counting removed posts that had scored, Reddit's
share was 24%. Snapshots and reads from before December 2026 do not record removals. The archive only
returns the removal field with full post records, about 19 times larger than trimmed ones, so only
posts still at 1 point or less are looked up in full.

**Time zone.** Every timestamp is placed in an hour of the week in the viewer's chosen IANA time
zone, so daylight saving is handled by the platform's time-zone database rather than a fixed offset.

## 3. Method

### 3.1 Performance: percentile ranks

Reddit scores are extremely skewed. Olson found about 52% of all posts in August 2014 scored 1 or
less [7], and Hessel, Lee and Mimno report that Reddit's score distribution is skewed by
"rich-get-richer" dynamics, which makes the average score of an hour an unstable statistic [8]. A mean
of raw scores is dominated by the few viral posts.

Each post's score is therefore replaced by its percentile rank among all posts read: the share of
other posts it beat, with ties counted as half. This is the usual rank transform for skewed data with
outliers, with mid-ranks for ties. Ranks are bounded (one post can move an hour's average only so
far), keep the order of the data, and mean the same thing in a subreddit where a typical post gets 3
upvotes and one where it gets 3,000. The average rank of a random set of posts is 0.5. Because every
post is ranked against all others, an hour's average rank is a per-post success rate: an hour that
simply has more posts does not score higher. This is the same normalization for competition that
Lakkaraju et al. and Olson use [4, 5].

**Against the poster's own usual result.** Per-post ranks still mix two things: whether the hour
helps, and who posts at that hour. In the 13 trans creator subreddits studied, the ten most active
posters made between 14% and 66% of all posts (61% in r/dickgirls, 66% in r/SmallDickGirls), and
regulars tend to post at the same time every day. In r/SmallDickGirls, one regular posted 81 times
at 22h with an average rank of 0.69, and another posted 72 times at 13h with an average rank of 0.30.
Plain averages made 22h look strong and 13h look weak, and the split-half check in 3.3 could not tell,
because the same regulars post at the same hours on every day.

In a community, each post's rank is therefore measured against its author's usual rank:
`rank − (the author's average rank over their other posts, shrunk toward 0.5 by 2 imaginary posts) + 0.5`. This is a
within-person comparison: a post only counts in its hour's favour when it did better than its own
poster usually does. Authors who always post at one hour contribute nothing either way, and authors
who post at different hours show whether the hour made a difference. Leaving the post out of its own
author's average keeps a post from pulling its own benchmark toward itself, and shrinking the average
keeps an author with few posts from being judged against a noisy benchmark; an author's only post is
compared with 0.5, so it keeps its plain rank. In a backtest of shrink strengths from 0.5 to 8
imaginary posts the results did not differ beyond noise, so 2 was kept. Posts with no known author
keep their plain rank. On a single account (an imported export or one user's posts), every post
shares one author and the step is skipped.

The question this answers is the one a user has: if I post at this hour instead of another, do I do
better? It deliberately does not credit an hour for who already posts in it.

### 3.2 Per-hour estimates with partial pooling

Ranks are averaged for each of the 168 hours of the week. With 1,800 posts that is about 11 posts per
hour on average and far fewer at quiet hours, so raw averages are noisy. Two steps reduce the noise:

1. **Smoothing.** Each hour's sums are mixed with its neighbours in proportions 1:2:1, because a post
   at 4:59 and one at 5:01 are the same decision.
2. **Partial pooling.** Each hour of the week is shrunk toward the same hour of day across all seven
   days, as if it had 8 extra posts at that hour-of-day average, and the hour-of-day average is itself
   shrunk toward 50% with 3 pseudo-posts. An hour with few posts mostly follows its time of day; an
   hour with many keeps its own value.

Shrinking many small-group means toward a group average is the classical response to estimating many
noisy means at once [9], and multilevel models do it systematically, "shifting estimates toward each
other" [10]. Gelman, Hill and Yajima argue that this kind of partial pooling also addresses the
multiple-comparisons problem, because estimates with little data are pulled toward the group rather
than left free to look extreme [10]. That matters here, since the tool picks the best few of 168 hours.

Tidewatch's amount of shrinkage is fixed (8 and 3 pseudo-posts), whereas empirical Bayes in the strict
sense estimates it from the spread between groups [9, 10]. The method is therefore best described as
empirical-Bayes style; section 8 lists estimating the pooling strength as future work.

### 3.3 Is the pattern real? Split-half reliability against a permutation noise bar

**Split-half reliability.** Posts are split into two halves by day (day number modulo 4, three
different pairings: days {0,1} against {2,3}, {0,2} against {1,3} and {0,3} against {1,2}). Each day
starts at the hour of day, in UTC, when the fewest posts go up, so that one evening's burst of posts
is not cut in two, and so that the check gives the same answer whichever time zone the results are
viewed in (apart from daylight-saving changes, which genuinely move posts by an hour on the local
clock).
Each half is scored separately with the full method above, and the two 168-hour grids are correlated.
The average correlation is stepped up to the full sample with the Spearman-Brown formula,
`2r / (1 + r)`, and floored at 0. A value near 1 means the halves agree on which hours win; near 0
means the "best" hours are chance.

This follows standard practice for split-half reliability, a Spearman-Brown adjusted Pearson
correlation between two parts [11], with two choices the literature supports. Interleaving days avoids
the confound with time that a first-half against second-half split would introduce, and flooring at 0
avoids the Spearman-Brown step-up's inflation of negative correlations [11]. The same review warns
that "any single split may yield anomalously high or low reliability estimates, purely by chance" and
recommends many random splits, at least 5,000 following Parsons et al. as cited there [11]. Tidewatch
averages only three, which keeps the analysis fast in the browser but leaves the estimate itself
noisy. The permutation test below is what controls the resulting risk of reading noise as a pattern.

**Permutation noise bar.** How high can chance alone push this number? It depends on the sample, so a
single fixed threshold lets noise through exactly where samples are small. Tidewatch runs a
permutation test for each sample instead. The null hypothesis is the one a poster cares about: the
hour makes no difference to the same person. Under it, which of a poster's own posts got which result
is arbitrary, so each poster's results are shuffled among that poster's own posts, keeping every
post's time and keeping who posted when. Posts with no known author are shuffled among themselves,
and an author's only post stays where it is, since it cannot show whether the hour helped. The
within-poster adjustment of 3.1 and the whole reliability check, including smoothing and pooling, are
then repeated on each shuffle. Shuffling across all posts instead would break the link between
regulars and their usual hours and give too low a bar.

This is done 99 times, and the 95th percentile of the shuffled values (the 5th highest) becomes that
sample's noise bar, floored at 0.25. Seen as an exact permutation test [12], a real value above it
corresponds to a one-sided p-value of at most 5/100 = 0.05. Using the 95th percentile of 99 shuffles
rather than the highest of 19 makes the bar itself stable: with 19 shuffles, the bar for r/dickgirls
ranged from 0.23 to 0.57 depending on the shuffles drawn, against a real value of 0.49. Shuffles use a
pseudo-random generator seeded by the number of posts, so the same posts always get the same answer.
The whole analysis took 20 to 115 ms per subreddit in testing.

The trust placed in the performance pattern is how far reliability clears the bar, scaled to 0 to 1:
`trust = clamp((reliability − bar) / (1 − bar), 0, 1)`.

Across the 13 trans creator subreddits in the November 2026 snapshots (upvotes, Madrid time), the bar
ranged from 0.25 to 0.65. On plain ranks, nine of the 13 showed reliability between 0.60 and 0.95.
Measured against each poster's usual result and tested against the within-poster null, only
r/dickgirls clears its bar, weakly (0.49 against 0.37, trust 0.18). r/GoneWildTrans falls just short
(0.60 against 0.65) and r/ThiccTransWomen further (0.46 against 0.61). In r/SmallDickGirls
reliability fell from 0.90 to 0.10 and in r/TransAngel from 0.74 to 0, so in those subreddits the
apparent best hours were the regulars' posting habits. In 12 of the 13 subreddits the recommendations
follow audience activity.

A recheck on 24 December 2026, on snapshots read on 20 and 21 December (with posts up to 17
December), found two of the 13 above their bar, both weakly: r/dickgirls (0.55 against 0.43, trust
0.20) and r/VenusTrans (0.41 against 0.40, trust 0.02), using the same 48-hour cutoff, upvotes and
Madrid time. r/GoneWildTrans, a near miss in November, fell to 0. In the other 11 the
recommendations follow audience activity. These values replace misstated figures in the first
draft of this paragraph.

### 3.4 The best-time score

The best-time score blends two signals, each rescaled to 0 to 1 over the week:

- **Audience:** exposure-normalized comments per hour (posts per hour for sampled subreddits).
- **Performance:** the pooled rank grid from 3.2.

Performance gets weight `0.6 × trust`, so it counts for nothing when it looks like noise and for at
most 60% when it is perfectly consistent. The blend is rescaled so the best hour of the week scores
100. With fewer than 15 scored posts, performance is left out.

The published evidence on audience activity is mixed. Per-post success does not peak at peak
activity across Reddit as a whole [4, 5], while a study of personalized posting schedules on Twitter
and Facebook found that schedules built from when a user's audience is active, weighted for competing
posts, gave reaction gains of up to 17% on Facebook and 4% on Twitter over global baselines [13].

In the first within-poster backtest (November 2026, 13 creator subreddits), the hours with the most
comment activity were the hours where the same people did better than usual, by a small margin. With
December data from 38 creator subreddits that margin was no longer distinguishable from chance
(section 4.2); audience activity remains the default because it is the only signal available and it
says where the most potential readers are, not because it was shown to help. Alternatives tried in
development did not help either: hours with the
fewest competing posts did worse than random for the same poster, and comments per competing post
(attention per new post) did no better than random. So for these communities the honest best time is
when the most people are online, and that is what the score recommends whenever no hour-specific
performance pattern clears the noise bar.

### 3.5 Planning a week

The planner values each slot by the subreddit's score relative to its own best hour, with a bonus on
each subreddit's #1 hour large enough that the plan always keeps it when it is free, and a bonus by
strength (Peak above Strong above Good) large enough that the plan never gives up a Peak post for any
number of better-scoring Strong ones. It looks for the plan with the highest total value under two
constraints: posts in one subreddit at least 24 hours
apart (most subreddits limit posting to once a day, and counting hours rather than calendar days
keeps 11 pm and midnight from counting as different days) and no two subreddits in the same hour. It
starts from a greedy assignment and then repeats three improvements until none applies: re-picking a
subreddit's whole set given the hours the others hold (an exact search over its spacing rule),
moving a post to a better free hour, and handing an hour to another subreddit when it gains more than
the holder loses by moving to its next best hour. On the ten creator subreddits in December 2026,
the previous best-first assignment placed 9 pairs of posts in the same subreddit less than 24 hours
apart at three posts a week; the new one places none. The strength bonus was added in December 2026
at a user's request. Before it, two Strong hours could push out one Peak hour when their scores added
up to more. Across 200 random sets of nine saved subreddits at five posts a week, it changed 140
plans, adding 138 Peak posts and removing 109 Strong and 29 Good ones, for about 11 points of
relative score per plan.

The page then shows each planned hour as a 3-hour window, the strongest three consecutive hours that
hold it, because a single hour overstates how precise the estimate is. The window's start is the
suggested posting time, so two windows that overlap still have different start times. People can
move or swap posts by hand; the planner suggests the subreddit's strongest windows and warns, without
blocking, when a change puts two posts in one subreddit less than 24 hours apart.

Given a Reddit username, the planner also changes how many posts each subreddit gets. Each of the
account's posts from the last 90 days is ranked against the planned subreddit's settled posts, as on
the Account page. A subreddit where the account's posts beat at least 60% of its posts on average,
over at least three posts, gets one more post a week; one where they beat under 40% gets one fewer,
never fewer than one. This was added in December 2026 because a creator's own results varied much
more by subreddit than by hour: across 85 of one creator's posts over six weeks, the hour's relative
score barely tracked how a post did (correlation 0.07), while the creator's typical share of posts
beaten ranged from about 1% to 75% between subreddits. Thresholds of 60% and 40% are judgement calls,
and a few posts per subreddit is a small sample, so the change is one post either way.

## 4. Evaluation

### 4.1 Design

The question that matters to a user is predictive: if I post in the recommended hours from now on,
will my posts do better than they otherwise would? In-sample scores cannot answer it. Picking the top
18 of 168 noisy hour estimates selects partly on noise, and regression to the mean grows with
measurement error and is strongest when follow-up is limited to cases selected for an extreme first
measurement [14]. The best hours' displayed scores will therefore tend to overstate how they do next
time.

The evaluation uses an out-of-time holdout, the standard design for forecasts, in which "no future
observations can be used in constructing the forecast" [15]. For each saved subreddit snapshot, posts
are ordered by time; the oldest 60%, 70% and 80% of the time window train a method and the remaining
newest posts test it, a small version of evaluation on a rolling forecasting origin [15]. Training
uses only comments from the training period.

**Measures.** Each method picks its 18 best hours of the week (about 11% of the week). The test posts
published in those hours are scored three ways:

- **Same poster:** each test post's percentile rank among the test posts, minus its author's average
  rank over the test period, plus 0.5, for authors with at least two test posts. Above 0.5 means the
  same people did better in the chosen hours than in their other hours.
- **Beat own usual:** the share of those posts that did better than their author's test-period
  average.
- **Any post:** the plain percentile rank. Habitual posters inflate this measure: if a popular regular
  always posts at 10 pm and keeps doing so in the test period, 10 pm "predicts" good posts without the
  hour doing anything. An earlier version of this evaluation used only this measure.

**Noise level.** 400 random sets of 18 hours per case give the spread of each measure under chance.

**Comparison.** Each subreddit's three splits are averaged first (so they are not counted as
independent), and methods are compared with random hours and with each other by t statistics across
subreddits.

The script is [`scripts/backtest-best-times.mjs`](../scripts/backtest-best-times.mjs); `--subs`
restricts it to a list of subreddits:

```sh
node scripts/backtest-best-times.mjs site/data/reddit --metric upvotes --top 18
```

### 4.2 Results

**December 2026 snapshots, 38 trans creator subreddits, 113 splits, upvotes.** Same poster: random
hours 0.501 (noise 0.003). Beat own usual: random hours 49.5% (noise 0.9 points).

| Method | Same poster | t vs random | Beat own usual | t vs random | Any post |
| --- | --- | --- | --- | --- | --- |
| **Tidewatch best-time score** | **0.500** | −0.09 | **50.1%** | 0.55 | 0.521 |
| Audience activity only | 0.500 | −0.03 | 50.1% | 0.53 | 0.521 |
| How posts did, against each poster's usual | 0.504 | 1.08 | 51.0% | 1.65 | 0.524 |
| How posts did, plain ranks | 0.502 | 0.66 | 51.5% | 2.16 | 0.547 |
| Where top 10% of posts were created | 0.503 | 0.99 | 51.3% | 1.79 | 0.532 |

No method reaches a t statistic of about 2 on the same-poster measure (with 38 subreddits, about 2.0
is needed for two-sided 5%). Scoring by comments gave 0.504 against 0.501 for the best-time score
(t 0.84). On the 13 subreddits of the November run, December data gave 0.508 against 0.501 (t 1.32)
and 53.1% against 49.8% beating their usual (t 1.96). Across all 66 snapshots, creator and general,
the best-time score reached 0.503 against 0.500 (t 0.34). Development tests on the same December
data (audience an hour ahead, 3-hour smoothing, best 3-hour windows, a within-poster hour-of-day
pattern pooled across the other creator subreddits, and a top-10%-share score) also stayed within
noise for the same poster. On the KissMyPost-style outcome (share of test posts that reached the
test period's top 10%), the best-time hours had 11.7% against 10.1% for random hours (t 2.28), but
that outcome is not adjusted for who posts when.

**November 2026 snapshots (first run), 13 trans creator subreddits, 39 splits.** Same poster: random hours 0.501 (noise 0.005). Beat own
usual: random hours 49.2% (noise 1.7 points).

| Method | Same poster | t vs random | Beat own usual | t vs random | Any post |
| --- | --- | --- | --- | --- | --- |
| **Tidewatch best-time score** | **0.510** | 2.24 | **52.8%** | 2.37 | 0.535 |
| Audience activity only | 0.510 | 2.24 | 52.8% | 2.37 | 0.535 |
| How posts did, against each poster's usual | 0.499 | −0.20 | 51.4% | 0.74 | 0.530 |
| How posts did, plain ranks (previous method) | 0.501 | 0.09 | 52.8% | 1.46 | 0.567 |
| Where top 10% of posts were created | 0.492 | −1.62 | 48.8% | −0.21 | 0.557 |

With 13 subreddits, a t statistic of about 2.2 is needed for a difference to be unlikely by chance
(two-sided 5%). The best-time score and audience activity reach it on both same-poster measures.
"Where top 10% of posts were created" did worse than the best-time score for the same poster (paired
t −2.93 on the same-poster measure), even though it looked better on plain ranks (0.557).

**All 43 subreddits Tidewatch snapshots, 128 splits** (creator and general communities together):
the best-time score reached 0.506 on the same-poster measure against 0.500 for random hours (t 0.54),
and "how posts did, against each poster's usual" reached 0.512 (t 1.95). In general subreddits,
where few people post more than once or twice, the same-poster measure rests on fewer posts and the
results cannot be told apart from chance.

**Recheck, 24 December 2026.** The backtest was repeated on snapshots read on 20 and 21 December. The
archive stopped collecting on 17 December, so 97% of the scored posts in the 13 subreddits were
already in the snapshots behind the December results above: this is mostly the same evidence, not an
independent confirmation. Upvotes, best-time score against random hours:

| Test | Same poster | t | Beat own usual | t |
| --- | --- | --- | --- | --- |
| 13 subreddits of the November run | 0.510 vs 0.500 | 1.71 | 53.5% vs 49.8% | 2.13 |
| 38 creator subreddits | 0.502 vs 0.500 | 0.39 | 50.8% vs 49.8% | 0.92 |
| All 66 snapshots | 0.508 vs 0.500 | 1.20 | 49.9% vs 47.5% | 1.85 |
| 13 subreddits, only posts from 29 November on | 0.499 vs 0.500 | −0.09 | 52.0% vs 49.1% | 1.65 |
| 13 subreddits, snapshots of 6 December | 0.495 vs 0.500 | −0.97 | 47.6% vs 49.8% | −1.10 |

The fourth row is the strictest test: it trains on posts and comments from before 29 November and
tests only on later posts, none of which the November run could have scored. It was a one-off
analysis, not an option of the script, with one split per subreddit and only 582 test posts in the
recommended hours. The last row shows how unstable the result is, since snapshots taken two weeks
earlier point the other way. No row reaches the t statistic needed (about 2.2 with 13 subreddits), so
the conclusion is unchanged: no measurable edge for the same poster. The November finding that "where
top 10% of posts were created" does worse than the best-time score did not hold up either (0.505
against 0.510, paired t −0.52).

### 4.3 Interpretation

- **With more data, the same-poster edge disappeared.** The November result (13 subreddits) did not
  replicate on December data with 38 subreddits. The honest reading is that timing's effect for an
  individual creator in these communities is too small to detect with about two months of posts per
  subreddit, not that the earlier hours were wrong.

- **Plain ranks overstated the effect of timing.** On plain ranks every method looked comfortably
  better than random (0.528 to 0.567 in creator subreddits), but much of that was the same regulars
  posting at the same hours in training and test. Measured for the same poster, the edge is far
  smaller.
- **Posting when the most people are online is a default, not a demonstrated edge.** The November
  run suggested a small edge (52.8% against 49.2%); December's larger sample did not confirm it. This
  is in line with the literature: content features predict popularity better than timing [8], and
  some communities show no hour effect at all [6].
- **Copying the regulars' hours does not help.** The hours where top posts were created are mostly
  when popular regulars post, and their success does not carry over to someone else posting then.
- **Days matter little.** The day picks of both Tidewatch and other tools move from week to week
  while the hours stay put. Day-specific "number one" slots should be read as a time of day.

## 5. Comparison with other tools

Postpone's public help pages describe its heatmap as showing when a subreddit's users are most active
and engaged but do not say how cells are computed [16]. Reddit Timer describes "fetching the top 500
posts from a subreddit" and placing them in a weekday-by-hour heatmap by creation time [17]. Counting
where top posts were created mixes success with posting volume and with who posts when; the "where
top 10% of posts were created" variant above is the closest equivalent, and in creator subreddits it
did no better than random hours for the same poster.

On r/transbbws, r/ThiccTransWomen, r/GoneWildTrans and r/VenusTrans, the earlier plain-rank version
of Tidewatch and Postpone agreed on the band of hours and differed mainly on the day. On
r/SmallDickGirls they disagreed: Postpone ranked Saturday and Sunday 9 to 10 pm first, and plain
ranks put weekday afternoons first. Measured against each poster's usual result, neither is special:
posts on Saturday and Sunday at 21 to 22h (30 posts by 6 posters) and on weekdays at 15 to 16h (38
posts by 11 posters) had plain average ranks of 0.66 and 0.69 but scored 0.51 against their posters'
usual. Both sets of hours mostly reflected when popular regulars post.

## 6. Limitations

- **Observational data.** Hours look good partly because good posters choose them.
- **Small evaluation sample.** With 38 creator subreddits and about two months of posts each,
  same-poster differences under about 0.006 cannot be resolved.
- **Score timing.** Scores are the archive's second reading at about 36 hours; posts that keep rising
  later are undercounted, and removed posts may be missing.
- **Ranking may have changed.** The hot formula in section 1 is from Reddit's open-source code, which
  was archived in 2017 [1]. What Reddit runs today, including personalized feeds, is not public, so
  the competition argument rests on that code and on older field studies [2, 3, 4].
- **Audience signal.** Comment activity measures the commenting audience, not lurkers who only vote,
  and in small communities the same regulars may drive much of the commenting. Sampled subreddits
  estimate activity from post counts rather than comments.
- **What the same-poster comparison can see.** It learns about timing only from people who post at
  different hours. If an hour truly helps but everyone who posts then always posts then, it cannot
  tell. The evaluation's same-poster measures use only authors with two or more test posts.
- **Average, not tail.** Tidewatch optimizes the average rank of an hour's posts. Measures of the top
  tail, such as the share of posts over 100 points [5], can rank hours differently when an hour
  produces both more flops and more hits.
- **Fixed settings.** The pooling strength (3.2) and the three day splits (3.3) are fixed rather than
  estimated or resampled many times.
- **No community-specific literature.** No published study of posting time in NSFW or very small
  communities was found; the 2026 vendor studies reviewed in
  [`research/reddit-posting-times.md`](research/reddit-posting-times.md) also exclude NSFW posts
  and cover only large, general or technical subreddits. A separate review of external NSFW and
  Fansly evidence ([`research/nsfw-social-media-posting-times.md`](research/nsfw-social-media-posting-times.md))
  found adult-platform viewer-traffic patterns, platform documentation and practitioner claims,
  but no direct posting-time study of NSFW Reddit, Fansly or OnlyFans. The backtest is the only
  direct evidence for these communities.
- **Seasons.** Time-of-day effects can shift with seasons and daylight saving changes in the
  audience's country.
- **Frozen data.** Since the archive stopped on 17 December 2026 no newer data exists, and saved
  copies are used however old they are. How fast active hours change was checked on 31 December 2026
  by comparing the older and newer half of each copy, next to alternating days from the same period,
  which show what sampling noise alone allows. For hour of the day, the halves correlated 0.81
  (median) and the alternating days 0.84, with a median difference of -0.02, in the 62 of 68
  subreddits with enough hours covered in both; the middles of the halves were 11 to 44 days apart
  (median 22). For hour of the week the figures were 0.48 and 0.54 in 52 subreddits. So no change was
  detected over two to six weeks, and a time of day is estimated much better than a particular day
  and hour. Nothing longer was measured: the pages call results a rough guide from 90 days on, a
  limit chosen by judgement. Reproduce with
  `node scripts/check-staleness.mjs <data>/public/reddit --tz Europe/Madrid` on `origin/data` commit
  `d8c6b84`, tagged `reddit-copies-2026-12-21` (68 snapshots read 20 to 21 December 2026).

## 7. Reproducibility

All code is MIT-licensed in this repository. The scoring is in
[`site/js/analysis.js`](../site/js/analysis.js) with unit tests in `tests/`; the daily snapshots used
for evaluation are published with the site under `data/reddit/`. Since December 2026 the published
snapshots replace usernames with stand-ins numbered within each file (`p1`, `p2`, ...). The same-poster
comparison only needs to know which posts share a poster, so scores are unchanged; on twelve saved
snapshots the scores, basis and reliability were identical before and after.

## 8. Future work

1. Estimate the pooling strength from the between-hour spread instead of fixing it (3.2).
2. Use many random day splits for the reliability check, if it stays fast enough in the browser (3.3).
3. Break the backtest down by subreddit size and by how concentrated posting is among regulars, to
   see where the same-poster performance signal starts to add to the audience signal.
4. Re-read a sample of posts at 36 hours and again after 7 days, to measure how much of a final score
   arrives by the time Tidewatch reads it.
5. Report a tail measure (chance of a top-10% post) next to the average rank, for users who want a
   chance at a hit rather than a typical result.

## 9. How the method got here

The method changed twice on 30 November 2026, each time because a check turned up a flaw. The steps
are recorded here so that the earlier published figures can be read correctly.

1. **Fixed consistency threshold, plain ranks.** Performance counted when split-half reliability
   exceeded a fixed 0.25, chosen from shuffled data in large samples. The backtest scored test posts
   by plain percentile rank and reported that posts in the recommended hours beat 54% of other test
   posts on 12 subreddits (4.7 times the noise level).
2. **Permutation noise bar.** Re-checking the threshold showed that in small subreddits shuffled data
   reached 0.4 to 0.5 one time in twenty, so r/tspee and r/transandchubby were credited with patterns
   that were within chance. The fixed threshold was replaced by the per-sample permutation bar in
   3.3. The plain-rank backtest was unchanged within noise (0.539 against 0.541).
3. **Same-poster comparison.** Tidewatch and Postpone disagreed on r/SmallDickGirls. Looking at who
   posted when showed that 47 people made all of that subreddit's posts over 90 days, that the ten
   most active made 66% of them, and that the strong, consistent "best hours" (and Postpone's
   weekend-night hours) were when particular regulars habitually post. The same pattern held across
   the creator subreddits (section 3.1). Ranks are now measured against each poster's usual result,
   and the backtest asks whether the same poster does better in the recommended hours (section 4).
   Measured that way the 54% figure was largely the regulars' habits; the honest figure for creator
   subreddits is that posts in the recommended hours beat their poster's usual result 52.8% of the
   time against 49.2% for random hours. Two further candidates were tested and rejected at this step:
   hours with the fewest competing posts and comments per competing post (section 3.4).
4. **External review.** An independent review of the code raised four points that were checked and
   fixed. The permutation test shuffled results across all posts, which breaks the link between
   regulars and their hours; it now shuffles each poster's results among their own posts (3.3), and
   under that test r/GoneWildTrans no longer clears its bar. Nineteen shuffles made the bar itself
   unstable; it is now the 95th percentile of 99. Days for the split-half check were UTC calendar
   days; they now start at the community's quietest hour, which keeps the check independent of the
   viewer's time zone (the review suggested using the viewer's time zone, which would have made a
   subreddit's confidence depend on who is looking). Each post was included in its own author's
   average; it is now left out. The backtest's headline figures did not change (52.8% against 49.2%),
   and shrink strengths from 0.5 to 8 performed alike.
5. **More subreddits, newer data.** In December 2026 the backtest was re-run on 38 creator
   subreddits, after 25 were added to the daily snapshots. The November same-poster edge did not
   hold up (50.1% against 49.5%, section 4.2), so the published claim was withdrawn, and the
   recommendations are now described as the hours when the community is most active rather than a
   proven gain.

## References

Each source below was opened and the content cited from it was checked against the original. For
reference [9], only the bibliographic details were checked; it is cited for a general, well-known idea.

1. reddit Inc. `_sorts.pyx`, function `_hot`, in the archived open-source reddit codebase (archived
   9 November 2017). https://github.com/reddit-archive/reddit/blob/master/r2/r2/lib/db/_sorts.pyx
2. Glenski, M., and Weninger, T. (2016). Rating effects on social news posts and comments.
   arXiv:1606.06140. https://arxiv.org/abs/1606.06140
3. Stoddard, G. (2015). Popularity dynamics and intrinsic quality in Reddit and Hacker News.
   *Proceedings of ICWSM 2015*. arXiv:1501.07860. https://arxiv.org/abs/1501.07860
4. Lakkaraju, H., McAuley, J., and Leskovec, J. (2013). What's in a name? Understanding the
   interplay between titles, content, and communities in social media. *Proceedings of ICWSM 2013*.
   https://cs.stanford.edu/people/jure/pubs/reddit-icwsm13.pdf
5. Olson, R. S. (2015, January 11). A data-driven guide to creating successful reddit posts, redux.
   https://www.randalolson.com/2015/01/11/a-data-driven-guide-to-creating-successful-reddit-posts-redux/
6. Rogoz, A.-C., Nechita, M., and Ionescu, R. T. (2024). PoPreRo: A new dataset for popularity
   prediction of Romanian Reddit posts. *ICPR 2024*. arXiv:2407.04541.
   https://arxiv.org/abs/2407.04541
7. Olson, R. S. (2015, January 11). Over half of all reddit posts go completely ignored.
   https://www.randalolson.com/2015/01/11/over-half-of-all-reddit-posts-go-completely-ignored/
8. Hessel, J., Lee, L., and Mimno, D. (2017). Cats and captions vs. creators and the clock: Comparing
   multimodal content to context in predicting relative popularity. *Proceedings of WWW 2017*.
   arXiv:1703.01725. https://arxiv.org/abs/1703.01725
9. Efron, B., and Morris, C. (1977). Stein's paradox in statistics. *Scientific American*, 236(5),
   119–127. https://doi.org/10.1038/scientificamerican0577-119
10. Gelman, A., Hill, J., and Yajima, M. (2012). Why we (usually) don't have to worry about multiple
    comparisons. *Journal of Research on Educational Effectiveness*, 5(2), 189–211.
    https://doi.org/10.1080/19345747.2011.618213
11. Pronk, T., Molenaar, D., Wiers, R. W., and Murre, J. M. J. (2022). Methods to split cognitive task
    data for estimating split-half reliability: A comprehensive review and systematic assessment.
    *Psychonomic Bulletin & Review*, 29(1), 44–54. https://doi.org/10.3758/s13423-021-01948-3
12. Phipson, B., and Smyth, G. K. (2010). Permutation p-values should never be zero: Calculating
    exact p-values when permutations are randomly drawn. *Statistical Applications in Genetics and
    Molecular Biology*, 9(1), article 39. arXiv:1603.05766. https://arxiv.org/abs/1603.05766
13. Spasojevic, N., Li, Z., Rao, A., and Bhattacharyya, P. (2015). When-to-post on social networks.
    *Proceedings of KDD 2015*. arXiv:1506.02089. https://arxiv.org/abs/1506.02089
14. Barnett, A. G., van der Pols, J. C., and Dobson, A. J. (2005). Regression to the mean: What it is
    and how to deal with it. *International Journal of Epidemiology*, 34(1), 215–220.
    https://doi.org/10.1093/ije/dyh299
15. Hyndman, R. J., and Athanasopoulos, G. (2021). *Forecasting: Principles and Practice* (3rd ed.),
    sections 5.8 and 5.10. OTexts. https://otexts.com/fpp3/
16. Postpone. Help center pages on the subreddit analytics heatmap. https://www.postpone.app/
17. Reddit Timer (dcwds/reddit-timer), README. https://github.com/dcwds/reddit-timer
