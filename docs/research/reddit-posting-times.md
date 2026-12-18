# Best times to post on Reddit: synthesis of the 2026 evidence

Research note for Tidewatch. Compiled 17 December 2026. Companion to
[`posting-time-sources.md`](posting-time-sources.md), which reviews the older peer-reviewed,
platform and practitioner sources in detail. This note adds two large 2026 vendor studies, sets them
alongside that earlier evidence, and translates the combined picture into concrete Tidewatch work.

## 1. Scope and how to read this note

- **Question.** Which hours of the week are associated with better outcomes for a Reddit post, how
  large is the association, and what does that mean for a community-specific best-time tool?
- **Scope.** Public Reddit posts. The 2026 studies cover general and technical subreddits. Neither
  covers NSFW communities, and neither measures small communities below 1,000 posts in each study
  period. External evidence on NSFW and Fansly is collected separately in
  [`nsfw-social-media-posting-times.md`](nsfw-social-media-posting-times.md); it finds adjacent
  adult-platform traffic and platform-mechanics evidence but still no direct posting-time study of
  NSFW Reddit or Fansly. Evidence on those communities therefore remains mostly Tidewatch's own
  snapshots and backtests.
- **What was read.** Both 2026 studies were opened and read in full on 17 December 2026, including
  their method and limitations sections. The older sources are summarised through the existing
  source review; where this note cites them, the entry references the relevant section of that
  review rather than repeating its quotations. No new peer-reviewed Reddit timing study published in
  2026 was located.
- **Search limitation.** General web search was unavailable in the research environment (the
  search tool returned HTTP 402), and several search engines blocked automated queries. Sources
  were found through direct URL fetches, the OpenAlex API, Crossref and the existing review. This
  is therefore not an exhaustive systematic search.

**Evidence tiers used here**

| Tier | Meaning | Examples in this note |
| --- | --- | --- |
| 1 | Peer-reviewed research, platform primary sources or official platform rules | Reddit's archived `_hot` code; Lakkaraju et al. (2013); Glenski and Weninger (2017) |
| 2 | Structured observational studies with disclosed methods, including vendor research | KissMyPost (2026); Syften (2026); Olson (2015) |
| 3 | Practitioner reporting, community surveys and expert opinion | Hacking//Hustling (2020) in the companion note; vendor blog advice |
| 4 | Claims that could not be verified in a primary source | Listed in `posting-time-sources.md` section D |

**Confidence labels** are the author's judgement from the strength, independence and consistency of
the evidence: **High** (replicated or multiple independent strong designs), **Moderate** (several
sources agree but designs are observational, narrow or partly vendor-run), **Low** (single source,
small sample or indirect), **Very low** (speculative or unverifiable).

## 2. Bottom line

1. **Timing is a real but modest factor on Reddit.** (Confidence: High.) The largest 2026 study
   puts the typical gain from a subreddit's own best four-hour window at 10.5 posts per 100 reaching
   the subreddit's top 10%, against 9.6 per 100 at an average time and 8.3 per 100 in its worst
   window (KissMyPost 2026). That is roughly one extra top-10% post for every 100 posts, or a 9.6%
   relative improvement. Content, community fit and moderation still dominate.
2. **The best hours differ by community, and a single Reddit-wide answer is only a weak average.**
   (Confidence: High.) A fixed 12:00–16:00 UTC window gave +7.4% relative to average in
   KissMyPost's holdout year, but choosing each subreddit's own best four hours from the prior
   year did better (+9.6%). In 83% of subreddits the best and busiest four-hour windows were at
   least three hours apart. Tidewatch's choice to estimate hours per community is supported.
3. **The busiest hours are usually not the best hours for an individual post.** (Confidence:
   Moderate to High.) In KissMyPost, a subreddit's busiest four hours were only +1.9% above average
   and beat the average in just 53% of subreddits. In Syften's 12 technical subreddits, posts in
   the 14:00–17:00 UTC activity peak were 1.0 percentage point *less* likely to get a reply within
   24 hours than posts at other hours after adjustment (95% interval −1.41 to −0.65 points). Older
   work (Lakkaraju et al. 2013; Olson 2015) reported the same trade-off between more readers and
   more competing posts.
