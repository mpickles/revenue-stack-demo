# Warehouse spec: ad click to closed deal, in SQL

Status: built in a cut form, Dec 8 2026 (owner's call). What exists: the generator, the answer key, Stage 1,
seven models in plain BigQuery SQL (warehouse/models/), four of the twelve questions (1, 9, 11, 12, in
warehouse/analyses/) and the portfolio page. Cut: dbt, Stage 2, eight marts, both attribution models, eight
questions and the deck. The rest of this file is the original plan, kept for the record.

This is the fifth part of the GTM system. It replaces the plan in
warehouse/README.md (DuckDB, plus a reporting agent). The agent stays cut.

One question runs through the whole build: which channels produce revenue,
not just leads?

## Who writes what
- Claude writes the data generator, the answer key and the grading script.
- Changed Dec 8 2026 (owner's call): Claude writes the SQL from here on, and
 the owner reads it, runs it and explains it. Before that the owner wrote
 Stage 1 q01 to q03 by hand in the console. The saved q01 to q10 files are
 Claude's. Nothing in this build is described as hand-written by the owner.
- Each stage starts with its course and ends with the owner explaining the
 work out loud, then naming the matching part of the platform he built at
 work.

## Stack
- BigQuery, free sandbox, datasets in the US region.
- dbt Core with the BigQuery adapter. New dependency, so it needs an OK
 first: it is the stack the owner has to explain in interviews. The version
 is pinned when it is added.
- The generator is plain Python, standard library only, fixed seed.

## The data (all made up, fixed seed, Dec 1 2025 to Nov 30 2026)
Roadwren, the same fictional company as the rest of the repo. Each table
copies the layout of the real export it stands in for.

| Source | Tables | One row is |
|---|---|---|
| Google Ads | campaign_stats | one campaign on one day: spend, clicks, impressions, conversions |
| Microsoft Ads | campaign_performance | the same, in Microsoft's column names and time zone |
| GA4 | events | one event, with its details nested the way the real export nests them |
| HubSpot | contacts, form_submissions | one contact; one form fill |
| Salesforce | lead, account, opportunity, opportunity_history, campaign_member, user | one record; history is one row per stage change |
| AI answer check | ai_citations | one engine, one week, one buyer question: whether the answer named Roadwren, which Roadwren page it linked, and which competitors it named (as Competitor A, B, C) |

AI search runs through the data like a real channel. Some GA4 sessions arrive
from chatgpt.com, perplexity.ai, gemini.google.com, copilot.microsoft.com and
claude.ai, a few of those visitors fill in the demo form, and some of those
leads become deals. ai_citations stands in for a weekly check of 20 fixed buyer
questions across three engines, the same shape Part 5 of the GTM system
(docs/spec-ai-search.md) would produce for real. A week an engine could not be
reached is logged as unreachable and never counted as zero.

Size: big enough that a careless join is visible in the totals, small enough
for the free tier. About 12 campaigns, 300,000 events, 9,000 leads, 1,400
opportunities, 12 reps.

## Problems planted in the data on purpose
Each one has a count in the answer key. The owner has to find it, handle it
in a model, and write one line on how.

1. Duplicate leads: same email with different capitals or spaces, and the
  same person on two forms.
2. Leads with no source, and leads whose click ID was lost.
3. One lead with touches from several channels.
4. One account with several opportunities, so a careless join double counts
  revenue.
5. Opportunities with no matching lead, and leads with no account.
6. Opportunities that move back a stage, and ones that go lost and then won.
7. Google Ads, Microsoft Ads and Salesforce on three different time zones,
  so days and months do not line up.
8. Ad platforms restating the last seven days of numbers on a later load.
9. Campaign days with zero spend or zero leads, so a rate divides by zero.
10. Test records, internal emails and free email domains.
11. GA4 events with no session ID, and duplicate events.
12. Google Ads counting more conversions than there are leads in the CRM.
13. AI search hidden in other channels: AI referrals land in HubSpot as
  plain Referral, and some arrive with no referrer at all, so they look like
  Direct. Counting AI search means reclassifying by the GA4 source.
14. What the buyer says against what tracking recorded. The demo form asks
  "How did you hear about us?" (heard_from in HubSpot, Heard_From__c in
  Salesforce; optional, so about half the demo leads leave it blank, and
  the calculator form does not ask). More leads answer "AI assistant" than
  tracking files under AI search: most of them sit under Direct, Organic
  Search and Paid Search, because the buyer met Roadwren in an AI answer and
  came back later by typing or searching the name. Reclassifying by source
  (planted 13) does not find these. Only the answer does.

## How every query is done, from Stage 1 on
Four steps, said out loud, the way a live coding round is graded:
1. Clarify: which records count, which time zone, what happens on a tie.
2. Say the grain: what one row of the answer is.
3. Write it.
4. Check it: does the total match the raw count, did a join double
   anything, what happens with a NULL or a zero.

Learning order inside each pattern: see a worked example, then fill in a
skeleton with blanks, then write it from a blank editor. Hints follow the
same three steps, one at a time, only when asked.

## Stage 1: basics
Course first: SQLBolt lessons 1 to 12 (13 to 18 change tables, which
analysis never does). Then DataLemur tutorial lessons 205, 206, 208, 209,
210 and 212 (distinct, arithmetic, division, NULL, CASE, dates).
Ten questions on the raw tables, written by hand in the BigQuery console,
saved in warehouse/drills/stage1/. Select, filter, group, join.
Examples: spend by platform by month; leads by source; won deals by rep.

## Stage 2: advanced patterns
Course first: Kaggle Advanced SQL.
One saved query per pattern, in warehouse/drills/stage2/. Each is also run
again later as a timed drill from a blank editor.

- Top N per group, and second highest
- Dedupe, keep the latest row
- Running total, rolling 7-day average, month over month change
- Funnel conversion, step by step
- Cohort retention
- Time between events; first and last touch per person
- Grouping events into sessions
- Self join; pivot
- Nested GA4 fields pulled out with UNNEST
- A join that doubles the total, found and fixed

Time bars, blank editor, no AI: dedupe in 10 minutes, first-touch
attribution in 15, cohort funnel conversion in 20.

Unseen tables: 20 DataLemur problems, 15 minutes each, blank editor, no
AI, on tables never seen before. Interviews hand over a new schema; the
Roadwren drills alone do not train that.

Redo from blank: each Stage 1 and Stage 2 query is written again from a
blank editor a week after it first passed. Spaced recall is what makes it
stick under pressure.

Python, two drills, the two tasks GTM coding rounds give most often:
- Enrichment script: read a CSV of leads, call an enrichment API for each,
  write the results to a new CSV. The API sometimes fails or times out.
- JSON parsing: pull the needed fields out of a nested API response where
  some fields are missing or null.
Claude writes the fake API and the grader; Max writes the script. Plain
Python, standard library only. Bar: it runs and the output is right, on
the messy cases too. Saved in warehouse/drills/python/.

Mock rounds: Claude plays the interviewer on a new schema, 30 minutes, out
loud, with a gap left in the prompt on purpose. Scored on the four steps
above, not just the answer. One after Stage 2, one before applying.

## Stage 3: dbt
Courses first: dbt Fundamentals, then dbt's "How we structure our dbt
projects" guide. Then read one public project line by line.

Layout, in dbt's own naming:
- staging: one model per source table, rename and cast only
- intermediate: dedupe, sessions, touches, joins
- marts: the tables below

| Mart | One row is |
|---|---|
| fct_ad_spend_daily | one platform, campaign and day, both platforms in one layout |
| dim_leads | one person, after dedupe |
| fct_touches | one marketing touch on one lead |
| fct_opportunities | one opportunity |
| fct_opportunity_stages | one opportunity entering one stage |
| mart_funnel | one channel, segment and month: lead to opportunity to won |
| mart_attribution | one opportunity and channel, credit under first touch and last touch |
| mart_cac_payback | one channel and month: spend, new customers, cost each, months to pay back |
| mart_pipeline_coverage | one quarter: open pipeline by stage against target |
| mart_sales_cycle | one segment and quarter: days from created to closed |
| mart_rep_performance | one rep and quarter, with the mix of leads the rep was given |
| mart_score_bands | one lead score band: how often it wins |
| mart_speed_to_lead | one response time band: how often it wins |
| mart_conversion_gap | one day and platform: conversions per ad platform, per GA4, per CRM |
| mart_ai_search | one engine and week: visibility score, share of voice and citation share (the standard AI visibility metrics), next to AI search sessions, leads, pipeline and won revenue that week |

Tests: unique and not null on every key. Relationships on every foreign
key. Accepted values on stage and channel, with "AI search" as its own channel. Plus these, written by hand:
- every lead is counted once
- each attribution model hands out exactly 100 percent of each opportunity
- spend in the mart equals spend in raw
- won revenue in the mart equals won revenue in raw
- no opportunity closes before it was created

## Stage 4: business questions
Each gets a query on the marts, a written answer, and one line on what the
data cannot tell you. Saved in warehouse/analyses/.

1. Which channels produce revenue, not just leads?
2. What is the acquisition cost and payback time by channel?
3. Where does the funnel leak, by stage and by segment?
4. Is there enough pipeline to hit next quarter's target?
5. Does the lead score predict winning?
6. Did the sales cycle get longer, and for which deals?
7. Does a faster first response change the win rate?
8. Which reps do well once you account for the leads they were given?
9. Google Ads reports more conversions than the CRM has leads. Why?
10. Budget is cut 20 percent. What goes under first touch, and does last
  touch disagree?
11. Is AI search a revenue channel? Its leads, pipeline, won revenue and
  sales cycle against organic search, and whether weeks with more AI answers
  naming Roadwren bring more AI search leads.
12. How much AI search does tracking miss? Leads that answered "AI
  assistant" against leads tracked as AI search: how many are in both, in
  one only, and which tracked channels the answer-only leads sit under.

Then a 6-slide deck on question 1, and a page for the build on the
portfolio site as the fifth part of the GTM system. The page says the data
is made up.

## Acceptance checks
| Check | Pass bar |
|---|---|
| Generator | Same seed, same data. Its own unit tests pass |
| Planted problems | The owner's count for each of the 14 matches the answer key |
| Stage 1 and 2 drills | Each saved query returns the answer key's figure |
| Time bars | All three met, blank editor, no AI |
| Unseen tables | 20 DataLemur problems solved inside 15 minutes each, no AI |
| Redo from blank | Every Stage 1 and 2 query passes again a week later, from a blank editor |
| Python drills | Both scripts pass the grader, including the failed calls and missing fields |
| Mock rounds | Two done; the second scores clarify, grain and check on every question |
| dbt build | Every model builds and every test passes |
| Hand-written tests | All five pass, and each fails when its bug is put back |
| Funnel | Lead, opportunity and won counts by channel match the answer key |
| AI search | AI search sessions, leads and won deals, and the weekly share of answers naming Roadwren, match the answer key |
| Self-reported source | Leads that answered, leads that said AI assistant, and the split of those by tracked channel match the answer key |
| Attribution | 100 percent of opportunities credited under each model |
| Twelve questions | Each has a query, an answer and a stated limit |
| Explain it | Each mart explained aloud without notes: grain, joins, tests |

## Limits
- The data is made up, so every finding is one the generator planted. The
 build proves the modelling is right. It proves nothing about a real market.
- The self-reported answer is the buyer's memory, not a record. It is
 optional, so the leads that answer are not a random sample, and one choice
 per lead hides buyers who used several channels. It is read next to
 tracking, never in place of it.
- Two attribution models only. Nothing here settles which one is right.

## Open questions for the owner
1. CI cannot reach a BigQuery sandbox without a stored key. Proposed: CI
  runs the generator's tests and checks the dbt project parses; the full
  build runs on the owner's machine. OK?
2. BigQuery sandbox tables expire after 60 days. Proposed: one command
  reloads everything from the generator. OK?
