# Interview bank: the coding and technical questions these roles ask

What the mock rounds and timed drills are built from. Researched Dec 5, 2026, for marketing ops, RevOps and GTM engineer roles at B2B SaaS companies. Each section lists its sources. No model answers here: answers come out loud, in the mock rounds.

## The rounds

| Round | Who has it | What it tests | Length |
|---|---|---|---|
| Recruiter screen | Everyone | Fit, stack, pay, timeline. Sometimes a surprise SQL definition question | 30 min |
| Hiring manager | Everyone | How you think: build a process, diagnose a drop, trade-offs | 45 min |
| Live SQL | Marketing analytics, RevOps, about 30% of GTM engineer roles | 2 to 4 queries on 2 or 3 small tables, talking out loud | 20 to 45 min |
| Online SQL test | Some MOps and analyst roles | 2 or 3 timed queries on HackerRank or similar, no listener | 30 to 60 min |
| Live Python | Mostly GTM engineer titles | One practical data script | 30 to 45 min |
| Live Clay build | Most GTM engineer roles | Build an enrichment or outbound table on screen | 45 to 60 min |
| Take-home | GTM engineer and some RevOps | Analyse a lead or email dataset, or build a campaign, then present | 2 to 6 hours, sometimes far more |
| Team fit or panel | Everyone | Explain technical work to sales or marketing people | 30 to 45 min |

Sources: GTME Pulse, "GTM Engineer Interview Questions in 2026"; The RevOps Report, "RevOps Interview Questions 2026"; Glassdoor reports for ZoomInfo (MOps analyst: recruiter call, then a test with 3 SQL questions, mid to advanced), Fivetran (marketing data analyst: HackerRank SQL, basic joins and window functions, then the hiring manager on SaaS lead lifecycle), Zendesk (hiring manager call ending with 20 minutes and 4 SQL queries); Taro report on a Clay GTM engineer take-home (40+ unpaid hours).

## Live SQL: the 30 questions

Grouped by pattern. Interviewers usually phrase them as a business question; the pattern is what to recognise. Tables are small and new, usually 2 or 3.

### Basics (a recruiter or hiring manager may ask these cold)
1. What is the difference between an inner join and a left join? When would a left join give you NULLs?
2. WHERE versus HAVING.
3. COUNT(*) versus COUNT(column) versus COUNT(DISTINCT column).
4. RANK versus DENSE_RANK versus ROW_NUMBER.
5. What does UNION do that UNION ALL does not?

### Aggregate and filter
6. Leads by source last quarter, biggest first.
7. Campaigns with more than 100 leads and a cost per lead under $200.
8. Conversion rate from lead to opportunity by channel, as a percentage with one decimal. (Integer division and divide by zero are the traps.)
9. Paid search spend, clicks and cost per click by month.

### Joins
10. Won revenue by rep name. (Two tables.)
11. Leads that never became an opportunity. (Anti-join.)
12. Accounts with no activity in the last 90 days.
13. Contacts who opened a sequence but did not reply, at companies over 100 employees. (Three tables, a filter on each.)
14. Find and fix a query whose total is doubled by a join.

### Dedupe and top N
15. Duplicate contacts by email, ignoring case and spaces.
16. Keep only the latest row per lead.
17. Each rep's biggest deal.
18. Top 3 campaigns by pipeline in each segment, ties included.
19. The second highest deal amount.

### Time and windows
20. Month over month change in qualified leads.
21. Running total of won revenue through the year.
22. Rolling 7-day average of daily leads.
23. Days from lead created to first response, average and median by rep.
24. Average sales cycle for won deals by segment.

### Funnel, attribution and pipeline
25. Funnel: leads, MQLs, SQLs, opportunities, won, with the conversion rate between each step.
26. First touch and last touch channel for each converted lead.
27. Pipeline velocity by segment: deal count, average amount, win rate and cycle length combined.
28. Historical win rate by stage, to set stage probabilities.
29. Cohort: of leads created each month, what share became opportunities within 30, 60 and 90 days.
30. A metric dropped 30% last month. Write the queries you would run first, in order.

Sources: GTME Pulse (the three-table contact query, "aggregation, grouping and window functions are the upper bound"); The RevOps Report (pipeline velocity by segment, stage probabilities from win rates); Exponent's SQL interview course (ties and "top" clarifications, rows doubled by joins); Exponent and Uber analytics lead guide (RANK versus DENSE_RANK in recruiter screens); Glassdoor marketing data analyst reports (case when, joins, aggregates, window functions); Capchase interview guide (month over month qualified leads); DataLemur question titles (Duplicate Job Listings, Second Highest Salary, Top Three Salaries, Signup Activation Rate, App Click-through Rate, Marketing Touch Streak).

## Live Python: the 6 tasks

1. Read a CSV of leads, call an enrichment API for each, write the results to a new CSV. Some calls fail or time out.
2. Pull named fields out of a nested JSON API response where some fields are missing or null.
3. Dedupe a list of contacts by email, ignoring case and spaces; keep the newest.
4. Count leads by company domain from a list of emails; free email domains go in their own bucket.
5. Page through an API that returns 100 records at a time until there are none left.
6. Given a list of form fills, find leads with two or more fills inside 7 days.

The bar is code that runs and gives the right output on the messy cases, not elegant code.

Sources: GTME Pulse (tasks 1 and 2, "functional code, not elegant code", error handling as the main gotcha); Glassdoor reports (SQL plus Python take-homes with joins, window functions, API calls, exception handling). Tasks 3 to 6 are the same skills on common GTM data.

## Take-homes: the 4 prompts

1. Outbound reply rates: which variables (job function, company stage, industry, timing) change the chance of a reply, and how would you change targeting?
2. Inbound leads: from form fills, sign-ups and direct engagement, find conversion patterns and recommend changes to qualification, response and routing.
3. Build an outbound campaign from a GTM dataset in 60 minutes.
4. Form a hypothesis about which companies to target, then find them with enrichment, AI or scraping.

What graders reward: break the problem down, state assumptions and fallbacks, name outside levers (new data) and inside ones (slow routing), add a one-page memo of the approach and expected results.

Sources: Clay, "How to hire a GTM engineer" (all four prompts and the grading guidance); GTME Pulse (the one-page memo).

## Technical talk: the 12 questions

1. Tell me about the last process you built from scratch.
2. Our email reply rates dropped 30% last month. How would you find out why?
3. MQL to SQL conversion tanked this month. What do you do in week one?
4. I give you a database with product usage, CRM and marketing data. What do you ask first?
5. Design lead routing for 30 reps across 3 segments.
6. Build a lead score from scratch. How do you set and check the threshold?
7. Which attribution model for a B2B company with a 6-month cycle, and why?
8. How do you handle numbers that differ between Salesforce and the BI tool?
9. Describe your CRM data model: leads, accounts, opportunities, campaigns.
10. How do you keep data clean: validation, duplicates, enrichment, decay?
11. What is the coolest automation you have built? What problem did it solve?
12. What technical thing did you teach yourself recently, and how?

Sources: Clay hiring guide (1, 2, 4, 11, 12); startup.jobs RevOps question banks (3); The RevOps Report (5, 6, 9, 10); Dataford's Airtable marketing analytics guide (7, 8).

## How this is used

- Mock rounds: Claude picks 2 or 3 SQL questions on a new schema, or 1 Python task, plus one technical talk question. 30 minutes, out loud, scored on clarify, grain, write, check.
- Stage 1 and 2 drills already cover questions 6, 10, 11, 14 to 18, 20 to 26 and 29 on Roadwren data.
- The DataLemur timed set covers the same patterns on tables never seen before.
