# How Tidewatch finds the best time to post on Reddit

*Methodology paper, 30 November 2026. Numbered citations refer to the reference list at the end. The
longer source review, with pinpoint locations and the sources that could not be verified, is in
[`research/posting-time-sources.md`](research/posting-time-sources.md).*

## Abstract

Tidewatch recommends hours of the week to post in a subreddit. It combines when the community is
active with how well posts published at each hour did. Performance is measured as each post's
percentile rank, averaged per hour, smoothed and pooled across days, and it only influences the
recommendation as far as a split-half reliability check clears a permutation-based noise bar for that
subreddit. A time-based holdout test on 12 subreddits shows the recommended hours pick posts that beat
54% of later posts, against 50% for random hours: a modest but clearly non-random edge. No alternative
tried, including counting where top posts were created (the approach other tools describe), did
reliably better. The main practical findings agree with the published research: the hour of day
carries most of the signal, the day of the week very little, and timing matters less than content.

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

**Window.** The last 28 days for busy subreddits, up to 90 days for quiet ones, aiming at about 1,800
posts. Very busy subreddits are sampled: one page of posts before each of 84 moments, two hours apart,
rotated across four weeks.

**Audience signal.** Comment timestamps over the same window, read in 12 time lanes. Each hour of the
week is divided by how many times it occurs in the period read (its exposure), so a window with two
Tuesdays and one Wednesday does not make Tuesday look busier.

**Exclusions.** AutoModerator posts (scheduled, so they describe the moderators' habits) and posts
under 48 hours old.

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

**Split-half reliability.** Posts are split into two halves by calendar day (day number modulo 4,
three different pairings: days {0,1} against {2,3}, {0,2} against {1,3} and {0,3} against {1,2}).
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
permutation test for each sample instead: the posts' ranks are shuffled between posts 19 times,
keeping each post's time, and the whole reliability check, including smoothing and pooling, is
repeated on each shuffle. The highest of the 19 shuffled values becomes that sample's noise bar,
floored at 0.25. Seen as an exact permutation test [12], a real value above all 19 shuffles
corresponds to a one-sided p-value of at most 1/20 = 0.05. Shuffles use a pseudo-random generator
seeded by the number of posts, so the same posts always get the same answer.

The trust placed in the performance pattern is how far reliability clears the bar, scaled to 0 to 1:
`trust = clamp((reliability − bar) / (1 − bar), 0, 1)`.

Across the nine trans-creator subreddits in the November 2026 snapshots (upvotes, Madrid time), the
bar ranged from 0.30 to 0.46 for the seven with more than 1,000 scored posts, and reached 0.59 and
0.62 for r/transandchubby (about 590 posts) and r/tspee (about 250 posts). Their reliability, 0.35 and 0.31, is below those bars, so their
apparent best hours are treated as noise and their recommendations follow audience activity. Under
the earlier fixed threshold of 0.25 both would have been rated as having a pattern. For comparison,
r/GoneWildTrans scored 0.81 against a bar of 0.38, and r/dickgirls 0.95 against 0.39.

### 3.4 The best-time score

The best-time score blends two signals, each rescaled to 0 to 1 over the week:

- **Audience:** exposure-normalized comments per hour (posts per hour for sampled subreddits).
- **Performance:** the pooled rank grid from 3.2.

Performance gets weight `0.6 × trust`, so it counts for nothing when it looks like noise and for at
most 60% when it is perfectly consistent. The blend is rescaled so the best hour of the week scores
100. With fewer than 15 scored posts, performance is left out.

The audience term is the least supported part of the score, and it is presented as a heuristic. The
evidence on audience activity is mixed. Per-post success does not peak at peak activity on Reddit
[4, 5]. On the other hand, a study of personalized posting schedules on Twitter and Facebook found
that schedules built from when a user's audience is active, weighted for competing posts, gave
reaction gains of up to 17% on Facebook and 4% on Twitter over global baselines [13]. In Tidewatch's
own backtest (section 4) audience activity alone beat random hours but was the weakest of the signals
tried. The audience term is kept because it gives a sensible default when a subreddit's performance
pattern cannot be told apart from noise: posting when people are around is unlikely to hurt, and it is
the only signal available for small communities.

### 3.5 Planning a week

The planner hands out each subreddit's slots best first, using each subreddit's score relative to its
own best hour, with two constraints: at most one post per subreddit per day (most subreddits limit
posting frequency) and no two subreddits in the same hour.

## 4. Evaluation

### 4.1 Design

The question that matters to a user is predictive: if I post in the recommended hours from now on,
will my posts do better? In-sample scores cannot answer it. Picking the top 18 of 168 noisy hour
estimates selects partly on noise, and regression to the mean grows with measurement error and is
strongest when follow-up is limited to cases selected for an extreme first measurement [14]. The best
hours' displayed scores will therefore tend to overstate how they do next time.

The evaluation uses an out-of-time holdout, the standard design for forecasts, in which "no future
observations can be used in constructing the forecast" [15]. For each saved subreddit snapshot, posts
are ordered by time; the oldest 60%, 70% and 80% of the time window train a method and the remaining
newest posts test it, a small version of evaluation on a rolling forecasting origin [15]. Training
uses only comments from the training period.

**Metric.** Among the test posts, each post's percentile rank (within the test set) is computed. A
method's result is the mean rank of test posts published in its 18 best hours of the week (about 11%
of the week). Random hours average 0.5.

