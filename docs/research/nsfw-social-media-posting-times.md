# Posting times in NSFW social media: external evidence and practitioner claims

Research note for Tidewatch. Started 17 December 2026; last updated 24 December 2026. Status:
**current synthesis** (external evidence; no user data).

This note collects external evidence about posting times in NSFW social media. It is separate
from Tidewatch's own snapshots and backtests: where this note says "external", it means sources
outside this project. That distinction matters because the direct external evidence is thin.
An appendix records internal Tidewatch observations separately and clearly labelled.

## 1. Question and evidence boundary

**Question.** What do published studies, platform data and experienced practitioners say about
when to post NSFW content, and how far does that evidence support a specific schedule?

**Scope.** Reddit and subscription/creator platforms used by adult creators, including OnlyFans
and Fansly, plus adjacent audience-traffic data. The note avoids explicit descriptions and
personal data. It does not treat general social-media advice as NSFW evidence unless the source
addresses NSFW or adult creator contexts directly.

**Evidence tiers used below** (adapted from the project's research conventions):

- **Tier 1:** peer-reviewed measurement or official platform documentation (primary evidence
  for what it measured; not automatically evidence about posting-time ROI).
- **Tier 2:** documented vendor or industry measurement with disclosed method and sample.
- **Tier 3:** practitioner, community or commercial guidance without a disclosed dataset;
  useful for hypotheses and vocabulary, not for effect sizes.
- **Tier 4:** unsourced or contradicted claims; recorded only to show disagreement.

**Main limitation.** No peer-reviewed study located so far directly estimates the causal effect
of posting hour on NSFW post performance. Evidence is indirect: adult-platform viewer traffic,
one large ISP traffic study, creator-tool guides, a Reddit-promotion vendor, general Reddit
studies (which exclude NSFW) and qualitative research on online sex work. The external evidence
therefore supports heuristics, not a validated universal schedule.

## 2. Bottom line

1. **There is no validated universal best time for NSFW posting.** (Confidence: High in the
   gap.) Adult-platform data, commercial creator guides, Fansly's own documentation and a
   Reddit-promotion vendor give overlapping but non-identical windows. None discloses a
   representative, out-of-time NSFW posting-performance test.
2. **Adult-platform viewer traffic has a reliable late-evening pattern and an early-morning
   trough.** (Confidence: Moderate for viewer activity; Low for transfer to posting ROI.)
   Pornhub's 2025 Year in Review reports the lowest traffic at 03:00–06:00, a smaller
   afternoon high around 15:00, a dip from 16:00–20:00, and the highest traffic between 22:00
   and midnight with an 11pm peak. A peer-reviewed ISP study from October 2016 reports two
   peaks (14:00–16:00 and 21:00–midnight) and lower Saturday evening traffic. Both measure
   viewing, not creator post performance.
3. **OnlyFans-focused commercial guides mostly converge on "evening in your audience's time
   zone."** (Confidence: Low.) Five 2026 guides say evenings, often 20:00–23:00 in fans' local
   time, with weekends or Sunday among the stronger days. None discloses a dataset, sample or
   method. One analytics vendor (Infloww) instead says there is no universal best time and
   that the creator's own analytics and consistency beat published averages.
4. **Fansly's documentation is audience-data-first and publishes no platform-wide peak
   hours.** (Confidence: High for platform mechanics.) Fansly has an internal For You Page
   (FYP) discovery feed. Its Creator Hub directs creators to a "When Your Audience Watches"
   chart and their Top FYP Media statistics, and says consistency matters more than posting
   many times a day; posting more can sometimes hurt FYP performance. Third-party Fansly
   guides offer conflicting clock windows and mostly undisclosed methods. Fansly creator
   threads disagree on hours but agree on time-zone and audience dependence.
5. **NSFW-Reddit-specific timing guidance is thin, conflicting and unvalidated.** (Confidence:
   Very low in the specific windows; High in the gap.) Social Rise, a promotion vendor, claims
   Monday 06:00–08:00 US Central and weekends 06:00–10:00 are best for NSFW Reddit and that
   evenings do worse, but reports no effect size, sample or holdout. An r/NSFWCreatorsSupport
   thread lists morning, lunch, after dinner and before bed, with Friday/Saturday slower. A
   top-posts tool for r/fansly (Postpone) reports Monday 17:00 ET as its top slot. These are
   adjacent to, not measurements of, Fansly or NSFW subreddit posting ROI.
6. **Peer-reviewed research provides context, not clock times.** (Confidence: High for scope.)
   The NSFW Reddit measurement studies located (Corradini et al. 2021; the 2026 ICWSM NSFW
   sharing study) analyse structure, networks, language or moderation, not posting hour.
   OnlyFans ecosystem research (Vallina et al. 2023) documents cross-platform promotion but no
   hourly analysis. Warin et al. (2025) describe platforms creating global markets across time
   zones and workers adjusting schedules toward US demand, but that is qualitative context.

## 3. Evidence by source

### 3.1 Adult-platform viewer traffic

**Pornhub 2025 Year in Review** (platform data, Tier 1 for site traffic; observational;
accessed 17–18 December 2026). Published 3 December 2025.

- <https://www.pornhub.com/insights/2025-year-in-review>
- Traffic is below average between 03:00 and 06:00, climbs to an afternoon maximum around
  15:00, drops from 16:00 to 20:00, and then rises sharply. The highest traffic is between
  22:00 and midnight, with 23:00 the peak. Sunday has the highest average traffic; Thursday
  has the lowest, specifically around 04:00.
- The page reports global site traffic rather than creator post performance. Its time-zone
  convention was not confirmed in the extracted text, so exact local hours should be quoted
  cautiously.

**Pornhub's Fappyhour** (platform data, Tier 1 for US site traffic; older; observational;
published 25 November 2015, updated 23 December 2015).

