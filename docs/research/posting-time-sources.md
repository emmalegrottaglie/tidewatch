# Posting time on Reddit: evidence and methods

Source review for the Tidewatch methodology paper. Compiled 30 November 2026.

**Later research notes (17 December 2026):** [`reddit-posting-times.md`](reddit-posting-times.md)
adds two 2026 vendor studies (KissMyPost; Syften) and their implications;
[`trans-sex-worker-online-strategies.md`](trans-sex-worker-online-strategies.md) covers
moderation, privacy and safety evidence for trans sex worker communities;
[`nsfw-social-media-posting-times.md`](nsfw-social-media-posting-times.md) (18 December 2026)
collects external NSFW and Fansly posting-time evidence, which remains adjacent viewer-traffic,
platform-mechanics and practitioner material rather than a direct posting-time study;
[`README.md`](README.md) indexes the research folder. The gap below on NSFW and very small
communities stands.

## How this file was made

Every source listed in sections A to C was opened and read for this review (the URL given is the copy that was read). Where only a search-engine summary or a secondary write-up could be reached, the source is listed in section D instead and is not used as evidence.

Quotations are kept short (under 15 words) and limited to one or two per source, to stay within fair-use limits. Each entry also gives a pinpoint location (section, table, figure) so the claim can be checked against the original. Everything else in an entry is a paraphrase. Vendor and marketing content is labelled as such and is not treated as evidence of fact.

**Second check.** The main session then re-opened the sources the methodology paper relies on and confirmed each cited figure and quote against the original: A1, A2, A3, A4, A5, A6, A8, A10, A13, B2 (Gelman, Hill and Yajima, through the arXiv abstract and Crossref; Efron and Morris through Crossref only), B3 (Pronk et al.), B4, B5, B6 (Barnett et al., through the Europe PMC abstract) and C1. Eisinga et al. (B3) could not be re-opened (the publisher site refused the connection) and is not cited in the paper. The remaining entries rest on this review alone.

The description of Tidewatch below follows the current code in `site/js/analysis.js` (functions `percentileRanks`, `pooledGrid`, `scoreSlots`, `trustOf`, `bestTimes`).

## Summary

**What the evidence supports**

- Posting time is associated with success on Reddit, and the pattern differs between communities. Lakkaraju, McAuley and Leskovec (2013) model time of day as one of several community-level factors. Olson (2015) found the share of posts scoring over 100 roughly doubles between the worst and best hour.
- The busiest hours are not the best hours per post. Lakkaraju et al. found peak success away from the site's peak activity. Olson found weekends, which have fewer submissions, had a larger share of successful posts. Two Hacker News analyses (Woolf 2014, chanind 2019) and the Lakkaraju paper all name the same trade-off: more readers, but also more competing posts.
- Early votes matter a great deal, which is why timing can matter at all. Reddit's open-sourced "hot" formula adds a log of net score to submission time, so one order of magnitude of score is worth 12.5 hours of recency. A randomized experiment (Glenski and Weninger 2017) found a single early upvote raised posts' final scores by about 11% on average. Stoddard (2015) found early ranking position strongly shaped final popularity on Hacker News.
- Timing effects are modest next to content, community and luck. Content features beat time features in Hessel, Lee and Mimno (2017). Woolf (2014) found submission time essentially uncorrelated with viral Hacker News posts. A Romanian Reddit dataset (Rogoz et al. 2024) showed no hour-of-day effect. Gilbert (2013) is widely reported to have found most popular /r/pics images failed on their first submission, though the primary paper could not be opened (section D).
- Normalising for competition is standard in careful work. Lakkaraju et al. divide by the community's average popularity at that hour. Olson and chanind use the share of successful posts per hour rather than raw counts. Tidewatch's per-post percentile ranks, averaged per hour, belong to the same family.
- The statistical building blocks Tidewatch uses are standard and well documented: rank transforms for skewed data, partial pooling of small-group means, split-half reliability with the Spearman-Brown step-up, permutation null distributions, and out-of-time holdout evaluation.

**What the evidence does not support**

- No source found here gives one best time that holds across subreddits. Several sources (Spasojevic et al. 2015, Sprout Social, Later, Hootsuite) say recommendations need to be specific to an audience.
- No peer-reviewed study found here measures hour-of-week effects per subreddit with an out-of-time test, which is what Tidewatch's backtest does. The backtest is therefore closer to new evidence than to a replication.
- Nothing found here addresses NSFW or very small communities specifically. The one paper with an NSFW flag (Barnes et al. 2021) reports no result for it. The separate 18 December 2026 review [`nsfw-social-media-posting-times.md`](nsfw-social-media-posting-times.md) adds adjacent adult-platform traffic, Fansly mechanics and practitioner claims, but still no direct NSFW posting-time study.
- Reddit's current ranking code is not public. The `_hot` function is from the open-source codebase archived in November 2017. Reddit has since moved home feeds to personalised sorts, but that history could only be checked through secondary sources (section D).

**Tensions with Tidewatch's approach**

