# Tidewatch research library

This folder holds research notes for agents and maintainers working on Tidewatch. Each note
collects primary evidence, labels its confidence, states its limitations, and translates findings
into concrete implications for the tool.

Compiled 17 December 2026; updated 24 December 2026.

## Documents

| Document | Scope | Compiled | Next review | Status |
| --- | --- | --- | --- | --- |
| [`posting-time-sources.md`](posting-time-sources.md) | Detailed source review behind the Tidewatch methodology paper: posting time on Reddit and comparable platforms, statistical methods, commercial tools as contrast, unverified sources and open questions | 30 November 2026 | June 2027 | Stable reference; older source review |
| [`reddit-posting-times.md`](reddit-posting-times.md) | Synthesis of the 2026 Reddit posting-time evidence (KissMyPost 2026 and Syften 2026) with older research, confidence levels and Tidewatch actions; NSFW gap linked to the NSFW note | 17 December 2026 (cross-linked 18 December 2026) | June 2027 | Stable synthesis; vendor studies are recent and may be corrected |
| [`nsfw-social-media-posting-times.md`](nsfw-social-media-posting-times.md) | External evidence on NSFW social-media posting times: Pornhub and ISP viewer-traffic data, OnlyFans guides, Fansly official mechanics and creator threads, third-party Fansly tools, NSFW Reddit guidance, peer-reviewed context, gaps and a separate internal appendix | 18 December 2026 (appendix corrected 24 December 2026) | June 2027 | Current synthesis; direct peer-reviewed posting-time evidence not found; several sources are vendor/practitioner claims |
| [`trans-sex-worker-online-strategies.md`](trans-sex-worker-online-strategies.md) | Safety-first research on online posting strategies for trans sex workers, platform moderation, privacy, legal and payment context, and Tidewatch implications; timing cross-linked to the NSFW note | 17 December 2026 (cross-linked 18 December 2026) | June 2027, or sooner if Reddit rules or Tidewatch NSFW features change | Stable; evidence base is thin and partly dated |

Related project documents outside this folder:

- [`../methodology.md`](../methodology.md) — the methodology paper for Tidewatch's scoring,
  evaluation and limitations.
- [`../integrity-and-bookkeeping.md`](../integrity-and-bookkeeping.md) — mandatory rules for source
  records, trusted baselines, double-checking and guarding against data poisoning.
- [`../../README.md`](../../README.md) — project overview, data pipeline and code map.
- [`../../AGENTS.md`](../../AGENTS.md) — short entry point for agents working in this repository.

## How to read the evidence

**Evidence tiers** (used across the December 2026 notes):

| Tier | Meaning |
| --- | --- |
| 1 | Peer-reviewed research, platform primary sources (code, rules) or official legal/policy text |
| 2 | Community-led or vendor observational studies with disclosed methods and data limitations |
| 3 | Practitioner, advocacy or community guides |
| 4 | Claims that could not be verified in a primary source; not used as evidence |

`posting-time-sources.md` uses a different structure: entries A1–A16 and B1–B6 are verified
sources with pinpoint locations, C1–C4 are commercial tools used as contrast only, and D lists
sources that could not be verified and are not used as evidence.

**Confidence labels** are a judgement about the strength and consistency of evidence, not about
whether a finding is convenient:

- **High** — replicated across strong, preferably independent designs or primary sources.
- **Moderate** — several sources agree, but samples are small, narrow, observational, self-reported
  or partly vendor-run.
- **Low** — single, small or indirect source.
- **Very low** — speculative or unverified.

## What the research says, in brief

**On Reddit posting times** (see `reddit-posting-times.md`):

- Timing is a real but modest factor. In the largest 2026 study (KissMyPost), a subreddit's own
  best four-hour window was associated with 10.5 top-10% posts per 100, against 9.6 at average and
  8.3 in the worst window; its busiest window was only +1.9% and usually far from the best hours.
- Best hours are community-specific. A pooled 12:00–16:00 UTC window did worse (+7.4%) than
  choosing each subreddit's own prior-year best hours (+9.6%), and 83% of subreddits had their
  best and busiest windows at least three hours apart.
- Day of week matters little; hours matter more. Reply timing in Syften's 12 technical subreddits
  was concentrated in the first 24 hours, and the busiest window was slightly negative for
  receiving a reply after adjustment.
