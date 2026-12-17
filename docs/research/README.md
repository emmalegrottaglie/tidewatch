# Tidewatch research library

This folder holds research notes for agents and maintainers working on Tidewatch. Each note
collects primary evidence, labels its confidence, states its limitations, and translates findings
into concrete implications for the tool.

Compiled 17 December 2026.

## Documents

| Document | Scope | Compiled | Next review | Status |
| --- | --- | --- | --- | --- |
| [`posting-time-sources.md`](posting-time-sources.md) | Detailed source review behind the Tidewatch methodology paper: posting time on Reddit and comparable platforms, statistical methods, commercial tools as contrast, unverified sources and open questions | 30 November 2026 | June 2027 | Stable reference; older source review |
| [`reddit-posting-times.md`](reddit-posting-times.md) | Synthesis of the 2026 Reddit posting-time evidence (KissMyPost 2026 and Syften 2026) with older research, confidence levels and Tidewatch actions | 17 December 2026 | June 2027 | New; vendor studies are recent and may be corrected |
| [`trans-sex-worker-online-strategies.md`](trans-sex-worker-online-strategies.md) | Safety-first research on online posting strategies for trans sex workers, platform moderation, privacy, legal and payment context, and Tidewatch implications | 17 December 2026 | June 2027, or sooner if Reddit rules or Tidewatch NSFW features change | New; evidence base is thin and partly dated |

Related project documents outside this folder:

- [`../methodology.md`](../methodology.md) — the methodology paper for Tidewatch's scoring,
  evaluation and limitations.
- [`../../README.md`](../../README.md) — project overview, data pipeline and code map.

## How to read the evidence

**Evidence tiers** (used across the two December 2026 notes):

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
- **No external evidence covers NSFW or small communities.** Both 2026 studies exclude or lack
  them. Tidewatch's own snapshots and out-of-time backtest are the only direct evidence for the
  trans creator communities it tracks. In the November 2026 snapshots, 12 of 13 fell back to
  audience activity because no hour cleared the per-subreddit reliability bar for the same poster.
- Tidewatch should keep per-community estimates, label fallback results as "community activity"
  rather than proven best times, add a top-tail metric alongside mean rank, show removal rates
  next to timing, and keep validating out of time.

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
  - a peer-reviewed study on Reddit posting time, NSFW communities, or trans sex workers' online
    work is published;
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