- Tidewatch blends audience activity (comments per hour) into its best-time score, and when post performance is not reliable the score follows audience activity entirely. Several sources found that per-post success does not peak at peak activity (Lakkaraju et al. 2013; Olson 2015; chanind 2019). Others found quiet periods slow early vote accrual (Szabo and Huberman 2010) or weight audience activity directly (Spasojevic et al. 2015). The evidence is mixed rather than against the blend, but the audience term is the least supported part of the score as a predictor of per-post success.
- Tidewatch's shrinkage uses fixed pseudo-counts (8 and 3), not a between-slot variance estimated from the data. Gelman, Hill and Yajima (2012) and Efron and Morris (1977) both derive the amount of shrinkage from the data. The fixed choice is a practical simplification, so "empirical-Bayes style" is a fairer label than "empirical Bayes".
- Tidewatch averages three fixed split-halves. The split-half literature recommends thousands of random splits (Parsons et al. 2019, as cited by Pronk et al.). Tidewatch's separate permutation test partly makes up for this, since it calibrates the reliability statistic against chance.

## A. Posting time on Reddit and comparable platforms

### A1. Reddit's open-sourced "hot" ranking function

- **Source:** reddit Inc., `r2/r2/lib/db/_sorts.pyx` in the archived open-source reddit codebase. Read at https://raw.githubusercontent.com/reddit-archive/reddit/master/r2/r2/lib/db/_sorts.pyx. Repository status read at https://github.com/reddit-archive/reddit.
- **Type:** Primary source (production code as released), CPAL licence, copyright 2006–2015 reddit Inc.
- **Content:** The function, as published:

  ```python
  cpdef double _hot(long ups, long downs, double date):
      """The hot formula. Should match the equivalent function in postgres."""
      s = score(ups, downs)
      order = log10(max(abs(s), 1))
      if s > 0:
          sign = 1
      elif s < 0:
          sign = -1
      else:
          sign = 0
      seconds = date - 1134028003
      return round(sign * order + seconds / 45000, 7)
  ```

- **What follows from the formula (derived here, not stated in the source):** Rank depends on log10 of net score plus submission time in units of 45,000 seconds (12.5 hours). A post submitted 12.5 hours later needs one tenth of the net score to tie. The first 10 net votes count as much as the next 90. Older posts never lose score; they are overtaken by newer ones. So a post's visibility in a subreddit's hot listing depends on how fast it gains votes compared with the other posts from roughly the same day. That is a competition effect, and it is why both audience size and posting volume at the time of submission matter.
- **Limitations:** The README says the repository is archived and "will not receive any updates". The GitHub banner gives the archive date as 9 November 2017. What Reddit runs today is not public. Stoddard (A5) writes the same formula in minutes (age divided by 750 minutes, which is 12.5 hours), so the 2014 data he collected agrees with this code.

### A2. Lakkaraju, McAuley and Leskovec (2013), "What's in a name?"

- **Source:** ICWSM 2013. Read at https://cs.stanford.edu/people/jure/pubs/reddit-icwsm13.pdf (also checked by the main session).
- **Dataset:** 132,307 image submissions, of which 16,736 are unique images, each submitted 7.9 times on average. Resubmissions go back to 2008 and cover 867 communities. The data includes about 250 million ratings (Data section).
- **Success measure:** Net score (upvotes minus downvotes), normalised by the average popularity of submissions to that community in that one-hour interval (Community model section).
- **Time zone:** UTC (Figure 2).
- **Finding:** Time of day is one of the factors in their community model, alongside community choice and resubmission decay. Busier communities and hours bring more attention but "also face more competition" (Community model section). Popularity follows a daily cycle, but "the peak does not occur when the website is most active (around 8pm UTC)" (Community model section, Figure 2).
- **Limitations:** Images only, and only content that was submitted many times. Timing is modelled as a nuisance to normalise away, not estimated per community with uncertainty. The data predates Reddit's later ranking and feed changes.

### A3. Olson (2015), "A data-driven guide to creating successful reddit posts, redux"

- **Source:** Blog post with stated method, not peer-reviewed. Read at https://www.randalolson.com/2015/01/11/a-data-driven-guide-to-creating-successful-reddit-posts-redux/ (also checked by the main session).
- **Dataset:** About 550,000 posts from August 2014, restricted to subreddits with at least 10,000 posts.
- **Success measure:** Share of posts scoring over 100, computed per hour and per day. Because it is a share of each slot's own posts, it accounts for how many posts compete in each slot.
- **Time zone:** US Eastern.
- **Finding:** "Posts submitted around 9am EST tend to see the most success" (the best hour is around 5% of posts over 100; midnight EST is worst at around 2.5%). Weekends had a larger fraction of successful posts, which the author puts down to fewer submissions and so less competition.
- **Limitations:** One month, pooled across subreddits, no uncertainty intervals, no out-of-sample test. The over-100 threshold only looks at the top tail. NSFW subreddits were not the focus.

### A4. Olson (2015), "Over half of all reddit posts go completely ignored"

