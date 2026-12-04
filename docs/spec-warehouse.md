# Warehouse spec: ad click to closed deal, in SQL

Status: draft. Waiting on the owner's OK. Nothing is built.

This is the fifth part of the GTM system. It replaces the plan in
warehouse/README.md (DuckDB, plus a reporting agent). The agent stays cut.

One question runs through the whole build: which channels produce revenue,
not just leads?

## Who writes what
- Claude writes the data generator, the answer key and the grading script.
- The owner writes every line of SQL: the drills, the dbt models and the
 tests. Claude reviews after, and never writes a model first.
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

## Stage 1: basics
Course first: SQLBolt, all 18 lessons. Then Kaggle Intro to SQL.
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

Tests: unique and not null on every key. Relationships on every foreign
key. Accepted values on stage and channel. Plus these, written by hand:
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

Then a 6-slide deck on question 1, and a page for the build on the
portfolio site as the fifth part of the GTM system. The page says the data
is made up.

## Acceptance checks
| Check | Pass bar |
|---|---|
| Generator | Same seed, same data. Its own unit tests pass |
| Planted problems | The owner's count for each of the 12 matches the answer key |
| Stage 1 and 2 drills | Each saved query returns the answer key's figure |
| Time bars | All three met, blank editor, no AI |
| dbt build | Every model builds and every test passes |
| Hand-written tests | All five pass, and each fails when its bug is put back |
| Funnel | Lead, opportunity and won counts by channel match the answer key |
| Attribution | 100 percent of opportunities credited under each model |
| Ten questions | Each has a query, an answer and a stated limit |
| Explain it | Each mart explained aloud without notes: grain, joins, tests |

## Limits
- The data is made up, so every finding is one the generator planted. The
 build proves the modelling is right. It proves nothing about a real market.
- Two attribution models only. Nothing here settles which one is right.

## Open questions for the owner
1. CI cannot reach a BigQuery sandbox without a stored key. Proposed: CI
  runs the generator's tests and checks the dbt project parses; the full
  build runs on the owner's machine. OK?
2. BigQuery sandbox tables expire after 60 days. Proposed: one command
  reloads everything from the generator. OK?