4. **The day of the week matters much less than the hour.** (Confidence: Moderate.) KissMyPost
   found Wednesday +2% and Friday −2% against average across 19,696 subreddits. Syften found
   Wednesday best for 24-hour replies (4.70) and Friday best for seven-day replies (5.38), but the
   differences are small next to community differences and the two measures do not agree on a day.
5. **After posting, the first hours and the first day matter for replies.** (Confidence: Moderate,
   based on one vendor study of 12 technical subreddits.) Syften reports that 85.7% of qualifying
   replies that arrived within 30 days arrived within 24 hours, and 28.0% of posts received a reply
   within one hour. This supports advice to be present to respond soon after posting. It is not a
   test of whether posting at a particular hour causes a better conversation.
6. **Community and format differences can be larger than any hourly effect.** (Confidence:
   Moderate.) In Syften's table, mean 24-hour replies ranged from 0.86 in r/SideProject to 22.72 in
   r/sysadmin, and one subreddit (r/SideProject) contributed 43.1% of all posts, so pooled hourly
   averages partly reflect which communities posted when. Tidewatch's per-subreddit analysis avoids
   this, at the cost of noisier estimates in small communities.
7. **There is still no direct published evidence for NSFW or very small communities.** (High
   confidence in the gap.) KissMyPost explicitly excludes NSFW posts, and both 2026 studies require
   large volume. The companion external-evidence note
   ([`nsfw-social-media-posting-times.md`](nsfw-social-media-posting-times.md)) adds adult-platform
   viewer-traffic patterns, Fansly's own analytics-first documentation and commercial guides that
   mostly advise evenings in the audience's time zone. None tests posting hours against NSFW
   Reddit outcomes, and the only NSFW-specific Reddit clock claim (Social Rise: Monday
   06:00–08:00 US Central) is an undisclosed vendor heuristic. Tidewatch's own backtest and removal
   statistics remain the only direct evidence in the NSFW trans creator subreddits it tracks.
   General-subreddit effect sizes should not be presented as validated there.

## 3. Evidence at a glance