- **No direct external posting-time study covers NSFW or small communities.** Both 2026 studies
  exclude or lack them. Tidewatch's own snapshots and out-of-time backtest are the only direct
  evidence for the trans creator communities it tracks. In the November 2026 snapshots, 12 of 13
  fell back to audience activity because no hour cleared the per-subreddit reliability bar for the
  same poster. Adjacent external NSFW evidence is in `nsfw-social-media-posting-times.md`.
- Tidewatch should keep per-community estimates, label fallback results as "community activity"
  rather than proven best times, add a top-tail metric alongside mean rank, show removal rates
  next to timing, and keep validating out of time.

**On NSFW social media and Fansly posting times** (see `nsfw-social-media-posting-times.md`):

- **No peer-reviewed study directly estimates posting-hour effects for NSFW Reddit, Fansly or
  OnlyFans.** Adult-platform viewer traffic shows a late-evening peak (about 22:00–midnight) and
  an early-morning trough (about 02:00–06:00); a 2016 ISP study adds an afternoon peak near
  14:00–16:00. These measure viewing, not creator post ROI.
- **OnlyFans commercial guides mostly converge on evenings in the audience's time zone
  (roughly 18:00–24:00 local), with weekends/Sunday often stronger, but disclose no dataset.**
  One analytics vendor (Infloww) says there is no universal best time and own analytics beat
  published averages.
- **Fansly's official guidance is audience-data-first and publishes no platform-wide peak
  hours.** Fansly has an internal FYP discovery feed; its Creator Hub points creators to their
  private "When Your Audience Watches" chart and Top FYP Media stats, recommends a predictable
  schedule, and warns that posting more can sometimes hurt FYP performance. Third-party Fansly
  guides give conflicting windows and mostly undisclosed methods. Creator threads disagree on
  clock times and agree on time-zone/audience dependence.
- **NSFW-Reddit-specific timing claims conflict.** A promotion vendor (Social Rise) claims
  Monday 06:00–08:00 US Central for NSFW Reddit, while practitioner posts list morning, lunch,
  after dinner and bedtime, and an r/fansly top-post tool points to Monday 17:00 ET. None is a
  controlled test. Peer-reviewed work on NSFW Reddit and OnlyFans describes structure,
  cross-platform promotion and global time-zone pressures, not best hours.
- For a Fansly creator, start with Fansly's own analytics, identify the audience's main time
  zones, keep a few predictable slots stable, and avoid copying OnlyFans, Reddit-vendor or
  unsourced third-party clock windows. The note's appendix keeps internal Tidewatch NSFW
  observations separate from external evidence.

**On online posting for trans sex workers** (see `trans-sex-worker-online-strategies.md`):

