# Four business questions, answered from the marts

The data is made up (Roadwren, fixed seed, Dec 1 2025 to Nov 30 2026). Every finding is one the generator planted. The answers show the modelling is right. They say nothing about a real market.

Each answer names its query, gives the figures, and ends with what the data cannot tell you.

## 1. Which channels produce revenue, not just leads?

Query: `q01_channels_revenue.sql`

| Channel | People | Opportunities | Won | Won revenue | Lead to won | Revenue per lead |
|---|---|---|---|---|---|---|
| Direct | 1,394 | 382 | 127 | $5,099,220 | 9.1% | $3,658 |
| Paid Search | 875 | 261 | 85 | $3,572,096 | 9.7% | $4,082 |
| No source | 2,850 | 277 | 87 | $3,261,560 | 3.1% | $1,144 |
| Referral | 2,462 | 234 | 68 | $2,957,700 | 2.8% | $1,201 |
| Organic Search | 741 | 215 | 75 | $2,693,080 | 10.1% | $3,634 |
| AI Search | 253 | 85 | 24 | $1,105,264 | 9.5% | $4,369 |
| Email | 124 | 35 | 9 | $360,924 | 7.3% | $2,911 |
| Other | 49 | 5 | 3 | $218,436 | 6.1% | $4,458 |
| Paid Social | 85 | 18 | 5 | $38,304 | 5.9% | $451 |

Answer: Referral and "No source" bring 60% of the people and win about 3% of them. Paid Search, Organic Search, Direct and AI Search each win 9% to 10%, and a lead from any of them is worth three to four times a Referral lead. Counting leads alone would rank Referral second. Counting revenue per lead ranks it seventh. Paid Search is the only channel with a cost in this data: $128,133 of spend, $1,507 per won deal.

What it cannot tell you: 2,850 people have no source at all, and they hold $3.3M of won revenue. Until that is fixed at the form, every channel's share is understated by an unknown amount. Channel is the first touch only. 118 opportunities have no lead and keep the opportunity's own source.

## 9. Google Ads reports more conversions than the CRM has leads. Why?

Query: `q09_conversion_gap.sql`

Answer: Google Ads reports 926 conversions for the year. Salesforce holds 662 leads with a Google click ID, 71% of Google's count. The gap is there every month, between 61% and 78%. One cause can be counted: 40 form fills came from a session that started with a Google ad click and still arrived with a blank click ID field. The lead exists, the click ID was lost on the way.

What it cannot tell you: the other 224. These tables cannot say how many are one person converting twice, a conversion Google counted on a different day (the ad account runs on New York time, the CRM on UTC), or a click ID lost before the form. Settling it needs Google's click-level conversion export, which is not in this data.

## 11. Is AI search a revenue channel?

Queries: `q11_ai_search.sql`, `q11b_visibility_by_engine.sql`

| | AI Search | Organic Search |
|---|---|---|
| People | 253 | 741 |
| Opportunities | 85 | 215 |
| Won deals | 24 | 75 |
| Won revenue | $1,105,264 | $2,693,080 |
| Lead to won | 9.5% | 10.1% |
| Average won deal | $46,053 | $35,908 |
| Average days to close | 42.2 | 47.8 |

Share of answers naming Roadwren, by engine, first half of the year then second half: ChatGPT 19.6% then 33.1%. Gemini 17.2% then 28.1%. Perplexity 36.0% then 49.4%. Two engine-weeks could not be reached and are left out, not counted as zero.

Answer: yes, a small one. AI Search wins at the same rate as Organic Search on a third of the people, with larger deals. It only shows up after the channel fix: 51 of these leads sat under Direct, and 156 HubSpot contacts sat under Referral.

What it cannot tell you: 24 won deals is a small number, so the deal size and cycle gaps may be noise. Visibility went up and leads went up over the same year. Nothing here tests whether one caused the other.

## 12. How much AI search does tracking miss?

Query: `q12_self_reported.sql`

Answer: 286 leads answered "AI assistant" to "How did you hear about us?". Tracking files 257 leads under AI Search. Only 48 leads are in both. The other 238 who said AI sit under Direct (99), Paid Search (54), Organic Search (53), Referral (14), Email (10), Paid Social (5) and Other (3): the buyer met Roadwren in an AI answer and came back later by typing or searching the name. By either signal, 495 leads touched AI search, and tracking alone sees 52% of them.

What it cannot tell you: the question is optional. 1,818 of 8,906 leads answered it, and they are not a random sample. The answer is the buyer's memory, and one choice per lead hides buyers who used several channels. It is read next to tracking, never in place of it.
