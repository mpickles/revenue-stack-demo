# Build 0 monitors: broken form check and tracking watchdog

Status: live. Both monitors are running and each alert was tested on Nov 29, 2026.

The browser check is set to hourly. In its first two weeks GitHub's free scheduler ran it about twice a day (25 scheduled runs, Nov 30 to Dec 13, 2026). See the limits below.

Two monitors that check whether the lead pipeline still works, without waiting
for someone to notice that leads stopped.

```mermaid
flowchart LR
  subgraph M1["Monitor 1: broken form check (hourly)"]
    GH["GitHub Actions<br/>:05 every hour"] -->|"real Chrome:<br/>open /demo, wait 4 s,<br/>fill, click"| SITE["roadwren-demo.vercel.app<br/>/demo"]
    SITE -->|"/api/lead"| SF[(Salesforce<br/>test lead)]
    SITE -->|"/api/lead"| HS[(HubSpot)]
    SITE -->|"delivered + /thanks?"| GH
    GH -->|"failed run"| MAIL["GitHub email"]
    N1["n8n<br/>:15 every hour"] -->|"SOQL: last fill<br/>of the test lead"| SF
    N1 -->|"older than 75 min<br/>or missing"| SL["Slack<br/>#alerts-errors"]
  end
  subgraph M2["Monitor 2: tracking watchdog (daily)"]
    N2["n8n<br/>9:10 every day"] -->|"SOQL: leads created<br/>in last 24 h"| SF
    N2 -->|"rule hits only"| SL
  end
  N1 -. "node fails" .-> ERR["MQL alert errors<br/>workflow"] --> SL
  N2 -. "node fails" .-> ERR
```

## Files

| File | What it is |
|---|---|
| `.github/workflows/form-monitor.yml` | Monitor 1 half A: the hourly schedule on GitHub |
| `site/tests/monitor/form-monitor.spec.ts` | The browser check itself |
| `site/playwright.monitor.config.ts` | Its config: live site, one retry, no local server |
| `automation/n8n/form_monitor_crm_check.json` | Monitor 1 half B: n8n import file |
| `automation/n8n/tracking_watchdog.json` | Monitor 2: n8n import file |
| `automation/n8n/mql_alert_errors.json` | Shared error workflow, now names the workflow that failed |
| `automation/monitors/test_monitors.mjs` | Tests for the code inside both n8n files |

## Monitor 1: broken form check

**Half A, the browser (GitHub Actions, every hour at :05).** Playwright opens
`/demo` on the live site in Chrome, waits 4 seconds, fills the real form and
clicks "Book my demo". It passes only when `/api/lead` answers
`{ ok: true, delivered: true }` with no `partial` flag (so every CRM that is
set up took the lead) and the visitor lands on `/thanks` with its
heading. One retry before failing. A failed scheduled run makes GitHub email
the repo owner. Runs in the cloud, so the laptop can be off.

**Half B, the destination (n8n, every hour at :15).** Reads the test lead in
Salesforce. Its last fill is `Latest_Form_Fill_Date__c`, or `CreatedDate` when
that is empty (the first fill creates the lead without it; only repeat fills
set it). Missing lead, or last fill older than 75 minutes: post to
`#alerts-errors`. Otherwise nothing.

**Why two halves.** The site says thanks when either CRM has the lead, so the
browser cannot see a Salesforce-only failure. A direct post to `/api/lead` would
miss a break in the browser, like a script that pushes the button out of view.
So one half does what a visitor does, and the other reads the destination, not
the site's answer.

**Reading an alert.** n8n alert and GitHub run failed: the site or form is
broken. n8n alert and GitHub run passed: the site took the lead but Salesforce
did not get it (HubSpot did). GitHub run failed on `partial` and no n8n alert:
HubSpot refused the contact. The Vercel log line `[lead] HubSpot upsert failed`
has the status.

### The test lead

| Field | Value | Why |
|---|---|---|
| Email | `monitor@roadwren-monitor.example.com` | Fixed, so each fill updates one lead (Part G repeat logic) instead of making a new one every hour. It ends in `.example.com` because HubSpot refuses an address ending in `.example` or `.test` (see below) |
| Fleet size | 1-19 | Flow 1 makes it Nurture: no MQL Slack post, no response timer, no rep queue |
| Company | Roadwren Monitor | So reports and queries can leave it out |
| Name | Form Monitor | |
| Consent | none chosen | The banner is left alone |
| Trap field `website` | never touched | The spec checks it is still empty before sending |

### Edge cases and limits

- **Bot check.** The form refuses a send under 3 seconds (`form_ms`), so the
  check waits 4. It never fills the hidden `website` field.
- **Rate limit.** None per address: `/api/lead` has none, and the Vercel limit
  was skipped in Part G. Hourly sends are fine.
- **GA4.** Tag Manager and its tags still load and run (so a script that breaks
  the form still fails the check), but the check drops the hits to GA4, so the
  monitor is not counted as traffic or a `generate_lead`.