- Online work can be a safer, more autonomous option but brings documented risks: platform bans
  and shadowbanning, non-payment, harassment, impersonation, mental fatigue and fear of
  surveillance (Sinha 2026; Hacking//Hustling 2020).
- Sex workers and trans users both face disproportionate moderation, though studies rarely
  measure the intersection. Reddit's current rules prohibit harassment, privacy violations,
  non-consensual intimate media, minors-related content, deceptive impersonation, mislabelling
  NSFW content, illegal or prohibited transactions, spam and content manipulation.
- Practical strategies centre on control over visibility: choosing channels whose rules fit,
  separating identities, securing accounts, protecting images and metadata, planning for
  harassment and deplatforming, and being able to respond after posting. Timing is secondary and
  unstudied for this group.
- Tidewatch should be removal-first and privacy-preserving in NSFW creator analyses, label
  low-confidence scores honestly, avoid explicit text by default where feasible, never add
  evasion or shadowban-detection features, use non-stigmatising language, and signpost trusted
  legal and safety resources without claiming to be one.

## How agents should use these notes

All changes to these notes and to the data they describe are subject to the mandatory rules in
[`../integrity-and-bookkeeping.md`](../integrity-and-bookkeeping.md), summarised for agents in
[`../../AGENTS.md`](../../AGENTS.md). In addition:

1. **Check the evidence tier and confidence first.** Do not turn a single community survey or a
   vendor blog into a product claim.
2. **Prefer primary sources with pinpoint locations.** When adding a new claim, cite the page,
   section or table. If a source can only be seen through a search snippet, put it in an
   "unverified" section rather than relying on it.
3. **Keep product copy inside the evidence.** For Tidewatch, that means modest language about
   timing, no guarantees, no evasion features, and clear caveats for NSFW and small communities.
4. **Update all affected documents in the same change.** If scoring, copy, Reddit rules, or
   Tidewatch's analysed community list changes, update the relevant research note, the index
   summary, `docs/methodology.md` and `README.md` as needed.
5. **Do not add personal data or explicit examples.** Research notes must not contain identifying
   details of sex workers or clients, individual creator profiles, or explicit descriptions or
   links to explicit posts. Use aggregate findings and neutral wording.
6. **Respect the harm-reduction boundary.** Never convert safety guidance into evasion tactics,
   detection avoidance, or legal advice. Point readers to qualified local services for legal
   questions.

## Review schedule

- **Next scheduled review:** June 2027.
- **Trigger an earlier review if:**
  - Reddit changes its platform rules, NSFW labelling policy, or API/archive access;
  - KissMyPost (2026) or Syften (2026) issue material corrections or new data;
  - a peer-reviewed study on Reddit posting time, NSFW communities, Fansly, OnlyFans, or trans sex
    workers' online work is published, or Fansly, OnlyFans or Reddit change their feed, discovery,
    scheduling or NSFW rules in a way that affects posting-time advice;
  - a third-party Fansly or NSFW estimate is published with a disclosed method and sample;
  - Tidewatch adds new NSFW creator snapshots (25 NSFW trans creator subreddits were added in
    December 2026 and are not yet covered by the November 2026 backtest), changes its scoring,
    or adds features touching NSFW analyses;
  - a linked resource changes (Hacking//Hustling is an archive after its December 2024 sunset;
    Digital Defense Fund updates its guides periodically).
- **Review record:** add a dated line here and in the relevant document when a review is completed.

| Review date | Documents covered | Outcome |
| --- | --- | --- |
| 30 November 2026 | `posting-time-sources.md` | Initial source review completed. |
| 17 December 2026 | `reddit-posting-times.md`; `trans-sex-worker-online-strategies.md`; this index | Initial December 2026 compilation; two 2026 vendor timing studies reviewed; no new peer-reviewed timing study found under limited search. |
| 18 December 2026 | `nsfw-social-media-posting-times.md`; `reddit-posting-times.md`; `trans-sex-worker-online-strategies.md`; `docs/methodology.md`; this index | Added external NSFW/Fansly evidence note and cross-links; reviewed Pornhub, Morichetta et al. (2021), Fansly official docs, OnlyFans/Fansly guides, Postpone r/fansly, Social Rise and related peer-reviewed work; no direct NSFW/Fansly posting-time study found; internal Tidewatch NSFW observations recorded separately in the appendix. |
| 24 December 2026 | `nsfw-social-media-posting-times.md`; `docs/methodology.md`; `docs/integrity-and-bookkeeping.md`; `AGENTS.md`; this index; `README.md` | Read-only integrity audit of research notes and snapshots: research docs matched `origin/main`, seven cited DOIs matched their metadata, and local snapshots matched `origin/data` by SHA-256. Corrected appendix median eligible count (1,615), removal-information coverage (35/38), removal-rate denominator and reliability settings; corrected misstated recheck figures in `docs/methodology.md`; added mandatory integrity, source-bookkeeping and counter-poisoning rules. |

## Immediate follow-ups for Tidewatch (from the 17 December 2026 notes)

These are candidates, not yet implemented unless marked otherwise. Other agents should confirm
current code before changing anything.

- [ ] Re-run the backtest after the December 2026 addition of 25 NSFW trans creator subreddits
      and record results in `docs/methodology.md` and `README.md`.
- [ ] Audit NSFW analysis layout: move the removal note above the score, add a "community
      activity, not proven best time" label where trust is low, and consider click-to-reveal for
      "Popular words and phrases" and "Top posts" on NSFW analyses.
- [ ] Add a top-tail metric (share of posts reaching the subreddit's top decile) next to mean
      rank, and a chance-of-reply metric where comment data exists.
- [ ] Add privacy, safety and rights resource links with a non-legal-advice disclaimer.
- [ ] Add creator-relevant outcome checks (no-reply share, removal rate, survival after 36 hours)
      using only public aggregate data.