- **Source:** Blog post with stated method, not peer-reviewed. Read at https://www.randalolson.com/2015/01/11/over-half-of-all-reddit-posts-go-completely-ignored/.
- **Dataset:** Every post submitted to Reddit in August 2014. A follow-up by another analyst extends this back to 2008.
- **Finding:** "roughly 52% of all reddit posts went ignored in our sample" (a score of 1 or less). The share was 75% or more in 2008–2010. The post reports, second-hand, that Gilbert (2013) found about 52% of popular /r/pics links were ignored on first submission.
- **Relevance:** Outcomes are heavily skewed with a large mass at the minimum, which is why Tidewatch ranks posts instead of averaging raw scores and splits ties. Many posts fail whatever their timing, so per-slot averages are noisy.
- **Limitations:** No time-of-day analysis. The Gilbert figure here is second-hand (see D).

### A5. Stoddard (2015), "Popularity dynamics and intrinsic quality in Reddit and Hacker News"

- **Source:** ICWSM 2015; arXiv version titled "Popularity and Quality in Social News Aggregators". Read at https://arxiv.org/pdf/1501.07860.
- **Dataset:** Scraped every 10 minutes from 26 May to 6 June 2014. For Reddit, the top 500 hot-ranked posts in several default subreddits. For Hacker News, the top and new rankings (Data collection section).
- **Success measure:** Votes received, modelled with a Poisson regression that includes article quality, position bias, time decay and score effects.
- **Findings:** Hacker News articles that first entered the ranking with exactly 3 upvotes within 30 minutes of submission were compared. Those that happened to land on the first page got 57 more upvotes on average than those first seen on later pages, after controls for time and day of submission. Their starting page depended on the scores and ages of the other articles (section 4). The author concludes that "early voting has a huge influence on eventual popularity" (Conclusion). He also finds popularity reflects quality more strongly than expected, among articles that got reasonable attention.
- **Relevance:** This is direct evidence that a post's early position, which depends on what else was posted around the same time, affects its final score. That is the competition mechanism behind time-of-day effects.
- **Limitations:** Two weeks of data, default subreddits only. The quality estimates exclude many articles that dropped out of the rankings too fast. Reddit's vote fuzzing required heavy transformation of the data (Appendix).

### A6. Glenski and Weninger (2017), "Rating effects on social news posts and comments"

- **Source:** arXiv 1606.06140 (listed as accepted to ACM TIST). Read at https://ar5iv.labs.arxiv.org/html/1606.06140.
- **Design:** Randomized field experiment, 1 September 2013 to 31 January 2014. The newest posts and comments got one upvote, one downvote or nothing, after a random delay of 0 to 60 minutes. Final scores were re-sampled 4 days later. 93,019 posts and 96,486 comments, analysed in the 8 to 9 most frequent subreddits.
- **Findings:** An up-treatment raised posts' final score by 11.02% on average and made scores of 2,000 or more 24.6% more likely. A down-treatment lowered posts by 5.15% and comments by 37.4%. For posts, the delay within the first hour generally made no significant difference. For comments, effects faded with delay: "timely voting on a comment is more important than timely voting on a post".
- **Relevance:** This is causal evidence that early votes are amplified (herding plus ranking visibility). It supports the idea that the audience present in the first hour matters, but it does not measure time of day directly.
- **Limitations:** One vote per item, 2013–2014 interface. The 4-day re-sampling window is longer than Tidewatch's roughly 36 hours.

### A7. Glenski, Pennycuff and Weninger (2017), "Consumers and curators: browsing and voting patterns on Reddit"

- **Source:** arXiv 1703.05267. Read at https://arxiv.org/abs/1703.05267 (abstract).
- **Dataset:** One year of browsing logs from 309 users.
- **Finding:** "73% of posts were rated (ie, upvoted or downvoted) without first viewing the content". Most users do not read what they vote on.
- **Relevance:** Votes partly reflect the title, position and existing score rather than content. This fits the large role of exposure and timing.
- **Limitations:** A small, self-selected sample of users who installed a browser extension. Only the abstract was read.

### A8. Hessel, Lee and Mimno (2017), "Cats and captions vs. creators and the clock"

- **Source:** WWW 2017 (arXiv 1703.01725). Read at https://ar5iv.labs.arxiv.org/html/1703.01725.
- **Dataset:** Imgur-hosted submissions, 2007 to early 2014, in six image subreddits: pics (2.47M), aww (954K), cats, MakeupAddiction, FoodPorn and RedditLaqueristas (Table 1). From these, 8K to 44K pairs per subreddit were sampled for ranking (Table 2).
- **Success measure:** Which post of a same-community pair submitted within 30 seconds of each other scored higher.
- **Findings:** "Raw post scores are influenced by timing factors in complex and difficult-to-measure ways". The paper's examples are a spike in aww's average score for 9AM submissions and a large gap between mean scores for 6AM and 7AM submissions (the figures are garbled in the HTML rendering, apparently about 64 against 93). The authors reject dividing by the hourly mean because a stable within-hour mean is hard to estimate, the score distribution is skewed by rich-get-richer effects, and an hour can be too coarse for some subreddits. Content features (image and text) beat author and time features in five of six communities (Tables 4 and 5).
- **Relevance:** The hourly mean is unstable and skewed. That supports Tidewatch's use of ranks over raw means, and its pooling of sparse hours.
- **Limitations:** The pairing is designed to remove timing. The near-chance accuracy of the time classifier (about 50% on aww) is therefore expected, and does not show that timing is unimportant. Image subreddits only.