| Source | Type / tier | Data and period | Outcome | Headline finding | Main limitation |
| --- | --- | --- | --- | --- | --- |
| KissMyPost (2026) | Vendor observational study; method, code-level details, CSVs and intervals disclosed (Tier 2) | 19,696 subreddits with ≥1,000 posts in each of two periods; 289 million posts; training window Nov 2024–Sep 2025, holdout Nov 2025–Sep 2026; October 2025 excluded | Share of posts in each subreddit's top 10% by score (upvotes minus downvotes) in the posting month | Own best 4 hours selected on year 1: 10.5 per 100 in year 2 (+9.6% vs subreddit average, 70% of subreddits beat average); worst 4 hours: 8.3 (−13.2%); busiest 4 hours: 9.8 (+1.9%, 53%); pooled 12:00–16:00 UTC: 10.3 (+7.4%, 67%) | Observational; excludes removed, NSFW, bot, pinned and mod-flagged posts; score outcome only; UTC windows; ≥1,000-post subreddits only; content not measured |
| Syften (2026) | Vendor observational study; method, exclusions, robustness checks and intervals disclosed (Tier 2) | 12 devtool/startup/technical subreddits; 641,202 posts from 5.59 million archived posts and comments; Sep 23 2025–Sep 22 2026; 30-day follow-up | At least one qualifying reply from another identifiable account, and reply counts, at 1 hour, 24 hours, 7 days and 30 days | 02:00 UTC posts averaged 5.30 replies in 24 hours vs 3.62 at 06:00 UTC; 63.0% of posts got no qualifying reply within 7 days; busy window 14:00–17:00 UTC was −1.0 pp for 24-hour reply chance after adjustment | Observational; 12 technical subreddits; replies not views, votes or sales; archived data may miss deleted or unavailable comments; mean counts sensitive to a few busy threads |
| Lakkaraju, McAuley and Leskovec (2013) | Peer-reviewed (ICWSM); Tier 1; reviewed in `posting-time-sources.md` A2 | 132,307 image submissions across 867 communities; many repeated submissions of the same images | Net score normalised by community average popularity in that hour | Activity and popularity follow a daily cycle, but popularity "does not occur when the website is most active (around 8pm UTC)" | Images and reposted content only; older platform |
| Olson (2015) | Practitioner analysis with disclosed method; Tier 2/3; reviewed in A3–A4 | ~550,000 posts from August 2014, subreddits with ≥10,000 posts | Share of posts scoring over 100 by hour and day | Best hours around 9am US Eastern; weekends had a larger share of successful posts; ~52% of posts in August 2014 went ignored | One month, pooled, US Eastern, no intervals or holdout |
| Stoddard (2015) | Peer-reviewed (ICWSM); Tier 1; reviewed in A5 | Every 10 minutes, 26 May–6 June 2014; Reddit hot-ranked posts and Hacker News | Votes modelled with quality, position and time | "Early voting has a huge influence on eventual popularity"; Hacker News posts landing on the first page early got 57 more upvotes on average | Short window, Hacker News mostly, default subreddits |
| Glenski and Weninger (2017) | Peer-reviewed field experiment; Tier 1; reviewed in A6 | 93,019 posts and 96,486 comments; randomised single early vote, Sep 2013–Jan 2014 | Final score four days later | One early upvote raised posts' final score by 11.02% on average | Older interface; vote timing within the first hour not significant for posts |
| Hessel, Lee and Mimno (2017) | Peer-reviewed (WWW); Tier 1; reviewed in A8 | Six image subreddits, 2007–2014; same-community pairs within 30 seconds | Which post of a pair scored higher | "Raw post scores are influenced by timing factors in complex and difficult-to-measure ways"; content features beat time features in five of six communities | Not an estimate of per-hour effects; image subreddits |
| Rogoz, Nechita and Ionescu (2024) | Peer-reviewed (ICPR); Tier 1; reviewed in A10 | 28,107 posts in five Romanian subreddits | Above-median total votes | No significant hour-of-submission effect across 4-hour blocks | Binary outcome, coarse bins, descriptive |
| Barnes et al. (2021) | Peer-reviewed; Tier 1; reviewed in A11 | 80,362 cleaned posts from five meme subreddits, one week in March 2020 | Upvotes per subscriber; top 5% ("dank") | Posts from midnight–noon US Central had a higher chance of great attention; night posts had a wider spread; NSFW flag included, no result reported | One unusual week; low precision; NSFW not analysed |
| Reddit `_hot` ranking code (archived 2017) | Platform primary source; Tier 1; reviewed in A1 | Open-source `r2` repository | Rank order | Rank combines log10 net score with submission time in 12.5-hour units, so early votes and competition matter | Archived in Nov 2017; current production ranking is not public |

## 4. The two 2026 studies in detail

### 4.1 KissMyPost: 289 million posts across 19,696 subreddits

**Citation.** Krutytskyi, D. (2026). *The best time to post on Reddit, checked on 289 million
posts.* KissMyPost Research. Published 24 October 2026, updated 10 November 2026, with a correction
dated 31 October 2026. Read at <https://kissmypost.com/research/best-time-to-post-on-reddit> on
17 December 2026.