- **Reports.** The three Lead reports (Leads by stage and source, Lead to opp
  conversion by segment, New Leads) filter out Company "Roadwren Monitor", and
  `count_leads.py` does the same so its grid still matches. The two
  Opportunity reports need nothing: the lead is never converted.
- **grade_leads.py** fails on any lead not in its key files. If you grade
  again, delete the test lead first, or expect that one extra.
- **Found Dec 6, 2026: HubSpot was refusing the test lead every hour.** The
  first address ended in `.example`. HubSpot answers 400 `INVALID_EMAIL` to an
  address ending in `.example` or `.test`; Salesforce takes both. The site says
  thanks when either CRM has the lead and half B only reads Salesforce, so
  nothing alerted. It was found by hand, when a test contact was missing in
  HubSpot. Two fixes: the address now ends in `.example.com`, and `/api/lead`
  adds `partial: true` when one CRM that is set up refused, which fails half A.
  Rule for every test address in this repo: end it in `.example.com`.
- **HubSpot.** The form also updates one HubSpot contact every hour. The
  HubSpot nurture build must leave out company "Roadwren Monitor" in its
  enrollment rules, or that contact gets the emails.
- **Skipped runs, found Dec 13, 2026.** The schedule asks for every hour at :05. The run history shows 25 scheduled runs in 13 days, with gaps of 6 to 24 hours, and nothing said so. A broken form is caught the same day, not within the hour. At a real company: a scheduler that keeps its hour, and an alert when a run is missed.
- **75-minute window.** GitHub cron often starts late. A run that starts at :20
  still leaves the :15 check looking at the run before (about 70 minutes).
- **Repeat alerts.** While something is broken, n8n posts every hour. That is
  on purpose: it stops when the fix lands.
- **Laptop off.** n8n runs on the laptop, so half B and the watchdog pause when
  it is off. Half A keeps running. In production, host n8n.
- **60 days.** GitHub turns off scheduled workflows in a public repo after 60
  days with no repo activity. It emails before it does. Any push turns it back
  on, or re-enable it on the Actions tab.

## Monitor 2: tracking watchdog

Daily at 9:10 (Chicago). Reads every lead created through the form in the last
24 hours, except the test lead, and checks two rules. "Through the form" means
`Form_Fill_Count__c` is set: the site sets it on every lead it creates, and a
CSV or CLI import does not. The first run found 32 hits, all Part H and L test
leads loaded by import with consent yes and no consent time. Imports are not
what these rules check, so they are left out.

| Rule | Hit when | What it means |
|---|---|---|
| 1. Click ID lost | Lead Source is Paid Search or Paid Social, `Ad_User_Data_Consent__c` is true, and GCLID, GBRAID, WBRAID, MSCLKID and LI_FAT_ID are all empty | A visitor from an ad said yes, but the click ID was lost between the click and Salesforce, so the conversion cannot go back to the ad platform |
| 2. Consent with no time | `Ad_User_Data_Consent__c` is true and `Ad_Consent_Timestamp__c` is empty | The Part G test 1 bug: no proof time on the consent |

It posts one message with a line per hit (company, rule, link to the lead; no
email address) and nothing when clean.

**No "zero leads" rule.** Roadwren has no traffic, so zero leads in a day is
normal here. In production, add a third rule: fewer leads than usual for the
weekday (or zero by midday) is an alert, since "missing data is the most
common issue".

## Access

The Integration user's permission set had read on every field both queries use
except Lead Source. That is added (read only) in
`Roadwren_Integration.permissionset-meta.xml`. Company, Email, CreatedDate and
IsConverted are always readable. The test lead has a Company, so the Part V
sharing rule (Company not blank) lets the Integration user see it.

## Tests

```
node --test automation/monitors/test_monitors.mjs
```

Runs the code inside the two n8n import files against made-up Salesforce
answers: fresh, stale, first fill only, missing lead, both rules, clean, empty.
The browser check is tested by running it (see the walkthrough in the pull
request) and by the break-it tests.

## Research

- [Lead form monitoring tools (Editorialge)](https://editorialge.com/lead-form-monitoring-tools): uptime checks miss a page that loads while a visitor cannot send an inquiry; use a Playwright-style browser check; wait for visible confirmation, not only an HTTP answer; a deeper check confirms the lead reached its destination; use set test details kept out of the sales queue.
- [What is synthetic monitoring? (Trackingplan)](https://www.trackingplan.com/blog/what-is-synthetic-monitoring): a synthetic check shows the button worked, not that the marketing stack behind it did. That is why half B exists.
- [Data monitoring best practices (Trackingplan)](https://www.trackingplan.com/blog/data-monitoring-best-practices-marketing-analytics-en): completeness is the dimension to watch first; missing data is the most common issue. That is what the watchdog's rules check.
- [Complete Web Monitoring, ch. 9: synthetic monitoring (O'Reilly)](https://www.oreilly.com/library/view/complete-web-monitoring/9780596804084/ch09s07.html): exclude synthetic tests from analytics, or visitor counts run high. That is why the check drops the GA4 hits.
- Paid tools that do this for real companies: Checkly and Datadog Synthetics (browser checks), Trackingplan and ObservePoint (tracking and tag monitoring on live traffic).