- <https://www.pornhub.com/insights/pornhubs-fappyhour>
- US average hourly traffic peaks between 22:00 and midnight; the lowest traffic is 02:00–06:00.
  Weekday patterns are similar Monday–Thursday; Friday and Saturday nights dip when people are
  out and rebound around 02:00–03:00. The post also reports gender and age differences: women
  were more active than men between 21:00 and 01:00, men between 03:00 and 09:00, and
  18–34-year-olds were more active late at night than users aged 35 and over.
- Useful as a long-running directional pattern, not as current audience measurement or as
  evidence about when creators should post.

**Morichetta et al. (2021), "Understanding web pornography usage from traffic analysis"**
(peer-reviewed measurement, Tier 1 for monitored-network traffic; *Computer Networks*).
DOI: <https://doi.org/10.1016/j.comnet.2021.107909>. Open PDF:
<https://arts.units.it/bitstream/11368/3025205/3/1-s2.0-S1389128621000670-main-Post_print.pdf>
(read 18 December 2026).

- **Data.** HTTP-level traces from an operational network: about 15,000 broadband subscribers
  over three years, in a single country (regional sample; household subscriptions; home
  WiFi only for mobile devices). The hourly figures describe a reference month, October 2016.
  The extracted text does not state a time-zone convention; hours are presumably network-local.
- **Hourly pattern.** The session-share curve starts at 4am (the lowest point). The two peaks
  are immediately after lunchtime (14:00–16:00) and after dinner (21:00–midnight). Total
  internet traffic does not share those peaks, which the authors suggest reflects privacy and
  social constraints on viewing.
- **Weekly pattern.** A heat map of deviation from the weekly average shows diminished traffic
  on Saturday 19:00–midnight and increased traffic on Saturday, Sunday and Monday mornings
  09:00–13:00. The authors note many commercial activities are closed Monday morning in the
  monitored country. Cumulative daily use is highest on Monday and lowest on Saturday. They
  report Pornhub data as showing comparable peaks (14:00–17:00 and 22:00–midnight).
- **Limits.** 2016 data; one country; home broadband sessions, not individuals; porn-site
  sessions, not creator posts, fans' spending or FYP distribution; no confidence intervals in
  the extracted text. It is the strongest peer-reviewed hourly evidence located, and it still
  measures viewer demand rather than posting ROI.

### 3.2 OnlyFans creator guides: convergence without disclosed data

These are commercial/practitioner guides (Tier 3), not peer-reviewed research. Most make
specific hour claims without a downloadable dataset, sample size, or holdout test.

- **FanChecked**, "The Best Time to Post on OnlyFans in 2026 (By Audience and Time Zone)",
  30 September 2026. <https://fanchecked.com/blog/best-time-to-post-on-onlyfans>
  - Says the best time is the audience's evening, roughly 18:00–24:00 local time with a peak
    around 18:00–21:00; US Eastern evenings as a default when the audience is unknown.
  - Says Sunday is strongest in most creator-tool studies, with Friday and Saturday evenings
    close behind. It names Infloww, Supercreator and Social Rise as sources but gives no
    direct data.
  - Says timing is a minor lever and consistency matters more because OnlyFans has no
    discovery feed. The platform-mechanics point is consistent with OnlyFans being a
    subscription feed, but its percentages and "studies" are not verified here.
- **FanClaw**, "Best time to post on OnlyFans (2026 data guide)", updated 16 September 2026.
  <https://fanclaw.ai/blog/best-time-to-post-on-onlyfans>
  - Calls 20:00–23:00 in fans' primary time zone the "general consensus", with Tuesday–Thursday
    and Sunday evenings strongest and a payday-adjacent effect.
  - Says timing is real but minor and recommends checking the creator's own PPV/DM data.
  - No dataset or method for the window is shown.
