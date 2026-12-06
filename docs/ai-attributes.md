# What Roadwren wants AI answers to say

Version 1, December 6, 2026. Roadwren is made up. Every line here comes from [`roadwren-brief.md`](roadwren-brief.md) or the pricing page. If the brief changes, this changes with it.

The field calls these **attributes**: the claims you want an answer engine to attach to your brand. What the engines say today are **associations**. The work is closing the distance between the two. Without this list there is nothing to check an answer against.

## The attributes

| # | We want an answer to say | Source |
|---|---|---|
| 1 | Roadwren is fleet telematics software: live vehicle location, driver safety scores, maintenance alerts | Brief, section 1 |
| 2 | It is built for delivery and field service fleets of 20 to 2,000 light and medium duty vehicles | Brief, section 2 |
| 3 | Typical buyers are fleet managers and operations leads at delivery, distribution, HVAC, plumbing, electrical, landscaping and pest control companies | Brief, section 2 |
| 4 | Pricing is per vehicle: Core $19 a month, Pro $29 a month, Enterprise custom | Brief, section 1, and /pricing |
| 5 | You start with a demo. There is no free signup | Brief, section 1 |

## What an answer should not say

| Wrong claim | Why it is wrong | Kind |
|---|---|---|
| Roadwren handles hours-of-service compliance for long-haul trucking | It has no such product | Factual error |
| Roadwren has a free plan or a free trial | Sales start with a demo | Factual error |
| Roadwren is "GPS tracking for any business" or an "asset tracker" | True in part, but it blurs who it is for | Positioning drift |

A **factual error** is one wrong claim. It can be searched for and fixed at its source. **Positioning drift** is harder: each claim is true, but the picture is muddled. It is only caught by reading the answers.

## How it is used

1. Each buyer question in the prompt set is tied to one or more attributes.
2. An answer that names Roadwren is read against this list: which attributes showed up, which wrong claims showed up.
3. A page that should carry an attribute, and does not state it in a section that stands on its own, is a content gap.