**Disclosure.** KissMyPost sells Reddit analytics tools. The author discloses that the company
makes Reddit research tools, that the study had no external funding, and that the source data is
public Reddit posts and comments (back to 2005). The hour-by-hour numbers, subreddit tables and
results are published as CSV/PNG files under CC BY 4.0, with a Zenodo DOI
(<https://doi.org/10.5281/zenodo.23823554>). This openness, plus an out-of-time check, makes it
stronger than most vendor content, though it remains an observational vendor study (Tier 2).

**Design.**

- **Subreddits.** 19,696 subreddits with at least 1,000 posts in each of two periods.
- **Posts.** 148,623,244 in the training period (November 2024–September 2025) and 140,241,158 in
  the holdout period (November 2025–September 2026), about 289 million total. October 2025 is left
  out because something in that month's data "looks off".
- **Exclusions.** Bots, posts marked NSFW, pinned posts, posts flagged by moderators, and posts
  that were removed or deleted.
- **Outcome.** A post is a "good post" if its score (upvotes minus downvotes) was in its
  subreddit's top 10% for the month it was posted. This normalises each post within its subreddit
  and month.
- **Method.** For every subreddit and every possible start hour in UTC, the study computes the
  share of posts in the top 10% in the following four hours (wrapping past midnight). In the first
  year it identifies each subreddit's best, worst and busiest four-hour windows. It then measures
  how posts in those same windows did in the second year, counting each subreddit once. Error bars
  are 95% bootstrap intervals across subreddits with 2,000 resamples.

**Findings.**

| Window (UTC unless noted) | Posts in top 10% per 100 | Change vs subreddit average | Share of subreddits beating their average |
| --- | --- | --- | --- |
| Subreddit's own best 4 hours, chosen on year 1 | 10.5 | +9.6% | 70% |
| Pooled best window 12:00–16:00 | 10.3 | +7.4% | 67% |
| Any time (subreddit average) | 9.6 | — | — |
| Subreddit's busiest 4 hours | 9.8 | +1.9% | 53% |
| Subreddit's worst 4 hours | 8.3 | −13.2% | 25% |

- **Gap between best and worst.** The gap between a subreddit's own best and own worst four-hour
  windows is about 26% relative (10.5 against 8.3), and bad hours take away more than good hours
  add. The 3-hour and 4-hour windows performed almost the same (+9.7% and +9.6%); 6-hour windows
  diluted the effect to +8.9%.
- **Busy is not best.** In 83% of subreddits, the best and busiest four-hour windows were at least
  three hours apart. Posting volume peaks around 17:00 UTC (134% of an average hour's posts) while
  the chance of reaching the top 10% peaks around 13:00 UTC (108% of average) and bottoms out
  around 06:00 UTC (91%).
- **Day of week barely matters.** Wednesday posts were 2% more likely than average to reach the top
  10% and Friday posts 2% less. The page summarizes this as "the day matters much less than the
  hour."
- **Year-to-year stability.** The study's headline is that last year's best hours still worked the
  next year. The effect survives an out-of-time check, but it is small and only 70% of subreddits
  beat their own average using their prior-year best window, so "best hours" are not fixed
  properties of a community.

**Limitations.**

- **Observational.** The author states plainly that the analysis "only measures timing, not
  content" and cannot isolate the effect of rescheduling the same post.
- **Removed posts excluded.** If moderators or filters remove more posts at some hours, the chance
  of being seen at those hours is lower than shown. This matters for Tidewatch because it
  separately reports removal rates. A top-10% share among surviving posts can flatter hours with
  heavy removal.
- **Score, not business outcome.** Top 10% by score is not the same as replies, sign-ups, sales or
  usefulness to the poster. The author notes that a post can be useful without reaching the top
  10%.
- **NSFW excluded.** The study gives no evidence about NSFW subreddits, including the trans creator
  communities Tidewatch tracks. External NSFW-specific evidence is reviewed separately in
  [`nsfw-social-media-posting-times.md`](nsfw-social-media-posting-times.md); it does not close
  this gap.
- **Small communities excluded.** Only subreddits with at least 1,000 posts in each period are
  included.
- **UTC windows and daylight saving.** Clocks in the US and Europe shift twice a year, so the edges
  of any fixed UTC window move by about an hour locally. The author also notes that in the most
  recent months, evening UTC hours looked a little weaker than before, and cannot rule out that
  scores were recorded sooner after posting.
- **Correction.** An earlier version called the best window the best for "all of Reddit" and
  included a line claiming post content matters more than the hour; the former was narrowed to the
  studied subreddits and the latter was removed because content was not measured. This is a good
  reminder to cite the corrected version (updated 10 November 2026) and not the October wording.

### 4.2 Syften: 641,202 posts across 12 technical subreddits

**Citation.** Mazurek, M. (2026). *Best Time to Post on Reddit in 2026: Data From 12 Devtool
Subreddits.* Syften blog, updated 23 October 2026. Read at
<https://syften.com/blog/best-time-to-post-on-reddit/> on 17 December 2026.

**Disclosure.** Syften sells Reddit and Hacker News monitoring tools. The author describes the data
pipeline, exclusions, alternative specifications and confidence intervals. The study is
observational, vendor-run and limited to 12 communities (Tier 2).

**Design.**

- **Sample.** 5,590,005 archived Reddit posts and comments from 12 developer-tool, startup and
  technical subreddits. From these, 663,889 submissions fell in the posting cohort (23 September
  2025 to 22 September 2026). After excluding 22,174 with unavailable author identities and 513
  posted by identified bot or moderation accounts, 641,202 posts remained. Comments were exported
  through 23 October 2026, so every post had a complete 30-day window.
- **Outcome.** A "qualifying reply" is a comment anywhere in the thread by another identifiable
  account. The author's own comments and identified bot or moderation accounts are excluded. Posts
  with no qualifying reply count as zero. Identified moderation accounts commented on 84,319 posts
  within 24 hours without a qualifying reply.
- **Limitations of the measure.** It counts recorded replies, not views, upvotes, clicks,
  conversions or the effect of changing a post's time. It cannot separate timing from content
  quality, author history or moderation. Archived data may be missing deleted, private,
  unavailable or uncollected comments.

**Findings.**

- **Engagement is sparse.** 63.0% of posts (403,939) received no qualifying reply within 7 days,
  64.2% received none within 24 hours, and the median number of 24-hour replies was zero. The mean
  was 4.39 replies; a few busy threads pull the mean above the median.
- **Most replies arrive quickly.** Of 3,282,393 qualifying replies recorded within 30 days, 85.7%
  (2,811,881) arrived within 24 hours. 28.0% of posts received a reply within one hour, 35.8% within
  24 hours and 37.4% within 30 days. Among posts that received any qualifying reply, the median
  wait for the first one was 14.1 minutes.
- **Best and worst hours.** Posts published at 02:00 UTC averaged 5.30 replies within 24 hours and
  6.04 within 7 days. Posts published at 06:00 UTC averaged 3.62 within 24 hours and 4.15 within 7
  days. Each hourly average includes 16,677–38,178 posts.
- **Day effects are small and inconsistent across windows.** Wednesday had the highest 24-hour
  mean (4.70 replies) while Friday had the highest seven-day mean (5.38). The author cautions that
  day and hour results are separate averages and do not establish a combined "Wednesday at 02:00"
  best slot.
- **Community differences dominate.** Mean 24-hour replies ranged from 0.86 (r/SideProject) to
  22.72 (r/sysadmin), and r/SideProject alone contributed 43.1% of posts, so it weighs heavily in
  pooled hourly averages. The share receiving a reply within 24 hours ranged from 18.3% to 77.0%.
- **The busy window did not help replies.** An earlier activity count of 2,999,442 posts and
  comments (16 November 2025–26 May 2026) identified 14:00–17:00 UTC as the busiest window. In the
  reply study, posts in that window were slightly *less* likely to receive a reply within 24 hours:
  35.0% against 35.9% for other hours. After adjusting for subreddit, weekday, calendar month and
  a linear date trend, the busy window was associated with a 1.0 percentage point lower chance of
  a reply within 24 hours (95% interval −1.41 to −0.65 points). The adjusted difference in mean
  replies was −0.05 (interval −0.20 to +0.10), so there was no clear mean-count advantage either.
  Robustness checks produced busy-window estimates between −0.74 and −1.05 points.
- **Per-subreddit windows.** In an exploratory check, a three-hour window selected as strongest in
  the first 182 days had a higher 24-hour reply rate in the following 183 days in 9 of 12
  subreddits. The author notes this does not isolate posting time from content or audience changes.

**Why the hour effect may point in a different direction from KissMyPost.** The two studies
measure different things in different communities. KissMyPost measures within-subreddit score
rank, excludes removed and NSFW posts, requires at least 1,000 posts per period, and pools 19,696
subreddits. Syften measures whether a post gets any human reply in 12 technical support-style
communities where a post at a busy hour may be quickly pushed down by competing posts. Both
agree on the two main structural points: the effect of hour is small, and the busiest hours are
not reliably best.

## 5. How the 2026 evidence fits the older literature

**What it strengthens**

- **Community-specific timing.** KissMyPost's own-window result (+9.6%) beats the single pooled
  window (+7.4%), and the best windows vary across subreddits. This supports Tidewatch estimating
  a separate weekly grid for each community rather than shipping a global "best time".
- **Competition and busy hours.** The old `_hot` code and the 2013–2017 studies predicted that
  busy periods bring more readers but more competition. KissMyPost finds busiest hours only +1.9%
  and usually far from the best hours; Syften finds a busy window slightly negative for replies.
- **Modest size.** The earlier review warned that timing effects are modest next to content. Both
  2026 studies are consistent with that: a gain of roughly one extra top-10% post per 100 posts,
  and no clear reply-count gain in busy windows.
- **Day-of-week weakness.** KissMyPost's ±2% weekday differences and Syften's small, inconsistent
  day differences match the earlier reading that hours matter more than days.

**What it complicates**

- **KissMyPost uses a tail outcome (top 10% share), Syften a binary any-reply plus mean count, and
  Tidewatch a mean percentile rank.** These can rank hours differently. A slot can produce more
  flops and more hits than average (Barnes et al. 2021; `posting-time-sources.md` A11), which a
  mean-rank score and a top-10% share will weight differently. Tidewatch's methodology lists a
  top-tail metric as future work; KissMyPost shows it is practical at scale.
- **Both 2026 studies exclude or omit removed posts or moderation.** KissMyPost explicitly drops
  removed posts. Syften notes it cannot identify every bot or infer every post's moderation status.
  Tidewatch includes removal statistics and flags removed posts; its output can therefore differ
  legitimately from both studies.
- **The 02:00 UTC peak in Syften is not a universal recommendation.** It is an observed average in
  12 technical communities, with r/SideProject contributing 43% of posts. Presenting it as "the
  best time on Reddit" would repeat the mistake KissMyPost corrected about its own global window.
- **Reply outcome suggests a different design target.** Tidewatch's audience-activity term uses
  comment volume; Syften's reply outcome suggests that reaching people who will answer may follow
  a different pattern from reaching voters who will upvote. The evidence is too narrow to settle
  this, but it is a reason not to equate "most comments per hour" with "most replies to your post".

## 6. Confidence, gaps and limitations

| Claim | Confidence | Basis and caveats |
| --- | --- | --- |
| Posting time is associated with Reddit success, modestly | High | Multiple designs across 13+ years: code, observational studies, one field experiment, two 2026 studies. |
| Best hours differ by subreddit; there is no single site-wide best time | High | KissMyPost own-window vs pooled window; earlier comparisons across communities. |
| Busiest hours are not the best hours per post | Moderate to High | KissMyPost, Syften and older studies agree, but outcome definitions differ and none is a clean causal test of the same post at different times. |
| Early engagement (votes, replies) is concentrated soon after posting | High for votes (experiment); Moderate for replies | Glenski and Weninger (2017) causal vote experiment; Syften's descriptive reply timing in 12 technical subreddits. |
| The day of the week is a minor factor | Moderate | Two 2026 studies agree it is small; day estimates are noisy and not consistent across outcomes. |
| Typical effect size is roughly +7% to +10% relative in top-10% chance for good vs average hours | Moderate | One large study (KissMyPost) with a holdout; excludes removed and NSFW posts, so overall chance including removal is lower. |
| The pattern holds in NSFW, trans creator or small subreddits | Very low / unknown | Neither 2026 study covers them. Only Tidewatch's own snapshots and backtest speak directly to these communities, and the November 2026 backtest found most trans creator subreddits did not show reliable within-poster performance. The companion NSFW note finds only adjacent viewer-traffic, platform-mechanics and practitioner evidence. |
| Any specific hour is "best" for a given reader's post | Low as a causal claim | Observational hour effects depend on community, audience, format and season. |

**Limitations of this synthesis**

- Both 2026 studies are vendor-run and observational. Their conflicts of interest are disclosed,
  and their methods and data are unusually transparent for vendor research, but neither is
  peer-reviewed.
- The two studies are not independent replications: they cover different subreddits, periods,
  outcomes and exclusions.
- Publication and availability bias is likely: large vendor studies with positive results are
  published, null results less often. Tidewatch's own backtest, which includes null results for
  most creator subreddits, is a useful counterweight.
- No new peer-reviewed 2026 evidence was found; the search was limited as described in section 1.

## 7. Implications for Tidewatch

These are recommendations, ordered by how directly the evidence supports them. Each notes the
current code or document it touches.

1. **Keep per-community estimates and do not ship a global best time.** KissMyPost's own-window
   result beats its pooled window, and 83% of subreddits have their best window at least three
   hours from the busiest. Tidewatch's per-subreddit 168-hour grid, planner and account check are
   aligned. Any future "Reddit-wide" summary should be labelled an average of tracked subreddits,
   not a universal recommendation (see `site/js/planner-core.js` and `docs/methodology.md`).
2. **Make the effect size honest in the UI and planner.** Point users to the size of the difference
   between good and average hours, not just the ranking. KissMyPost's best-vs-average gap is about
   one extra top-10% post per 100. The method page and analyzer notes should say plainly that
   timing is a small nudge and content, rules and community fit matter more. The README already
   says "what is posted matters more than when"; keep that language in front of the numbers.
3. **Label the fallback mode as audience activity, not performance.** `bestTimes()` falls back to
   audience activity when performance reliability does not clear the bar. In the November 2026
   snapshots, 12 of 13 trans creator subreddits fell back to audience activity because no hour
   cleared the per-subreddit reliability bar for the same poster. The UI should say "when the
   community is most active" rather than implying a proven best time. This matters especially for
   NSFW communities, where neither 2026 study provides evidence.
4. **Add a tail metric next to the mean-rank score.** KissMyPost's top-10% share and Syften's
   any-reply outcome show that binary/tail outcomes are practical and meaningful. The methodology
   paper already lists "report a tail measure (chance of a top-10% post) next to the average rank"
   as future work (section 8, item 5). A sensible implementation is a second, clearly labelled
   column in the hourly grid (for example "share of posts in this hour that reached the
   subreddit's top 10% that month") plus a planned 7-day re-read, and a note that it is a different
   question from average rank. Do not silently replace the mean-rank score.
5. **Show removal rates next to timing, and warn that removed posts are invisible in top-10%
   shares.** `removalStats` and the notes already report the share of posts Reddit's filters
   removed before anyone saw them. KissMyPost drops removed posts entirely, which can make
   high-removal hours look better than they are. In subreddits with high removal (especially NSFW
   and creator communities), keep the removal warning adjacent to the best-time table and say
   that removal protection starts with following community rules, not with choosing an hour. Do
   not suggest evading filters or bans.
6. **Add reply-based validation where data allow.** Tidewatch's score is votes/upvotes, while
   Syften finds reply patterns can differ from vote patterns and that the busiest window was
   slightly negative for replies. A small backtest or optional "replies" view for subreddits whose
   comments are captured would test whether Tidewatch's hour picks also associate with human
   replies. If it adds this, use medians and "chance of any reply" alongside means, because
   reply counts are heavily right-skewed (median zero in Syften's sample).
7. **Keep the out-of-time backtest and extend it across seasons.** KissMyPost validates on the
   following year and acknowledges recent-month drift; Syften's exploratory 182/183-day split is
   weaker evidence. Tidewatch's rolling-origin backtest in `scripts/backtest-best-times.mjs`
   should be kept, reported with uncertainty, and repeated with cut-offs spread over months to
   see whether seasons and daylight saving move the selected hours. Store the resulting figures in
   `docs/methodology.md` and update this note's confidence labels when results change.
8. **Add a short "what the research says" section to the public method page.** Summarise in plain
   language: timing is modest; community-specific; busiest is not best; day matters little;
   removed and NSFW posts are under-covered in external studies; Tidewatch's own backtest is how
   it checks its picks. Cite KissMyPost (2026), Syften (2026), Olson (2015), Lakkaraju et al.
   (2013) and the archived `_hot` code. Correct the common misreading of KissMyPost's 12:00–16:00
   UTC window as a universal best time: the study itself says the window is an average and that
   roughly two in five subreddits have their best hours six or more hours away.
9. **Use the 2026 studies to frame the next data work (low priority).**
   - Re-run the backtest broken down by subreddit size and concentration among regulars, as
     methodology section 8 item 3 proposes, to see where the same-poster signal starts to add to
     audience activity.
   - Compare 3-hour and 4-hour contiguous windows against Tidewatch's single-hour picks in the
     holdout, since KissMyPost finds windows nearly as specific as 3–4 hours suffice.
   - Track seasonality and DST explicitly in evaluation; both 2026 studies warn about UTC window
     edges and recent drift.

## 8. Open questions

1. **Does the 2026 pattern replicate in Tidewatch's own data?** Tidewatch can compute a top-10%
   share by hour on its snapshots and compare its picks, out of time, with KissMyPost's four-hour
   windows.
2. **How much of the "best hour" is selection by regulars and content?** The within-author
   adjustment already addresses habitual regulars; it cannot address good posters choosing good
   hours for good posts. No study here settles that.
3. **Do NSFW creator communities behave like general subreddits?** No direct external evidence.
   Tidewatch is accumulating snapshots (including 25 NSFW trans creator subreddits added in
   December 2026), but publishable answers need careful aggregation and privacy review (see the
   companion note on [trans sex worker online strategies](trans-sex-worker-online-strategies.md)).
   Adjacent evidence on NSFW Reddit, Fansly and OnlyFans timing is in
   [`nsfw-social-media-posting-times.md`](nsfw-social-media-posting-times.md).
4. **Which outcome should "best" optimise?** Votes, top-tail score, replies, sales or safety are
   different objectives. KissMyPost optimises top-10% score; Syften measures replies; Tidewatch
   optimises mean percentile rank and lets the user see activity. Future versions could let users
   choose the objective rather than assuming one.
5. **How long do scores keep rising after 36–48 hours?** Syften shows most replies arrive within
   24 hours, but scores on Reddit may keep accumulating. A re-read sample at 36 hours and 7 days
   (methodology section 8 item 4) would quantify the timing risk in Tidewatch's settled-post
   cutoff.

## 9. Review and maintenance

- **Next review due:** June 2027, or sooner if KissMyPost or Syften publish corrections, new
  data, or additional studies, or if a peer-reviewed Reddit timing study appears.
- **Re-verify if cited:** KissMyPost's figures (page updated 10 November 2026; check correction
  log and data DOI), Syften's figures (updated 23 October 2026), and Reddit's rules and ranking
  documentation. Tidewatch's methodology numbers should be refreshed from the backtest whenever
  snapshots or code change.
- **Version note:** 17 December 2026, initial synthesis. Vendor-run status disclosed for both
  2026 studies. Data files and code links were taken from the study pages; the author did not
  re-run the vendor analyses or download the full CSV files. 18 December 2026: cross-links added
  to the external NSFW/Fansly evidence note
  ([`nsfw-social-media-posting-times.md`](nsfw-social-media-posting-times.md)); NSFW gap wording
  updated, no core synthesis figures changed.

## 10. References

1. **Krutytskyi, D. (2026).** *The best time to post on Reddit, checked on 289 million posts.*
   KissMyPost Research. Published 24 October 2026; updated 10 November 2026; corrected 31 October
   2026. <https://kissmypost.com/research/best-time-to-post-on-reddit> (read 17 December 2026).
   Data files: Zenodo DOI <https://doi.org/10.5281/zenodo.23823554>.
2. **Mazurek, M. (2026).** *Best Time to Post on Reddit in 2026: Data From 12 Devtool Subreddits.*
   Syften blog. Updated 23 October 2026. <https://syften.com/blog/best-time-to-post-on-reddit/>
   (read 17 December 2026).
3. **Tidewatch research review.** *Posting time on Reddit: evidence and methods*
   (`posting-time-sources.md`), compiled 30 November 2026. Contains full entries and pinpoint
   locations for: Reddit's archived `_hot` code (A1); Lakkaraju, McAuley and Leskovec (2013) (A2);
   Olson (2015) (A3, A4); Stoddard (2015) (A5); Glenski and Weninger (2017) (A6); Hessel, Lee and
   Mimno (2017) (A8); Rogoz, Nechita and Ionescu (2024) (A10); Barnes et al. (2021) (A11); and
   related sources.
4. **Tidewatch.** `docs/methodology.md` (methodology paper, 30 November 2026 update) and
   `site/js/analysis.js` (`scoreSlots`, `trustOf`, `bestTimes`, `withinAuthor`). Used for the
   Tidewatch figures quoted in section 6 and the implications in section 7. Read 17 December 2026.
5. **Reddit, Inc.** *Reddit Rules.* <https://www.reddit.com/rules/> (read 17 December 2026). Used
   for the rule reminders in section 7; rules change, so re-check before publication.