- **Supercreator**, "Best Time to Post on OnlyFans" (undated guide, accessed 17 December 2026).
  <https://www.supercreator.app/guides/best-time-to-post-on-onlyfans>
  - Says evenings and weekends generally see more OnlyFans activity and claims "Analysis
    confirms Fridays and Sundays currently have the highest engagement", without a public
    dataset or method.
  - Recommends testing multiple daily posts, learning each account's audience rhythm and
    scheduling for cross-time-zone audiences.
- **HerFans**, "Best Time to Post on OnlyFans Is 8PM to 1AM (2026)", 28 May 2026.
  <https://herfans.com/blog/best-time-to-post-on-onlyfans>
  - Frames time windows as starting points rather than rules and says the creator's own
    analytics should override general advice. Treat 20:00–01:00 as an untested heuristic.
- **MyOFCoach**, "Best Time to Post on OnlyFans — Data-Backed Schedule 2026", 6 June 2026.
  <https://www.myofcoach.com/blog/onlyfans-best-time-to-post/>
  - Claims a 40–70% engagement lift in the first 24 hours and that posting at the wrong time
    "trains the algorithm to deprioritize" content. It admits "no single dataset covers all
    OnlyFans" and describes its evidence only as creator analytics surveys and community
    data.
  - Treat as an example of confident, unsourced advice, not as a basis for Tidewatch claims.
    The algorithmic claim is not confirmed by OnlyFans documentation here.
- **Infloww**, "Best Time to Post on OnlyFans" (undated; accessed 18 December 2026).
  <https://infloww.com/blog/onlyfans-best-time-to-post>
  - An analytics/CRM vendor whose page says there is "no universal best time to post on
    OnlyFans"; general advice favours evenings and weekends when subscribers are off work, but
    the creator's own analytics beat any published average because audience time zones and
    habits differ. Says consistency matters more than precision.
  - No dataset is shown, but it is notable that a creator-analytics vendor explicitly argues
    against copying published clock windows.

### 3.3 Fansly: official mechanics are primary, clock advice is not

**Fansly official documentation** (primary source for platform mechanics; accessed 17 December
2026; no posting-time data published).

- **Fansly Creator Hub, "The FYP"**, <https://creatorhub.fansly.com/the-for-you-page/>.
  Describes automatic FYP and Suggestions promotion plus searchable promotion through hashtags
  and profile tags. Asks creators to use accessible previews, check "Post to FYP", and keep
  hashtags relevant and under 10. Suggests opening the menu on a creator's best-performing media
  to explore patterns "such as the most effective times of day to post", and separately points
  to the Top FYP Media section of Profile Statistics to replicate past successes. Recommends
  posting "on predictable days and times when your audience is most active and likely to
  interact". Adds that consistency "doesn't
  always mean posting multiple times a day" and that in some cases posting more often can harm
  overall FYP performance.
- **Fansly Creator Hub, "Understanding Your Data"**,
  <https://creatorhub.fansly.com/understanding-your-data/>. Documents a "When Your Audience
  Watches" chart showing the days and hours generating the most views and calls these
  "potential posting windows". Asks creators to look for patterns across their best posts,
  including posting times. No platform-wide peak hours are given.
- **Fansly Help Center, "For You Page (FYP)"**,
  <https://help.fansly.com/en/articles/12836984-for-you-page-fyp>, and **"Post Scheduling"**
  (updated 10 November 2026), <https://help.fansly.com/en/articles/12328724-post-scheduling>.
  Explain FYP requirements (preview, Post to FYP, FYP-only video option) and scheduling for
  when the audience is most active and for a consistent rhythm. Feature guides, not evidence
  for any hour.
- **Fansly Creator Hub, "Moving from OnlyFans to Fansly"**,
  <https://creatorhub.fansly.com/moving-from-of-to-fansly/>. Contrasts OnlyFans' externally
  driven growth with Fansly's internal FYP, and claims over 1 billion FYP swipes in 2025. The
  swipe figure is platform-reported and unaudited. Structural implication: OnlyFans advice
  assumes a subscription feed with little in-platform discovery, whereas Fansly posting time
  can also affect distribution through the FYP. The two platforms' timing advice is not
  interchangeable.
- **Fansly Creator Hub, "2026 Wrapped"**, <https://creatorhub.fansly.com/2026-wrapped/>
  (accessed 18 December 2026). A year-end letter and numbers page; no posting-time analysis.

**Fansly and NSFW creator threads** (Tier 3; non-representative, self-reported, small replies;
accessed via PullPush API 17–18 December 2026). These show disagreement on clock windows and
agreement on testing one's own audience:

