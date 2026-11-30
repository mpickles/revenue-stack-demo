# HubSpot nurture: small fleet nurture

Build 0. Roadwren's sales team only talks to fleets of 20 vehicles and up
(company brief, section 2). A fleet of 1 to 19 is saved in Salesforce as
Nurture, reason "Below fleet threshold", and nobody calls it. This nurture
keeps those contacts warm with three plain emails over about three months,
and stops the moment Salesforce says the lead is no longer in Nurture, or the
contact unsubscribes.

Salesforce decides the stage. HubSpot's Salesforce integration carries that
decision into HubSpot, and the nurture reads it. HubSpot keeps no copy of the
fleet rule.

It runs in a HubSpot developer test account (free, 90-day Enterprise trial,
renewable). Marketing emails from a test account only go to users of that
account, so the planted contacts are graded on what the workflow did, not on
what landed in an inbox. Your own address (a user) gets the real emails.

## Where it stands (Nov 29, 2026)

| Step | State |
|---|---|
| Test account "Roadwren", two service keys | Done |
| 21 properties and 2 groups, by `create_properties.py` | Done, 23 created |
| `HUBSPOT_TOKEN` in Vercel | Saved. Live after the next deployment |
| Salesforce integration connected, sync on | Done |
| Sync rules, inclusion list, field mappings | Done, as in the tables below |
| Email footer address | Done |
| Three emails published | Not started |
| Nurture workflow, lifecycle workflow, scores, suppression segment | Not started |
| Test run graded | Not run |

## The flow

```mermaid
flowchart LR
  F[Demo form] -->|REST API| SF[(Salesforce lead)]
  F -->|upsert on email| C[HubSpot contact]
  SF --> FL[Flow 1 and Flow 2: stage, reason, segment, queue]
  FL -->|sync: Salesforce wins| C
  C -->|sync: only contacts on the list, matched on email| SF
  C --> E{Salesforce stage Nurture, reason Below fleet threshold, not Roadwren Monitor, not a customer, subscribed?}
  E -->|no| X0[Never enters]
  E -->|yes| E1[Email 1, at once]
  E1 --> W1[Wait 30 days]
  W1 --> B1{Still Nurture in Salesforce?}
  B1 -->|fleet size no longer 1-19| XG[Exited: fleet grew]
  B1 -->|stage is not Nurture| XS[Exited: stage changed]
  B1 -->|unsubscribed| XU[Exited: unsubscribed]
  B1 -->|yes| E2[Email 2]
  E2 --> W2[Wait 60 days]
  W2 --> B2{Same check}
  B2 -->|yes| E3[Email 3: reply when you grow]
```

Every step writes **Nurture Status** on the contact: Enrolled, Email 1 sent,
Email 2 sent, Email 3 sent, Exited: fleet grew, Exited: stage changed,
Exited: unsubscribed. Blank means the contact never entered.
`grade_nurture.py` reads it.

## The Salesforce sync, as set

Settings, Integrations, Connected Apps, Salesforce, Data sync, Contacts.

| Sync rule | Value | Why |
|---|---|---|
| Salesforce lead or contact created or updated | Create or update the HubSpot contact | The stage, reason and segment the Flows set reach HubSpot |
| HubSpot contact created or updated | Create or update the lead | A backup if the site's Salesforce step fails. Matched on email, so a lead the site already made is updated, not doubled |
| Inclusion list | Segment "Sync to Salesforce": Lead form is known | Only contacts that came through the form go to Salesforce |
| Deletes | Do nothing, both ways | A delete in one never removes the other |

| Field mapping | Rule |
|---|---|
| Every custom Lead field (stage, reason, segment, fleet size, dates, UTM, click IDs) | Prefer Salesforce unless blank, as HubSpot set them |
| Ad User Data Consent, Ad Personalization Consent, Response Overdue | Always use Salesforce (were Two-way) |
| Contact owner | Don't sync. Flow 2 owns the owner, and a queue is not a HubSpot owner |
| Email, Email Opt Out | Two-way. An unsubscribe in HubSpot ticks Email Opt Out on the lead |

The sync adds its own HubSpot properties with Salesforce's names
(`lifecycle_stage__c`, `stage_reason__c`, `segment__c`, `fleet_size__c`).
They sit beside the ones the site writes (`fleet_size`, `gclid`). The nurture
and the scores read the Salesforce ones.

## Rules

