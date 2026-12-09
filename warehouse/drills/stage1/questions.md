# Stage 1: ten questions on the raw tables

Course first: SQLBolt lessons 1 to 12. The owner did q01 to q03 by hand in the BigQuery console. On Dec 8 2026 he handed the rest to Claude: `q01.sql` to `q10.sql` in this folder are Claude's, each with its grain and its check written at the top.

Each question says what to find, which tables to use and what one row of the answer looks like. Save each query here as `q01.sql` to `q10.sql`, then check it:

```
python warehouse/grader/grade.py q01
```

Or save the result from the console as a CSV and run `grade.py q01 --csv q01.csv`. The grader says pass or fail and never shows the answer. Column names do not matter, column order does. Row order only matters where the question says so.

Stuck? Ask for a hint. There are three, one at a time: the idea, then a skeleton with blanks, then the same pattern on a different table.

Tables are in the `raw` dataset, named `source__table`, for example `raw.salesforce__lead`.

---

**q01. Who just came in from ads?**
The 10 newest leads whose LeadSource is Paid Search, newest first.
Table: `salesforce__lead`. One row: `Id, Email`. Order matters.

**q02. Where do leads come from?**
How many leads there are for each LeadSource. Leads with no LeadSource count as their own group.
Table: `salesforce__lead`. One row: `lead_source, leads`.

**q03. Does the score go up as leads move along?**
The average Lead_Score__c for each Lifecycle_Stage__c, rounded to 1 decimal place.
Table: `salesforce__lead`. One row: `stage, avg_score`.

**q04. Which companies sent more than one lead?**
Every Company with more than one lead, and how many leads it has.
Table: `salesforce__lead`. One row: `company, leads`.

**q05. How many leads came in each month?**
Leads by the month of CreatedDate, in UTC. Write the month as text like `2026-01`, or as the first day of the month.
Table: `salesforce__lead`. One row: `month, leads`.

**q06. Who closes?**
For each rep: the number of won opportunities and the total won Amount. Use the rep's full Name. Only reps with at least one win.
Tables: `salesforce__opportunity`, `salesforce__user`. One row: `rep, won_deals, won_revenue`.

**q07. Which campaigns turn into deals?**
For each campaign that is the primary campaign (CampaignId) on at least one opportunity: how many opportunities, and how many of them are won. Use the campaign Name.
Tables: `salesforce__opportunity`, `salesforce__campaign`. One row: `campaign, opportunities, won`.

**q08. Converted leads with no account**
How many converted leads have a ConvertedAccountId that is not in the account table? One number.
Tables: `salesforce__lead`, `salesforce__account`. One row: `leads`.

**q09. How big are the deals we win?**
Won opportunities in three size bands by Amount: `small` under 10,000, `mid` from 10,000 to under 50,000, `large` 50,000 and up. The number of deals and the total Amount in each band.
Table: `salesforce__opportunity`. One row: `band, deals, revenue`.

**q10. Is any ad data loaded twice?**
How many Google Ads campaign-days (one campaign_id on one segments_date) have more than one row? One number.
Table: `google_ads__campaign_stats`. One row: `campaign_days`.