**Noise level.** 400 random sets of 18 hours per case give the spread of the average under chance.

**Comparison.** Methods are compared in pairs on the same subreddit and split; differences are
averaged per subreddit first (so the three splits of one subreddit are not counted as independent)
and tested with a paired t statistic across subreddits.

The script is [`scripts/backtest-best-times.mjs`](../scripts/backtest-best-times.mjs):

```sh
node scripts/backtest-best-times.mjs site/data/reddit --metric upvotes --top 18
```

### 4.2 Results (November 2026, 12 subreddits, 36 splits)

| Method | Upvotes | Times noise above random | Comments |
| --- | --- | --- | --- |
| Random hours | 0.501 | — | 0.501 |
| **Tidewatch best-time score** | **0.539** | 4.5 | 0.533 |
| How posts did only | 0.552 | 6.1 | 0.545 |
| Where top 10% of posts were created | 0.549 | 5.8 | 0.539 |
| Audience activity only | 0.527 | 3.1 | 0.529 |

The permutation noise bar (3.3) left the result unchanged within noise: the same score with a fixed
0.25 threshold reached 0.541 (upvotes) and 0.532 (comments).

Further variants tested in development, all within noise of the current score (paired t between
−1.4 and 1.4 across 12 subreddits, where about 2.2 would be needed): performance weight capped at 0.8
or 1.0, pooling with 16 or 32 pseudo-posts, a 1 to 4 hour lead on audience activity, and hour of day
only (ignoring the day of the week).

### 4.3 Interpretation

- **The signal is real but modest.** Posting in the recommended hours shifts a post from the 50th to
  about the 54th percentile on average. This is in line with the literature: content features predict
  popularity better than timing [8], and some communities show no hour effect at all [6].
- **No method is clearly best.** The differences between reasonable methods are smaller than the
  noise with 12 subreddits, so the score was left unchanged rather than tuned to this sample.
  Performance alone scored highest; the audience term costs a little in large subreddits and is kept
  for the small ones, where performance is often indistinguishable from noise (3.3, 3.4).
- **Audience activity alone is the weakest signal,** consistent with the finding that success does not
  peak when a site is busiest [4].
- **Days matter little.** On every weekday, posts beat between 44% and 54% of others on average in the
  subreddits studied, and the day picks of both Tidewatch and other tools move from week to week while
  the hours stay put. Day-specific "number one" slots should be read as a time of day.

## 5. Comparison with other tools

Postpone's public help pages describe its heatmap as showing when a subreddit's users are most active
and engaged but do not say how cells are computed [16]. Reddit Timer describes "fetching the top 500
posts from a subreddit" and placing them in a weekday-by-hour heatmap by creation time [17]. Counting
where top posts were created mixes success with posting volume, because hours with more posts produce
more top posts at the same success rate; the "where top 10% of posts were created" variant above is
the closest equivalent and landed within noise of Tidewatch's score.

On the subreddits compared (r/transbbws, r/ThiccTransWomen, r/GoneWildTrans, r/VenusTrans), Tidewatch
and Postpone agree on the band of hours (for example 9 to 11 pm Madrid time for r/GoneWildTrans and
r/transbbws, 5 to 8 pm for r/VenusTrans) and differ mainly on which day is ranked first, which the
evaluation suggests is mostly noise.

## 6. Limitations

- **Observational data.** Hours look good partly because good posters choose them.
- **Small evaluation sample.** With 12 subreddits, differences under about 0.02 cannot be resolved.
- **Score timing.** Scores are the archive's second reading at about 36 hours; posts that keep rising
  later are undercounted, and removed posts may be missing.
- **Ranking may have changed.** The hot formula in section 1 is from Reddit's open-source code, which
  was archived in 2017 [1]. What Reddit runs today, including personalized feeds, is not public, so
  the competition argument rests on that code and on older field studies [2, 3, 4].
- **Audience signal.** Comment activity measures the commenting audience, not lurkers who only vote.
  Sampled subreddits estimate activity from post counts rather than comments. The audience term is a
  heuristic (3.4).
- **Average, not tail.** Tidewatch optimizes the average rank of an hour's posts. Measures of the top
  tail, such as the share of posts over 100 points [5], can rank hours differently when an hour
  produces both more flops and more hits.
- **Fixed settings.** The pooling strength (3.2) and the three day splits (3.3) are fixed rather than
  estimated or resampled many times.
- **No community-specific literature.** No published study of posting time in NSFW or very small
  communities was found; the backtest is the only evidence for them.
- **Seasons.** Time-of-day effects can shift with seasons and daylight saving changes in the
  audience's country.

## 7. Reproducibility

All code is MIT-licensed in this repository. The scoring is in
[`site/js/analysis.js`](../site/js/analysis.js) with unit tests in `tests/`; the daily snapshots used
for evaluation are published with the site under `data/reddit/`.

## 8. Future work

1. Estimate the pooling strength from the between-hour spread instead of fixing it (3.2).
2. Use many random day splits for the reliability check, if it stays fast enough in the browser (3.3).
3. Break the backtest down by subreddit size, to test whether the audience term helps small
   communities as intended (3.4).
4. Re-read a sample of posts at 36 hours and again after 7 days, to measure how much of a final score
   arrives by the time Tidewatch reads it.
5. Report a tail measure (chance of a top-10% post) next to the average rank, for users who want a
   chance at a hit rather than a typical result.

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