- [r/Fansly_Advice, "Best posting times", 26 March 2023](https://www.reddit.com/r/Fansly_Advice/comments/122vain/best_posting_times/):
  a creator polled fans or subscribers and found their answers did not match online "best
  times" advice. A reply says timing depends on niche, audience age and time zone, "no one
  size fits all time".
- [r/Fansly_Advice, "What is the best time to be posting content?", 2 November 2022](https://www.reddit.com/r/Fansly_Advice/comments/ykb3sv/what_is_the_best_time_to_be_posting_content/):
  replies give US Eastern around 15:00 for general posts and 18:00–18:30 for PPV; a California
  creator reports 08:00–11:00 and 15:00–18:00. The original poster asks from Australia.
- [r/Fansly_Advice, "Best time to post?", 24 October 2023](https://www.reddit.com/r/Fansly_Advice/comments/17fgymi/best_time_to_post/):
  a UK creator whose subscribers are 90% in the US receives replies claiming 08:30 Pacific
  (East Coast lunch), 08:00/14:00/18:00/23:00, and midday/afternoon Eastern.
- [r/Fansly_Advice, "BEST TIME TO POST", 30 August 2023](https://www.reddit.com/r/Fansly_Advice/comments/165k6z9/best_time_to_post/):
  one reply says they post in the afternoon UK time to attract Australian fans and guesses US
  evening is probably best. Two replies only.
- [r/Fansly_Advice, "What time best is fot post", 24 February 2024](https://www.reddit.com/r/Fansly_Advice/comments/1ayn29g/what_time_best_is_fot_post/):
  replies recommend posting three times a day spread out, morning/afternoon/evening US time,
  or "at least two".
- [r/Fansly_Advice, "When is the best time to post on the FYP? TIA!", 24 May 2024](https://www.reddit.com/r/Fansly_Advice/comments/1czby79/when_is_the_best_time_to_post_on_the_fyp_tia/):
  one creator says "morning & night, my posts during the day don't do as well but they still
  get views"; other replies discuss tiers and hashtags rather than hours.
- [r/Fansly_Advice, "Whats the best times to post?", 17 July 2025](https://www.reddit.com/r/Fansly_Advice/comments/1m1uguf/whats_the_best_times_to_post/):
  replies list 05:00/14:00/21:00 Eastern, 08:00/14:00/21:00 Eastern, and 22:00/midnight/03:00;
  one says the algorithm catches up over days or weeks and that US times are generally fine.
  Another says 15:00 onward US time works for most.
- [r/Fansly_Advice, "This is why posting the same time everyday is important", 12 August 2026](https://www.reddit.com/r/Fansly_Advice/comments/1vmkbmr/this_is_why_posting_the_same_time_everyday_is/):
  a creator reports FYP reach swings after changing schedule and says keeping a consistent
  schedule is the main lesson. Replies agree consistency helps and say spacing FYP posts
  matters, while disputing any simple causal rule. One says consistency matters more than the
  exact clock time.
- [r/CreatorsAdvice, "For fansly creators... penalized because I've been posting in different
  times", 13 August 2026](https://www.reddit.com/r/CreatorsAdvice/comments/1vmvs5z/for_fansly_creators_i_think_im_penalized_because/):
  a creator with 20 followers and three weeks of data fears being penalized for varying post
  times. Top reply says three weeks is far too little data to know a normal baseline; another
  suggests checking audience countries and posting morning/evening/late night.
- [r/Fansly_Advice, "Schedule posts", 6 June 2026](https://www.reddit.com/r/Fansly_Advice/comments/1tyos4l/schedule_posts/):
  routines include a month planned in advance after testing a slot for a week, and fixed FYP
  slots around 03:00, 06:00 and 22:00 plus a 19:00 wall/PPV post.
- [r/Fansly_Advice, "Timing for live streams", 2 July 2026](https://www.reddit.com/r/Fansly_Advice/comments/1ulup8w/timing_for_live_streams/):
  experienced live creators report tips mostly around 21:00–01:00 Eastern and 10:30 Eastern,
  with lunchtime and morning slots also working. One says the exact time matters less at the
  start than keeping a slot once regulars appear.
- [r/Fansly_Advice, "Weekend are so quiet", 7 June 2025](https://www.reddit.com/r/Fansly_Advice/comments/1l5vh0m/weekend_are_so_quiet/):
  replies split: some see weekends as quiet because fans are with family; others see weekends
  as their strongest days and weekdays as slow. Audience composition appears to drive the
  split.

### 3.4 Third-party Fansly tools and guides

- **Sozee**, "Fansly Posting Schedule 2026: Best Times & AI Templates" (vendor guide, Tier 3–4;
  dated 17 May 2026; archived 15 July 2026;
  <https://web.archive.org/web/20260715010130/https://sozee.ai/resources/2026-fansly-posting-schedule/>;
  the original URL redirected to a newer generic scheduling article when checked 18 December
  2026).
  - Claims steady schedules deliver "2–3x higher engagement" than sporadic posting, with core
    windows 9–10 AM, 6–7 PM and 8–10 PM EST, Wednesday and Friday strongest, at least five
    posts a week, and avoiding more than three full feed posts a day.
  - The page is internally inconsistent: the key-takeaways box lists 9–10 AM, 6–7 PM and
    8–10 PM EST, while the "Data-Backed Time Windows" section lists 9–10 AM, 12–1 PM, 6–7 PM
    and 10–11 PM with no further time-zone statement. No dataset, sample, definition of
    engagement or method is provided; the site sells an AI content tool.
  - Treat the windows and multipliers as unverified marketing claims.
- **Pseudoface**, "How to Get Featured on Fansly FYP: Data-Backed Strategies..." (vendor guide,
  Tier 3; dated 20 October 2026;
  <https://www.pseudoface.com/guides/platforms-account-ops/fansly-ops/fansly-fyp-promotion-strategies>).
  - Claims to analyse "over 250,000 public Reddit threads" from real Fansly creators
    (2025–2026) and explicitly caveats self-selection and recall bias. Recommends posting 2–4
    short FYP videos daily, roughly 3–5 hours apart (elsewhere 3–4 hours), and says variable
    schedules and dumping a backlog are associated with lower median reach growth.
  - Gives no clock-time windows and no reproducible sample definition, coding method or
    effect sizes. The timing advice is frequency/spacing guidance, not time-of-day evidence.
- **Postpone**, "Best Time to Post on r/fansly" (commercial Reddit scheduler, Tier 2–3;
  accessed 18 December 2026; <https://www.postpone.app/best-time-to-post-on-reddit/r/fansly>).
  - Analyses "top posts" from r/fansly, the general/official Fansly subreddit (180.4k members,
    created January 2021; top posts average about 89 upvotes at access). This is not the
    creator-focused r/Fansly_Advice community and not Fansly platform data.
  - Reports best time Monday 17:00–18:00 Eastern (America/New_York). Top five listed slots:
    Monday 17:00, Sunday 21:00, Sunday 22:00, Wednesday 21:00, Saturday 23:00. Per-day top
    hours: Monday 17:00, Tuesday 22:00, Wednesday 21:00, Thursday 22:00, Friday 17:00,
    Saturday 23:00, Sunday 21:00. The page says engagement is highest on Wednesday by day.
  - The page sampled top posts, not a random or held-out set of posts, and the fetched text
    does not state the sample window, exclusion of removed posts, or whether time-zone
    normalization was applied to each post. Selection on top posts makes the peak slot
    descriptive of where successful posts clustered, not proof that posting then causes
    success.

### 3.5 NSFW Reddit guidance: one vendor and one community thread

**Social Rise**, "Subreddit Analysis: Get the Best Time to Post on Reddit" (commercial
Reddit-promotion vendor, Tier 3; dated 15 April 2025; <https://social-rise.com/subreddit-analysis>).

- Sells OnlyFans promotion and Reddit scheduling tools. The article has a dedicated "Best
  times to post NSFW content to Reddit" section.
- Claims the best NSFW window is Monday 06:00–08:00 US Central, weekends 06:00–10:00, and
  that evenings produce fewer initial upvotes despite assumptions about NSFW audiences being
  more available after work. The NSFW section says the best time "stays the same regardless of
  whether or not the posts are NSFW", so this is the vendor's general Reddit window applied to
  NSFW, not a separate NSFW measurement.
- Says its per-subreddit tool uses days and times of the top 1,000 posts in the past year.
  The article's overall recommendation is not tied to a disclosed sample, outcome rate,
  comparison with random posting times, or out-of-time test. It also says the platform data
  "says yes" that timing makes a huge difference without showing the effect size.
- Contradicts both the OnlyFans evening consensus and adult-platform viewer peaks. The
  contradiction is unresolved: different platform, audience, outcome and likely selection
  effects. Do not adopt the 06:00–08:00 window as a Tidewatch claim.

**r/NSFWCreatorsSupport**, "When Should I Post? (Day & Time)", 8 March 2024
(<https://www.reddit.com/r/NSFWCreatorsSupport/comments/1b9k1nv/when_should_i_post_day_time/>).

- A practitioner post suggests thinking about when viewers have time to watch: first thing in
  the morning, lunch break, after dinner, and before sleeping (all US-day framing, no time
  zone stated). Says Friday and Saturday nights can be slower because people go out, and
  holidays can be good. One 2025 reply prefers evening after TV/work.
- Generic, unsourced advice; useful only as an example of a practitioner heuristic that
  disagrees with Social Rise's early-morning claim.

### 3.6 Peer-reviewed context: methods and what they do not show

- **Corradini et al. (2021), "Investigating the phenomenon of NSFW posts in Reddit"**,
  *Information Sciences* 566:140–164. DOI: <https://doi.org/10.1016/j.ins.2021.01.062>.
  Open PDF: <https://iris.univpm.it/bitstream/11566/287167/3/InfSci20_doi.pdf> (read 18
  December 2026).
  - Compares SFW and NSFW Reddit posts and authors: NSFW posts are published in fewer
    subreddits, receive lower scores and fewer comments; NSFW authors tend to publish more
    posts in fewer subreddits; NSFW subreddits receive fewer comments. It is a structural and
    network analysis.
  - Full-text search found no time-of-day, weekday, hour or posting-time analysis. Cite it for
    the structure of NSFW Reddit, not for timing.
- **Understanding the Complexities of Responsibly Sharing NSFW Content Online** (ICWSM 2026),
  DOI: <https://doi.org/10.1609/icwsm.v20i1.42683>. Abstract read via OpenAlex 18 December
  2026.
  - Examines the top 15 NSFW-restricted subreddits by size: users redirect readers to private
    or specialist platforms (Telegram, Kik, OnlyFans), trade images, and show linguistic cues
    linked to non-consensual content; trains a classifier.
  - Not a timing study. Confirms NSFW subreddits function as a "social springboard" to
    subscription platforms, relevant to why creators cross-post.
- **Vallina, Castro & Tyson (2023), "Cashing in on Contacts: Characterizing the OnlyFans
  Ecosystem"**, WWW '23. DOI: <https://doi.org/10.1145/3543507.3583210>. Open PDF via IMDEA
  Networks: <https://dspace.networks.imdea.org/bitstream/handle/20.500.12761/1702/www_23_cashing_contacts.pdf>
  (read 18 December 2026).
  - Crawls OnlyFans creator accounts and third-party platforms linked from them; finds
    creators rely on an ecosystem of social-media and link-aggregation platforms to promote
    profiles and monetise.
  - Full-text search found no hourly, weekday, posting-frequency or scheduling analysis. It
    supports the context that OnlyFans growth depends on audience accumulation and external
    promotion, not timing advice.
- **Warin, Gott & Graham (2025), "Planetary sex markets: camming, OnlyFans and the
  globalization of sex work"**, *Porn Studies*. DOI:
  <https://doi.org/10.1080/23268743.2025.2512825>. Hybrid open access (CC BY-NC-ND).
  - Full text could not be fetched (publisher anti-bot challenge; Royal Holloway repository
    returned 403). Abstract read via OpenAlex and a Fairwork/Oxford Internet Institute blog
    summary dated 29 July 2025 were read; treat details from the blog as summary-level.
  - Abstract: platforms connect workers and clients across geographic space and create
    "planetary labour markets"; empirically examines labour and skill arbitrage, economic
    inclusion/exclusion, and temporality.
  - Blog summary says workers may need to adjust sleep schedules to align with US client
    demand. That is qualitative evidence that time-zone work is a real creator-strategy issue,
    not an estimate of best posting hours.
- **Hamilton, Barakat & Redmiles (2022), "Risk, Resilience and Reward: Impacts of Shifting to
  Digital Sex Work"**, CSCW 2022. DOI: <https://doi.org/10.1145/3555650>. Full text read via
  arXiv PDF (2203.12728) 18 December 2026.
  - 34 qualitative interviews with sex workers across seven countries in the Global North.
    Online-only work improved financial and physical well-being for some, but introduced
    digital and mental-health risks from greater public visibility across more platforms.
  - No posting-time or scheduling findings; "schedule" in the text refers to booking
    interviews. Useful for safety and privacy context in
    [`trans-sex-worker-online-strategies.md`](trans-sex-worker-online-strategies.md).
- **Bonifacio et al. (2025), "Self-Promotion Practices and Context Collapse Management of
  Adult Content Creators on OnlyFans"**, CSCW 2025. DOI: <https://doi.org/10.1145/3701206>.
  Abstract read via Semantic Scholar 18 December 2026.
  - Semi-structured interviews with 15 OnlyFans creators: OnlyFans has key limitations that
    push creators to self-promote on other platforms and manage boundaries/context collapse.
    Not a timing study; full text not inspected.
- Other OnlyFans/NSFW studies screened at abstract level (including "Nudes? Shouldn't I charge
  for these?" CHI 2023, "OnlyFans as gig-economy work" *Porn Studies* 2022, "Sexual Attitudes
  and Characteristics of OnlyFans Users" *Archives of Sexual Behavior* 2022) did not report
  hourly posting outcomes. They are not cited as timing evidence.

### 3.7 Evidence summary table

| Source (date) | Tier | Data / method | Timing result | Main limitation |
| --- | --- | --- | --- | --- |
| Pornhub Year in Review (2025-12-03) | 1 for site traffic | Global platform traffic, observational | Low 03:00–06:00; high 22:00–midnight, peak 23:00; Sunday highest day | Viewer traffic only; no time-zone convention stated; no error bars |
| Pornhub Fappyhour (2015) | 1 for US site traffic | US platform traffic, observational | Peak 22:00–midnight; low 02:00–06:00; Fri/Sat late dip then 02:00–03:00 rebound | 2015; US site-wide; not creator ROI |
| Morichetta et al. (2021) | 1 for ISP traffic | ~15,000 broadband subscriptions, HTTP traces, Oct 2016 reference month, single country | Peaks 14:00–16:00 and 21:00–midnight; low from 04:00; Saturday evening dip; weekend/Monday morning rise | 2016; home broadband; not creators/posts; time zone unstated |
| OnlyFans guides (FanChecked, FanClaw, Supercreator, HerFans, MyOFCoach; 2026) | 3 (some claims 4) | Commercial content, no dataset | Mostly 18:00–24:00 audience local; weekends/Sunday stronger; some oversized lift claims | Undisclosed methods; sales incentives; contradictory details |
| Infloww (undated, accessed 2026-12-18) | 3 | Vendor blog, no dataset | No universal best time; own analytics beat published averages | Assertion only; vendor sells analytics |
| Fansly official docs (2024–2026) | 1 for mechanics | Product documentation | No universal hours; use own "When Your Audience Watches" and Top FYP Media; predictable schedule; overposting can hurt | No aggregate timing data; creator-specific stats private |
| Fansly/NSFW creator threads (2022–2026) | 3 | Anecdotes, small reply counts | Split between morning/night/afternoon/US-evening/03:00 slots; agree on audience and consistency | Self-selected; tiny samples; no outcome measurement |
| Sozee (2026-05-17, archived) | 4 | Vendor SEO article, no method | 9–10 AM, 12–1 PM, 6–7 PM, 10–11 PM; "2–3x engagement"; Wed/Fri strongest | Internally inconsistent; archived/redirected; no data |
| Pseudoface (2026-10-20) | 3 | Claims >250,000 public Reddit threads, self-selected | Post 2–4 FYP videos daily spaced 3–5 hours; no clock hours | No sample definition or effect size; admits self-selection/recall bias |
| Postpone r/fansly (accessed 2026-12-18) | 2–3 | Top-post analysis of r/fansly, Eastern time | Top slot Monday 17:00–18:00 ET; top five mostly Sunday/Wednesday/Saturday nights | Selected top posts only; method window undisclosed; general subreddit, not creator platform |
| Social Rise (2025-04-15) | 3 | Vendor article; tool uses top 1,000 posts/year per subreddit | Claims NSFW best Mon 06:00–08:00 US Central; weekends 06:00–10:00 | No sample, effect size or holdout; contradicts other sources |
| Corradini et al. (2021) | 1 | SFW/NSFW Reddit structure analysis | No timing analysis located | Does not test hour |
| Vallina et al. (2023) | 1 | OnlyFans ecosystem measurement | No timing analysis located | Does not test hour |
| Warin et al. (2025) | 1 (qualitative) | Qualitative research on global platform sex work | Time zones shape work and sleep schedules (abstract/blog) | Full text not fetched; no timing effect estimate |
| Hamilton et al. (2022) | 1 (qualitative) | 34 interviews, 7 countries | No timing findings | Different research question |

## 4. What this means for Tidewatch and creators

- **Treat NSFW timing suggestions as audience-activity hypotheses, not proven posting-time
  effects.** There is no external effect size to quote for NSFW communities. Tidewatch should
  label NSFW best-time outputs by data source and confidence, and avoid product copy that
  implies a studied universal peak.
- **For a Fansly creator, start with the platform's own analytics, not a copied clock time.**
  Check the Creator Hub "When Your Audience Watches" chart and Top FYP Media statistics,
  identify the audience's main time zones, then pick a small number of predictable slots and
  keep them stable long enough to read. This matches Fansly's official guidance and the
  broad creator-thread consensus; the specific hours are still a personal experiment.
- **Do not overpost to chase the FYP.** Fansly's official documentation says consistency does
  not always mean multiple posts a day and that overposting can harm FYP performance.
  Third-party spacing advice (2–4 posts daily, hours apart) is unsourced and should not be
  presented as a platform rule.
- **Keep OnlyFans, Fansly and NSFW Reddit advice separate.** OnlyFans guides assume a
  subscription feed plus external promotion; Fansly adds an internal FYP; NSFW subreddits
  have their own launch/hot-page and moderation dynamics. A claim from one cannot be
  transferred to another by default.
- **On NSFW Reddit, community-specific activity still matters most.** The only NSFW-specific
  clock claim found (Social Rise: Monday 06:00–08:00 US Central) is unvalidated and conflicts
  with both the evening-consensus guides and viewer-traffic data. Treat it as a hypothesis,
  not a default recommendation.
- **For trans sex workers and other creators with safety needs, timing advice should respect
  privacy and capacity.** Qualitative research highlights cross-time-zone demands and the
  risks of greater public visibility; scheduling and predictable windows can reduce the need
  to be continuously online, but should not require disclosing personal schedules or working
  unsocial hours indefinitely.

## 5. Gaps and search limitations

- **No direct peer-reviewed study of NSFW posting times was located.** Searches covered
  general web search (via DuckDuckGo HTML and Jina), OpenAlex, Semantic Scholar, arXiv,
  publisher pages and the 2026 research note in
  [`reddit-posting-times.md`](reddit-posting-times.md). Direct search engines were rate-limited
  or blocked at times, and publisher anti-bot pages blocked two full texts (Warin et al.
  2025) and incomplete extraction for others. Absence of evidence here is not proof that no
  study exists.
- **No public Fansly aggregate hour data exists to our knowledge.** Fansly's own docs point
  creators to private account analytics. No Fansly-wide "best time to post" report was found.
- **Pornhub's time-zone convention** for the 2025 Year in Review was not confirmed; only the
  2015 post explicitly discusses hours in a US frame.
- **Vendor and tool analyses are selected and unaudited.** Postpone analyses top posts; Social
  Rise uses top posts; Pseudoface uses self-selected Reddit threads; Sozee and similar articles
  disclose nothing. Their agreement or disagreement is weak evidence.
- **Open questions.**
  - Does FYP distribution in Fansly have a measurable hour-of-day effect after controlling
    for audience time zone and content type?
  - Does NSFW Reddit initial velocity (hot-page launch) favour different hours than
    long-run upvotes, and does that differ for creator-promo versus fan-shared posts?
  - How do platform changes (age verification, regional restrictions, FYP algorithm updates)
    shift NSFW viewer activity and creator reach?
  - Do creator-authorized aggregate analytics show consistent within-creator effects of
    posting-time changes? Only platform or creator panel data can answer this credibly.

## 6. Appendix: Tidewatch internal observations (not external evidence)

These figures come from Tidewatch's own snapshots and backtests run on 17 December 2026;
the bookkeeping was corrected on 24 December 2026 after a read-only audit. They are recorded
here so the numbers are not lost and are explicitly **not** external research. They describe
Tidewatch's public sample at that date, not NSFW social media in general.

- **Snapshot:** `origin/data` at commit `a838450`, snapshot `2026-12-17T19:59Z`; 68
  subreddits tracked (30 general, 29 feminine NSFW, 9 masculine NSFW); 69 JSON files in the
  extraction. The same snapshots were read from `site/data/reddit` at the time. Commit `a838450`
  was later force-pushed off `origin/data`; verify that the object or an archived copy is available
  before re-running these figures.
- **Volume:** across 38 NSFW community snapshots, 70,739 posts read and 64,309 eligible
  (feminine 51,399/46,390; masculine 19,340/17,919; median eligible per community 1,615,
  corrected from 1,663). 35/38 snapshots had removal information (27/29 feminine, 8/9 masculine;
  `transdoms`, `transpinays` and `ftmporn` had no removal lookup; corrected from 36/38).
- **Removal rates:** among the 61,792 posts in the 35 snapshots with removal lookup (all
  non-AutoModerator), 4,347 had a removal signal (7.03%): feminine 3,368/47,628 (7.07% across
  27/29 communities), masculine 979/14,164 (6.91% across 8/9). Removed posts are marked
  `excludeFromPerformance`, so none of the 64,309 eligible posts carries a removal flag; the earlier
  wording "7.0% of eligible NSFW posts" named the wrong denominator.
- **Reliability and fallback:** with a 48-hour cutoff, upvotes and Europe/Madrid, 34/38 NSFW
  communities had trust weight 0 or no trust data; only 4 communities had positive trust weight,
  maximum 0.262, none reaching 1/3. Most recommendations therefore fell back to activity-based
  ranking. With the analyzer's default 24-hour cutoff and engagement metric, 33/38 had trust 0
  (5 positive, maximum 0.283); neither setting reaches 1/3.
- **Top-hour spread:** reported top hours varied by community (22:00 for six communities,
  15:00 for four, remaining spread across other hours). Top weekdays: Monday 8, Friday 8,
  Tuesday 6, Thursday 6, Wednesday 5, Saturday 4, Sunday 1.
- **Backtest (`upvotes`, top 18, Europe/Madrid, 48h cutoff, all 38 NSFW communities, 113
  cases):** same-poster Tidewatch score 0.500 (t −0.09) versus random 0.501; beat-own-usual
  50.1% versus 49.5% (t 0.55); any-post score 0.521 (t 3.28), explained by habitual posters
  rather than timing. Original 13 communities: 53.1% beat-own versus 49.8% (t 1.96). New 25
  communities: 48.6% versus 49.3%; same-poster 0.496; any-post 0.518 (t 2.52).
- **Interpretation:** in this sample, Tidewatch's current NSFW timing signal is close to
  random and most NSFW communities rely on fallback ranking. This reinforces the case for
  low-confidence labels and audience-data-first advice, but it is internal evidence and does
  not substitute for external studies.