### A9. Weissburg, Kumar and Dhillon (2022), "Judging a book by its cover"

- **Source:** ICWSM 2022 (arXiv 2112.12191). Read at https://ar5iv.labs.arxiv.org/html/2112.12191.
- **Dataset:** 2017 Pushshift submissions from 16 subreddits, paired within the same subreddit and a 30-minute window.
- **Finding:** The title has a measurable marginal effect on popularity, strongest in text and link subreddits and weaker in image subreddits. Time is controlled for by design, not estimated.
- **Relevance:** Like A8, careful Reddit popularity studies treat posting time as a confounder to hold fixed. This is indirect support that timing affects scores, but the paper gives no estimate of how much.
- **Limitations:** No timing estimate.

### A10. Rogoz, Nechita and Ionescu (2024), "PoPreRo"

- **Source:** arXiv 2407.04541 (accepted at ICPR 2024). Read at https://arxiv.org/html/2407.04541.
- **Dataset:** 28,107 posts from five Romanian subreddits (Romania, Bucureşti, Cluj, Iaşi, Timişoara). Collection years not stated.
- **Success measure:** Popular if total votes are above the median (15).
- **Finding:** Across 4-hour blocks, "we observe a consistent trend across all time intervals for both popular and unpopular posts" (section 2.2, Table 2, Figure 1). The authors conclude the hour of submission does not significantly influence popularity in this dataset.
- **Relevance:** A counterexample. In smaller, single-time-zone communities the hour effect can be negligible, which is the situation where Tidewatch's reliability gate should hand weight away from performance.
- **Limitations:** Coarse 4-hour bins, a binary median split, a descriptive check only.

### A11. Barnes et al. (2021), "Dank or not? Analyzing and predicting the popularity of memes on Reddit"

- **Source:** arXiv 2011.14326 (related DOI 10.1007/s41109-021-00358-7). Read at https://arxiv.org/html/2011.14326.
- **Dataset:** 129,326 posts (80,362 after cleaning) from five meme subreddits, 17–23 March 2020.
- **Success measure:** Upvotes divided by subscriber count. "Dank" means the top 5%.
- **Time zone:** US Central, 4-hour blocks.
- **Finding:** Posts made from midnight to noon Central time had a higher chance of great attention. Night posts are "more exposed to extreme events", meaning both very low and very high attention. An NSFW flag was included but no result for it is reported.
- **Relevance:** Timing may change the spread of outcomes, not only the average. A rank-mean per hour (Tidewatch) and a top-tail share (Olson, Reddit Timer) can therefore disagree.
- **Limitations:** One week at the start of COVID-19 lockdowns, which the authors say may not generalise. Low precision. The time after posting at which scores were measured is not stated.

### A12. Szabo and Huberman (2010), "Predicting the popularity of online content" (Digg and YouTube)

- **Source:** arXiv 0811.0405 (2008); later in Communications of the ACM (2010). Read at https://ar5iv.labs.arxiv.org/html/0811.0405.
- **Dataset:** Digg, 1 July to 18 December 2007: about 60 million diggs from 850,000 users, and 1,321,903 submissions, 7.1% of which were promoted. Also 7,146 YouTube videos.
- **Findings:** Digg activity varies across the day by up to threefold, and weekdays are about 50% more active than weekends. The authors measure time in "digg hours" (5,478 diggs each) instead of wall-clock time to remove the daily cycle. They note that "stories submitted at less active periods of the day will accrue less diggs" in the first hours (section 3). Early popularity predicts later popularity.
- **Relevance:** On a ranking-by-votes site, the audience active right after posting sets the early vote rate. This supports an audience-activity component, though the authors frame it as a measurement problem rather than a recommendation.
- **Limitations:** A different platform and era. Digg's promotion mechanism differs from Reddit's hot sort.

### A13. Spasojevic, Li, Rao and Bhattacharyya (2015), "When-to-post on social networks"

- **Source:** arXiv 1506.02089; DOI 10.1145/2783258.2788584 (KDD 2015). Read at https://ar5iv.arxiv.org/html/1506.02089.
- **Dataset:** Twitter and Facebook. Released data covers more than 144 million posts and 1.1 billion reactions (October 2014 to February 2015). The evaluation used about 0.5 million users and over 25 million messages over a 56-day period.
- **Success measure:** Reactions within 24 hours (Twitter replies and retweets; Facebook comments), expressed as "reaction gain" against the user's average.
- **Findings:** Personalised schedules built from the user's audience activity, weighted for how many competing posts that audience sees, beat global baselines. The paper reports reaction gains above 17% (Facebook) and 4% (Twitter) in the top bucket. It argues "any recommendations for posting times need to be personalized to be effective".
- **Relevance:** This is the strongest published support for an audience-activity signal, and it explicitly discounts audience activity by competing volume. The gains are modest.
- **Limitations:** Follower-graph platforms, not community feeds. The authors work for a vendor (Klout/Lithium). The paper describes its sample sizes inconsistently between sections.