| Rule | Value | Why |
|---|---|---|
| Who enters | Salesforce stage is Nurture, Stage Reason is Below fleet threshold, company is not Roadwren Monitor, not unsubscribed | One rule, decided in Salesforce. A lead a rep parked in Nurture for "No budget or timing" is a 20+ fleet and gets different emails, not these |
| Who never enters | Customers, the hourly monitor's company, unsubscribed contacts | Suppression segment "Do not nurture" plus the enrollment filters |
| Enrolls | Once. Re-enrollment off | A second form fill must not restart the emails |
| Exit check | Before email 2 and before email 3, in this order: fleet size (Salesforce) is not 1-19, Salesforce stage is not Nurture, unsubscribed from all email | Stamps the reason, so it can be graded and reported |
| Unenroll when the trigger stops matching | Off | With it on, a contact would leave before the branch could stamp why |
| Waits | 30 days, then 60 days. 15 minutes each in the test run | A fleet grows over months. The test waits must be longer than the sync takes |
| HubSpot Lifecycle Stage | Follows Salesforce: MQL is Marketing Qualified Lead, SQL is Sales Qualified Lead, everything else is Lead | HubSpot has no Nurture stage |
| Lead score | Informs, never qualifies | Brief section 10: MQL is a rule, not a score |

## Lead scores (Marketing, Lead Scoring)

**Roadwren fit** (Contact, Fit score, limit 100)

| Group (limit) | Rule | Points |
|---|---|---|
| Fleet size (60) | Fleet Size from Salesforce (`fleet_size__c`), score individually | 1-19: 5. 20-49: 30. 50-199: 50. 200-499, 500-999, 1,000+: 60 |
| Work email (20) | Email Domain is none of gmail.com, yahoo.com, hotmail.com, outlook.com | 20 |

**Roadwren engagement** (Contact, Engagement score, limit 100)

| Group (limit) | Rule | Points |
|---|---|---|
| Nurture clicks (30) | Clicked a marketing email | 10 each |

The grader looks for score properties whose labels contain "Roadwren fit" and
"Roadwren engagement", so keep those names.

## Build steps left

1. **Emails.** Marketing, Email, Create email, Automated, plain. One per file in `crm/hubspot/emails/`. Publish each.
2. **Suppression segment** `Do not nurture`: Lifecycle Stage is Customer or Evangelist, or Company name is Roadwren Monitor.
3. **Nurture workflow,** by hand. Contact workflow `Small fleet nurture`. Trigger: Lifecycle Stage (Salesforce) is Nurture, and Stage Reason is Below fleet threshold, and Company name is not Roadwren Monitor, and Unsubscribed from all email is not true. Settings: re-enrollment off, unenroll when the trigger stops matching off, suppression segment Do not nurture. Actions: set Nurture Status Enrolled, send Nurture 1, set Email 1 sent, delay 15 minutes, branch (fleet grew, stage changed, unsubscribed, each setting its Exited status, otherwise go on), send Nurture 2, set Email 2 sent, delay 15 minutes, the same branch, send Nurture 3, set Email 3 sent. Turn on.
4. **Lifecycle workflow.** Contact workflow `Lifecycle stage from Salesforce`. Trigger: Lifecycle Stage (Salesforce) is known, re-enrollment on when it changes. Branch: MQL sets Marketing Qualified Lead, SQL sets Sales Qualified Lead, otherwise Lead.
5. **Scores,** by hand, from the tables above.
6. **Refresh the status list.** `python crm/hubspot/create_properties.py` (it renames one Nurture Status option).
7. **Test run.** `python crm/hubspot/run_nurture_test.py`. About 45 minutes, mostly waiting. It changes two leads in Salesforce through the CLI and asks you once to unsubscribe N04 by hand. Then `--delete`.
8. **Real waits.** Change the two delays to 30 and 60 days.

Screen names come from HubSpot's docs where they exist. Where a screen differs, say what you see.

## Known limits

- The sync signs in to Salesforce as the admin user, not a dedicated integration user. A real company connects its own user, so the sync does not stop when a person leaves.
- The sync is not instant. A change in Salesforce can take some minutes to reach HubSpot, so an exit check can run on a stale stage. The real waits are weeks, so this only matters in the test.
- A contact not on the inclusion list never reaches Salesforce, so it never gets a stage and never enters the nurture.
- HubSpot now holds two sets of properties for some fields: the site's and Salesforce's.
- Turning the sync on copied the existing Salesforce test leads into HubSpot. Those in Nurture enroll when the workflow turns on. No email reaches them, because the test account only sends to its users.
- A reply to email 3 lands in an inbox. Nothing reads it.
- The account expires after 90 days with no API calls. The hourly monitor keeps it alive.
- Company and deal sync are off. They come with the pipeline report.
