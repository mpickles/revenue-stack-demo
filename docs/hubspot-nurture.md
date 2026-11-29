# HubSpot nurture: small fleet nurture

Build 0. Roadwren's sales team only talks to fleets of 20 vehicles and up
(company brief, section 2). A fleet of 1 to 19 is saved as Nurture and nobody
calls it. This nurture keeps those contacts warm with three plain emails over
about three months, and stops the moment the contact is no longer a small
fleet, is qualified by a person, or unsubscribes.

It runs in a HubSpot developer test account (free, 90-day Enterprise trial,
renewable). Marketing emails from a test account only go to users of that
account, so the planted contacts are graded on what the workflow did, not on
what landed in an inbox. Your own address (a user) gets the real emails.

## The flow

```mermaid
flowchart LR
  F[Demo form] -->|/api/lead upsert| C[HubSpot contact]
  F --> SF[(Salesforce lead)]
  C --> L{Lifecycle workflow}
  L -->|20+ and work email| MQL[MQL]
  L -->|everything else| LEAD[Lead]
  C --> S[Fit score + engagement score]
  LEAD --> E{Fleet 1-19, not Roadwren Monitor, not a customer, subscribed?}
  E -->|no| X0[Never enters]
  E -->|yes| E1[Email 1, at once]
  E1 --> W1[Wait 30 days]
  W1 --> B1{Still a small fleet lead?}
  B1 -->|fleet grew| XG[Exited: fleet grew]
  B1 -->|MQL or later| XQ[Exited: qualified]
  B1 -->|unsubscribed| XU[Exited: unsubscribed]
  B1 -->|yes| E2[Email 2]
  E2 --> W2[Wait 60 days]
  W2 --> B2{Same check}
  B2 -->|yes| E3[Email 3: reply when you grow]
  B2 -->|no| XG & XQ & XU
```

Every step writes **Nurture Status** on the contact: Enrolled, Email 1 sent,
Email 2 sent, Email 3 sent, Exited: fleet grew, Exited: qualified, Exited:
unsubscribed. Blank means the contact never entered. `grade_nurture.py` reads it.

## Rules

| Rule | Value | Why |
|---|---|---|
| Who enters | Fleet size 1-19, company is not Roadwren Monitor, not a customer, not unsubscribed | HubSpot's copy of the brief's Nurture rule. The fleet size rule wins over a free email, as in brief section 5 |
| Who never enters | Customers, the hourly monitor's company, unsubscribed contacts, 20+ vehicles, no fleet size | Suppression segment "Do not nurture" plus the enrollment filters |
| Enrolls | Once. Re-enrollment off | A second form fill at the same size must not restart the emails |
| Exit check | Before email 2 and before email 3, in this order: fleet no longer 1-19, Lifecycle Stage MQL or later, unsubscribed from all email | Stamps the reason, so it can be graded and reported |
| Unenroll when the trigger stops matching | Off | With it on, a contact that grew would leave before the branch could stamp why |
| Waits | 30 days, then 60 days. 3 minutes each in the test run | A fleet grows over months. The short waits are for the test only |
| Lifecycle Stage | New and Nurture are Lead. MQL is Marketing Qualified Lead. SQL is Sales Qualified Lead | HubSpot has no Nurture stage. The brief's stages map onto HubSpot's |
| Lead score | Informs, never qualifies | Brief section 10: MQL is a rule, not a score |

## Lead scores (Marketing, Lead Scoring)

**Roadwren fit** (Contact, Fit score, limit 100)

| Group (limit) | Rule | Points |
|---|---|---|
| Fleet size (60) | Fleet size (vehicles), score individually | 1-19: 5. 20-49: 30. 50-199: 50. 200-499, 500-999, 1,000+: 60 |
| Work email (20) | Email Domain is none of gmail.com, yahoo.com, hotmail.com, outlook.com | 20 |

**Roadwren engagement** (Contact, Engagement score, limit 100)

| Group (limit) | Rule | Points |
|---|---|---|
| Nurture clicks (30) | Clicked a marketing email | 10 each |

The grader looks for score properties whose labels contain "Roadwren fit" and
"Roadwren engagement", so keep those names.

## Build steps

Order matters: properties before workflows, emails before the nurture workflow.

1. **Test account.** In your own personal HubSpot account (not Upgrow): Development, Testing, Test accounts, Create developer test account, name it Roadwren. Open it.
2. **Two service keys,** inside the test account: Development, Keys, Service keys, Create service key.
   - `Roadwren site`: crm.objects.contacts.read, crm.objects.contacts.write. Goes in Vercel as `HUBSPOT_TOKEN`.
   - `Roadwren scripts`: the same two plus crm.schemas.contacts.read, crm.schemas.contacts.write. Goes in `.env` as `HUBSPOT_ADMIN_KEY`, with `NURTURE_INBOX` set to the address you log in with.
3. **Properties.** `python crm/hubspot/create_properties.py`. Expect 21 created and 2 groups.
4. **Vercel.** Set `HUBSPOT_TOKEN` to the site key, redeploy. Within the hour the monitor's contact appears.
5. **Lifecycle workflow,** by hand. Automations, Workflows, Create workflow, From scratch, Contact. Name `Lifecycle stage from fleet size`. Trigger: contact created, and Fleet size (vehicles) changed. Re-enrollment on. One branch: Fleet size is any of 20-49, 50-199, 200-499, 500-999, 1,000+ and Email Domain is none of the four free domains: set Lifecycle Stage to Marketing Qualified Lead. Otherwise: set Lifecycle Stage to Lead. Turn on.
6. **Scores,** by hand, from the tables above.
7. **Suppression segment** `Do not nurture`: Lifecycle Stage is Customer or Evangelist, or Company name is Roadwren Monitor.
8. **Emails.** Marketing, Email, Create email, Automated, plain text. One per file in `crm/hubspot/emails/`. The office address in the footer is made up (Roadwren, 100 Demo Street, Chicago, IL 60601).
9. **Nurture workflow,** by hand. Contact workflow `Small fleet nurture`. Trigger: Fleet size (vehicles) is 1-19, and Company name is not Roadwren Monitor, and Unsubscribed from all email is not true. Settings: re-enrollment off, unenroll when the trigger stops matching off, suppression segment Do not nurture. Actions: set Nurture Status Enrolled, send Nurture 1, set Email 1 sent, delay 3 minutes, branch (fleet grew, qualified, unsubscribed, each setting its Exited status, otherwise go on), send Nurture 2, set Email 2 sent, delay 3 minutes, the same branch, send Nurture 3, set Email 3 sent. Turn on.
10. **Test run.** `python crm/hubspot/run_nurture_test.py`. About 10 minutes. It asks you once to unsubscribe N04 by hand.
11. **Real waits.** Change the two delays to 30 and 60 days.

Screen names come from HubSpot's docs where they exist. Where a screen differs, say what you see.

## Known limits

- No Salesforce connector. A rep releasing a lead to MQL in Salesforce is not seen in HubSpot, and HubSpot judges the stage with its own copy of the fleet rule. The connector is on the parking list.
- HubSpot cannot move Lifecycle Stage backward. An MQL whose fleet size is later corrected to 1-19 stays MQL and is never nurtured. Salesforce would move it to Nurture.
- A reply to email 3 lands in an inbox. Nothing reads it.
- The test account only sends to its users, so delivery is only seen on N01.
- The account expires after 90 days with no API calls. The hourly monitor keeps it alive.