### A14. Woolf (minimaxir) (2014), "A statistical analysis of all Hacker News submissions"

- **Source:** Blog post with stated method. Read at https://minimaxir.com/2014/02/hacking-hacker-news/.
- **Dataset:** 1,265,114 Hacker News submissions via the Algolia HN API (about 2007–2014).
- **Success measure:** Points; viral means more than 100.
- **Finding:** "the submission times of posts are uncorrelated with the number of viral posts". Submission volume peaks around 12 PM EST. The author describes the trade-off as heavy competition at peak versus no competition but a harder front page at weekends. He notes that the proportion of viral posts would be a better measure than counts, which he did not compute.
- **Limitations:** Counts, not rates. Descriptive only.

### A15. chanind (2019), "Best time to submit to Hacker News"

- **Source:** Blog post with stated method and published scripts. Read at https://chanind.github.io/2019/05/07/best-time-to-submit-to-hacker-news.html. No verbatim quote was extracted; the summary below is a paraphrase.
- **Dataset:** BigQuery public HN dataset, stories since 1 January 2018 (to about May 2019).
- **Success measure:** Front-page proxy of score above 50, taken as a share of all posts in each UTC hour-of-week.
- **Finding:** Weekends and low-activity hours had the highest share. Sunday 6am UTC was about 2.5 times Wednesday 9am UTC. The author notes this reverses a 2017 article that recommended peak times. He also notes that front-page posts at quiet times probably get fewer views.
- **Relevance:** Once competition is normalised, the busiest hours stop looking best. This matches Lakkaraju et al. and Olson.
- **Limitations:** Score is used as a proxy for front-page rank. No uncertainty estimate.

### A16. How the sources relate on competition versus audience

- **Agreement:** Lakkaraju et al. (A2), Olson (A3), Woolf (A14) and chanind (A15) all state or show that busier times bring both more readers and more competing posts. When success is measured as a per-post rate (Olson, chanind), quieter periods (weekends, off-peak) do at least as well as peak periods. Lakkaraju et al. found peak popularity away from peak activity.
- **Disagreement:** Szabo and Huberman (A12) and Spasojevic et al. (A13) point the other way for early engagement: quiet periods mean slower early votes or fewer reactions. Woolf (A14) found no timing correlation at all, and Rogoz et al. (A10) found no hour effect. The disagreement is partly about metrics: raw counts versus per-post rates, top-tail shares versus averages, and platform.
- **Bearing on Tidewatch:** Tidewatch's performance grid is a per-post rate (mean percentile rank per slot), so it already accounts for competition in the way Olson and chanind do. The audience-activity term does not, and on the evidence above it should be presented as a heuristic rather than as a predictor of per-post success. (Later note: Tidewatch's own same-poster backtest found that in creator subreddits the audience term is what gave posters a better result; see methodology paper sections 3.4 and 4.)

## B. Methods

### B1. Percentile (rank) transform for skewed scores

- **Tidewatch:** Each post gets (number of posts it beat + half the number it tied) / (n − 1), so ranks lie in [0, 1] and average 0.5 (`percentileRanks`). Since this review was written, ranks in a community are also measured against each author's own average rank (`withinAuthor`), because a few regulars posting at fixed hours made plain per-hour averages look like strong hour effects; see section 3.1 of the methodology paper.
- **Derryberry, Schou and Conover (2010)**, "Teaching rank-based tests by emphasizing structural similarities to corresponding parametric tests", *Journal of Statistics Education* 18(1). Read at https://jse.amstat.org/v18n1/derryberry.pdf. The paper revisits Conover and Iman's (1981) rank-transform approach: replace values by ranks, with tied observations sharing an average rank, then apply the usual parametric procedure. It argues rank methods suit skewed data and data with outliers, because "outliers have the same rank as any other large observation" (Introduction). This supports using ranks so that one viral post cannot dominate an hour's average.
- **SciPy documentation, `scipy.stats.percentileofscore`.** Read at https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.percentileofscore.html. It defines the `kind='mean'` percentile as "The average of the "weak" and "strict" scores, often used in testing". Tidewatch's half-credit for ties is the same convention, with the post itself left out of the denominator.
- **Supporting context:** Hessel et al. (A8) and Olson (A4) document the skew and the mass of near-zero scores in Reddit data.
- **Limitation:** Ranking throws away magnitude beyond order. A slot that produces a few very large hits but mostly flops can look average (see A11). The original Conover and Iman (1981) paper could not be opened (section D).

### B2. Partial pooling and shrinkage of small-group means

- **Tidewatch:** Each of the 168 slot means is shrunk toward its hour-of-day mean with weight equal to 8 pseudo-posts. The hour-of-day mean is itself shrunk toward 0.5 with 3 pseudo-posts. Counts and sums are first smoothed over neighbouring hours with a [1, 2, 1]/4 ring (`pooledGrid`). This is the posterior mean under a normal prior whose weight equals a fixed number of observations. The weights are set by hand, not estimated.
- **Efron and Morris (1977)**, "Stein's paradox in statistics", *Scientific American* (the copy read was a mirror at https://www.gwern.net/doc/statistics/bayes/1977-efron.pdf). The article explains shrinking each player's early-season batting average toward the grand average of 18 players. Shrinkage beat the raw averages for 16 of 18 players: total squared error was .022 against .077, so "Stein's method is 3.5 times as accurate". The shrinking factor is estimated from how spread out the averages are.
- **Gelman, Hill and Yajima (2012)**, "Why we (usually) don't have to worry about multiple comparisons", *Journal of Research on Educational Effectiveness* 5:189–211. Read at https://sites.stat.columbia.edu/gelman/research/published/multiple2f.pdf. "Multilevel models perform partial pooling (shifting estimates toward each other)" (Abstract). Estimates with more uncertainty are pulled further toward the overall estimate, and the amount of pooling depends on the estimated group-level variance (section 3, "The intuition" and "The algebra").
- **Fit with Tidewatch:** The structure (slot → hour-of-day → 50%) is a standard two-level partial-pooling scheme, and pooling toward the same hour on other days is a reasonable group-level model for communities with daily rhythms (A2, A12). The difference is that both sources derive the shrinkage from the data's between-group variance. Tidewatch fixes it at 8 and 3 pseudo-posts. Estimating the between-slot variance (for example by method of moments on the split halves) would make it empirical Bayes in the strict sense.

### B3. Split-half reliability and the Spearman-Brown step-up

- **Tidewatch:** Posts are split by calendar day number mod 4 into three interleaved halvings ({0,1}|{2,3}, {0,2}|{1,3}, {0,3}|{1,2}). Each half's pooled grid is computed and the two are correlated (Pearson, over 168 slots). The three correlations are averaged, stepped up with 2r/(1+r), and floored at 0 (`scoreSlots`).
- **Eisinga, te Grotenhuis and Pelzer (2013)**, "The reliability of a two-item scale: Pearson, Cronbach, or Spearman-Brown?", *International Journal of Public Health* 58:637–642. Read at https://www.ssph-journal.org/journals/international-journal-of-public-health/articles/10.1007/s00038-012-0416-3/full (PDF). The correlation between two halves estimates the reliability of one half, and the Spearman-Brown formula converts it to the reliability of the full measure ("Reliability estimates"). The "Brown formula assumes that the split-halves are parallel measures". If they are not, it can under- or overestimate reliability (Table 1, congeneric examples).
- **Pronk et al. (2021)**, "Methods to split cognitive task data for estimating split-half reliability: a comprehensive review and systematic assessment", *Psychonomic Bulletin & Review*. Read at https://pmc.ncbi.nlm.nih.gov/articles/PMC8858277/. Findings relevant here:
  - "any single split may yield anomalously high or low reliability estimates, purely by chance".
  - Splitting into first and second halves is confounded with time effects.
  - The authors recommend Monte Carlo (random) splitting and cite Parsons et al. (2019) for at least 5,000 replications.
  - The Spearman-Brown adjustment disproportionately inflates negative correlations.
- **Fit with Tidewatch:** Interleaved day splits avoid the first/second-half time confound that Pronk et al. warn about. Flooring at 0 sidesteps the inflation of negative values. Three splits are far fewer than the thousands recommended, so the reliability estimate itself is noisy. The halves are not strictly parallel either, since weekdays are not balanced across them and post counts differ. That is a reason to read the number as an index checked against chance (B4) rather than as a calibrated reliability coefficient.

### B4. Permutation-based chance level

- **Tidewatch (at the time of this review):** Ranks are shuffled across posts 19 times, keeping each post's slot and day. The reliability statistic is recomputed each time, and the maximum becomes the noise level. (Later note: the test now shuffles each poster's results among that poster's own posts, 99 times, and uses the 95th percentile; see methodology paper section 3.3.) Performance weight is 0.6 × clamp((reliability − bar) / (1 − bar)), where bar = max(0.25, noise level) (`scoreSlots`, `trustOf`). The brief for this review gave the bar as a fixed 0.25; the code raises it to the permutation maximum when that is higher.
- **Phipson and Smyth (2010)**, "Permutation p-values should never be zero", *Statistical Applications in Genetics and Molecular Biology* 9(1), article 39 (arXiv 1603.05766). Read at https://arxiv.org/abs/1603.05766. Estimating a p-value as the plain share of permutations at least as extreme leaves it "understated by about 1/m, where m is the number of permutations". Permutation should be seen as generating an exact discrete null distribution (Abstract).
- **Fit with Tidewatch:** With m = 19, an observed value above every shuffled value corresponds to p ≤ 1/20 = 0.05 under the exact-null view. That matches the code comment's "one-sided 5% permutation test". Because the shuffle runs the whole pipeline, including smoothing and pooling, the null already accounts for any correlation those steps create between the halves.

### B5. Time-based (out-of-time) holdout evaluation

- **Tidewatch:** `scripts/backtest-best-times.mjs` builds the grid on earlier posts and tests whether its top 18 hours pick later posts that beat others more than chance. It already uses three rolling origins (the oldest 60%, 70% and 80% of each snapshot's time window train, the rest tests). At the time of this review it reported about 54% against 50% on plain ranks. That figure was later found to be inflated by regular posters who post at fixed hours; the backtest now scores test posts against their own author's usual result (methodology paper, sections 4 and 9).
- **Hyndman and Athanasopoulos**, *Forecasting: Principles and Practice*, 3rd ed., OTexts. Read at https://otexts.com/fpp3/accuracy.html (section 5.8) and https://otexts.com/fpp3/tscv.html (section 5.10).
  - Section 5.8: accuracy has to be judged on test data not used to fit the model. Residual size is not a reliable guide to true forecast error, and over-fitting is as harmful as missing a real pattern.
  - Section 5.10: in time series cross-validation each test observation is predicted from earlier data only: "Thus, no future observations can be used in constructing the forecast." The book calls this evaluation on a rolling forecasting origin.
- **Fit with Tidewatch:** The backtest follows the out-of-time principle, with three origins inside each snapshot. Origins spread over months would show whether the result holds across seasons. Tashman (2000), the standard review of rolling-origin designs, could not be opened (section D).

### B6. Selection from 168 slots: multiple comparisons and regression to the mean

- **Issue:** Picking the top 18 of 168 noisy slot estimates selects partly on noise. Those slots' in-sample scores will overstate how they do next time.
- **Barnett, van der Pols and Dobson (2005)**, "Regression to the mean: what it is and how to deal with it", *International Journal of Epidemiology* 34(1):215–220. Read at https://academic.oup.com/ije/article/34/1/215/638499. Regression to the mean "becomes more noticeable with increasing measurement error". It is strongest when follow-up is limited to a subgroup selected on an extreme baseline value. Design and analysis methods can reduce it (Abstract).
- **Gelman, Hill and Yajima (2012)** (B2): partial pooling makes comparisons appropriately more conservative. In their simulation, shrinkage cut the share of statistically significant comparisons from 7% (classical) to 0.5%, with better sign accuracy (section 4).
- **Fit with Tidewatch:** Slot-level shrinkage (B2) and the out-of-time backtest (B5) are the two standard responses, and Tidewatch uses both. The out-of-sample figure is the honest effect size (since revised to a same-poster measure; see methodology paper section 9). Displayed in-sample slot scores (for example 65%) will tend to overstate future performance, and the methodology should say so.

## C. Commercial tools as contrast

All entries in this section are vendor or hobby-project descriptions. They are not evidence that the stated times are correct.

### C1. Reddit Timer (open-source hobby project, `dcwds/reddit-timer`)

- Read at https://github.com/dcwds/reddit-timer.
- **Method as described:** "fetching the top 500 posts from a subreddit you provide". The posts are placed in a weekday-by-hour heatmap by creation time.
- **Contrast:** Counting where top posts were created mixes success with posting volume, because hours with more posts produce more top posts even at the same success rate. Woolf (A14) names exactly this weakness. Tidewatch's backtest found this approach within noise of its own. The README gives no time-zone handling, no normalisation and no time window.

### C2. Sprout Social, "Best times to post on social media" (vendor marketing)

- Read at https://sproutsocial.com/insights/best-times-to-post-on-social-media/ (published 31 March 2026).
- **Method as described:** "nearly 2 billion engagements across roughly 307,000 social profiles". Six networks, late November 2025 to late February 2026, local time. Engagement is defined as total interactions in a time frame.
- **Contrast:** The page does not say whether totals are divided by the number of posts sent at each time. No Reddit data. The page advises readers to test against their own account.

### C3. Later, "Best time to post on Instagram" and "The science behind best time to post" (vendor marketing)

- Read at https://later.com/blog/best-time-to-post-on-instagram/ (21 April 2026) and https://later.com/blog/the-science-behind-best-time-to-post-and-how-were-making-it-smarter/ (6 November 2025).
- **Method as described:** Over 6 million Instagram feed posts from January to October 2024, "analyzing engagement rates over time", normalised to the audience's local time. The engagement-rate formula is not given. The in-app feature uses a "weighted model that highlights the best local hours for you to post". It combines the account's past post performance, a 24-hour follower-activity snapshot and platform-wide trends, with global data filling gaps for new accounts. The weights are not disclosed.
- **Contrast:** The structure (own performance blended with audience activity, with a fallback when data is thin) resembles Tidewatch's blend, but the weighting and any reliability check are undisclosed. No Reddit data.

### C4. Hootsuite, "Best time to post on social media" (vendor marketing)

- Read at https://blog.hootsuite.com/best-time-to-post-on-social-media/ (19 November 2025).
- **Method as described:** Over 1 million posts with the agency Critical Truth, "normalized across 118 countries". The headline is that 8 AM on Wednesdays is the overall best time in 2025. The metric is not defined.
- **Contrast:** One global answer, which the page itself qualifies by saying there is no one-size-fits-all time. Reddit is not covered.

## D. Not verified

These were found but could not be read in primary form. They are not used as evidence above.

- **Gilbert (2013), "Widespread underprovision on Reddit", CSCW 2013, DOI 10.1145/2441776.2441866.** The ACM page returned HTTP 403 and no other full text was found. Its 52% figure is known here only through Olson (A4), Stoddard's related-work section (A5) and a Nieman Lab article (https://niemanlab.org/2013/03/on-reddit-good-links-rise-to-the-top-but-it-can-sometimes-take-a-few-attempts-to-get-there). The secondary sources describe the finding slightly differently: "ignored the first time" versus "submitted at least once before".
- **Muchnik, Aral and Taylor (2013), "Social influence bias: a randomized experiment", Science.** science.org returned HTTP 403.
- **Tashman (2000), "Out-of-sample tests of forecasting accuracy: an analysis and review", International Journal of Forecasting 16(4):437–450.** ScienceDirect returned HTTP 403, and IDEAS/RePEc has no abstract. Bibliographic details only.
- **Conover and Iman (1981), "Rank transformations as a bridge between parametric and nonparametric statistics", The American Statistician 35(3).** Taylor and Francis and Scilit returned HTTP 403. Cited here only through Derryberry, Schou and Conover (B1).
- **Efron (2011), "Tweedie's formula and selection bias", JASA.** Directly relevant to correcting the winner's curse when picking top slots. No legitimate full-text copy could be reached (PubMed required cookies; the only copy found was an unofficial upload).
- **Efron and Morris (1975), JASA, "Data analysis using Stein's estimator and its generalizations".** Copies exist on course pages but were not opened. The 1977 Scientific American article (B2) was used instead.
- **Spearman (1910) and Brown (1910), British Journal of Psychology.** The original Spearman-Brown papers were not located in open form. Cited through Eisinga et al. (B3).
- **Parsons, Kruijt and Fox (2019), AMPPS.** The 5,000-split recommendation is cited through Pronk et al. (B3); the paper itself was not opened.
- **Gelman et al., *Bayesian Data Analysis*, 3rd ed.** The free PDF exceeded the fetch size limit. **Efron and Hastie, *Computer Age Statistical Inference*.** The free PDF is behind a bot check, which was not bypassed.
- **Reddit's switch of the home feed to the "Best" sort (r/changelog, January 2018) and later feed changes (r/popular, r/all deprecation, "For You" feed, 2025–2026).** reddit.com could not be fetched. The posts were seen only through search summaries and third-party mirrors or news. They matter because they mean the `_hot` function (A1) no longer describes how most users find posts, but this needs a primary source before it goes in the paper.
- **Jaech et al. (2015), "Talking to the crowd", EMNLP.** This is about comment timing within threads. Seen only in search summaries.
- **Vendor Reddit timing "studies" (LaunchKit, Webtonic, Upvote.net press release).** These claim 50,000-post or 1,000-post analyses. They were seen only in search summaries, publish no data, and one comes from a company that sells upvotes.
- **Secondary explainers of the hot formula (Evan Miller, the Salihefendic Medium post).** Not needed, since the primary code was read.
- **Horne and Adali (2017), "The impact of crowds on news engagement" (arXiv 1703.10570).** Only the abstract was read, and it says nothing about timing or competition.

## E. Open questions

1. **Does the audience term earn its place?** The sources disagree (A16), and Tidewatch's backtest found "audience lead" within noise. A backtest of the audience-only score against the performance-only score, by subreddit size, would settle whether the audience term should be shown as a predictor or only as context.
2. **Is 36 hours enough for scores to settle?** The hot formula decays one order of magnitude per 12.5 hours (A1), and Digg popularity was predictable from the first hours (A12). But no source here measures what share of a Reddit post's final score arrives by 36 hours, especially under today's personalised feeds. A sample re-fetched at 36 hours and again at 7 days would answer this directly.
3. **Mean rank or tail share?** Timing may change the spread of outcomes as well as the average (A11). Tidewatch optimises mean percentile rank, while Olson and Reddit Timer look at the top tail. It is unclear which matches what users want, a typical result or a chance at a hit.
4. **Should shrinkage be estimated?** Replacing the fixed 8 and 3 pseudo-posts with weights estimated from the between-slot variance (B2) would make the method empirical Bayes in the strict sense and might adapt better to large and small subreddits.
5. **More splits.** Moving from 3 fixed halvings to many random day-level halvings (B3) would reduce noise in the reliability index at little cost.
6. **Longer rolling-origin backtest.** Cut-off dates spread over months (B5) would show whether the backtest result is stable over time and across seasons (for example, weekday patterns around holidays).
7. **NSFW and niche communities.** No direct external evidence was found either way here; the 18 December 2026 review [`nsfw-social-media-posting-times.md`](nsfw-social-media-posting-times.md) covers adjacent traffic and platform guidance but no posting-time effect study. Small communities are where pooling and the reliability gate matter most, so a per-size breakdown of the backtest would add evidence that does not exist yet.
8. **Primary source for Reddit's current ranking.** Since 2017 the ranking code has not been public. Any claim in the paper about how today's feeds weigh recency should cite a Reddit primary source (D).
