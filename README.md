# revenue-stack-demo

A working marketing and revenue stack for a made-up company, built to show how I set up tracking, lead handling and AI automation. By Max Pickard.

Roadwren is a fictional fleet telematics company. Every person, customer and record in this repo is made up. The site, the tags, the CRM setup and the code are real and running.

- Live demo site: https://roadwren-demo.vercel.app
- My portfolio, with a write-up of each build: https://max-pickard-portfolio.vercel.app

## How the pieces connect

```mermaid
flowchart LR
  V[Visitor from an ad] --> S[Roadwren site<br/>consent, click IDs, UTMs]
  S -->|form submit| A[/api/lead<br/>validates the lead/]
  S -->|generate_lead event| T[Tag Manager and GA4]
  A --> H[HubSpot contact]
  A --> SF[Salesforce lead]
  SF --> F[Flows: stage, campaign, owner]
  F -->|stage changes| H
  H --> N[Nurture: five emails,<br/>stopped when the lead qualifies]
  M[Monitors: a test lead on a schedule,<br/>a tracking check every day] -.checks.-> S
  M -.checks.-> SF
  SF --> W[Warehouse: revenue by channel in SQL]
  T --> W
```

## Status

Five parts, in the order a lead moves through them. All five are live. Each has a write-up on [my portfolio](https://max-pickard-portfolio.vercel.app).

| Part | Folders | What it does for the business |
|---|---|---|
| Tracked site: consent, click IDs, hidden fields, lead API, Tag Manager and GA4 | `site/`, [`tagging/`](tagging) | Only what the visitor agreed to is tracked, and the ad click survives into the CRM |
| Lead routing: Salesforce Flows for stage, campaign and owner, queues, duplicate rules | [`crm/salesforce/`](crm/salesforce) | Every lead gets a stage, a campaign and an owner. A repeat fill updates the same lead |
| Nurture and sync: five HubSpot emails over 90 days, stopped the day the lead qualifies | [`crm/hubspot/`](crm/hubspot), [`docs/hubspot-nurture.md`](docs/hubspot-nurture.md) | A lead that is not ready hears from the company for 90 days, and the emails stop the day it qualifies |
| Monitoring: a test lead through the real form on a schedule, a tracking check every day | [`automation/monitors/`](automation/monitors), `automation/n8n/` | A broken form or a lead that lost its tracking is caught the same day. A clean run stays silent |
| Warehouse: leads, deals, ad spend and site visits modelled in SQL, to say which channels produce revenue | [`warehouse/`](warehouse) | Shows which channels produce revenue, not just leads |

Each part was checked against an answer key written before the build. The checks and their results are in each part's folder.

Also in the repo: an AI crawler log for the site ([`pipelines/ai_crawl/`](pipelines/ai_crawl)), built and tested, not collecting yet.

## What the site does today

- **Consent first.** All four consent mode signals are set to denied before the Tag Manager container loads. The banner updates them on choice and remembers the choice in a first-party cookie.
- **Click IDs and UTMs.** On landing it reads gclid, gbraid, wbraid, fbclid, li_fat_id, msclkid and the five UTM values. They are stored only after ad storage is granted. Before consent they are held in memory only.
- **Hidden fields.** Every form submit carries the click IDs, UTMs and the GA client ID, filled at submit time. They stay empty unless consent is granted.
- **One conversion event.** A successful submit pushes `generate_lead` with the form ID, form type and plan. The email is included for enhanced conversions and is the only personal data the data layer ever holds.
- **Lead API.** `/api/lead` validates the input, drops bot submits, and sends the lead to Salesforce and to HubSpot one at a time, so a failure in one never costs the other. It never logs an email address. Empty fields are left out so a repeat lead cannot wipe a stored click ID.

Pages: home, pricing, demo form, thanks, privacy.

## Tests

Unit tests in `site/tests/unit/` cover the tracking code (click ID parser, attribution storage, consent, hidden fields, the GA client ID reader, the referring domain), the demo form, the lead API and its Salesforce client, the bot checks, and what crawlers read (robots.txt, the sitemap, structured data, the AI crawl log).

Three browser tests run the demo form. One opens `/demo?gclid=TEST123`, accepts consent, submits, and checks the `generate_lead` push and the API payload. One rejects consent and checks the lead is still sent, with no click ID. One tries to submit with no fleet size.

```
cd site
npm install
npm test
npm run test:e2e
```

The unit tests run in GitHub Actions on every pull request that touches `site/`. The Salesforce, HubSpot, monitor and warehouse tests live in their own folders and run the same way. The browser tests and the live tests against the CRM accounts are run by hand.

## The portfolio site

The write-up of each build is on my portfolio: https://max-pickard-portfolio.vercel.app

The portfolio has its own repo. It lived in this one, in `proof/`, until December 12, 2026.

## Decisions and limits

- Every trade-off is one line in [`docs/decisions.md`](docs/decisions.md): chose X over Y because Z, accepting T.
- The site spec is in [`docs/spec-site.md`](docs/spec-site.md). Pages in the spec that are not built yet are not listed above.
- No ad account is connected, so nothing here proves a live import into Google Ads.
- The data is made up. Real CRMs have messes this one does not.

## Run it

```
cd site
cp ../.env.example .env.local   # then fill in the values
npm install
npm run dev
```

`HUBSPOT_TOKEN` is optional. Without it the lead API validates the lead, logs one line and returns success without sending anything. `NEXT_PUBLIC_GTM_ID` is optional. Without a valid ID no container loads.

## Who wrote what

I design and run this. Claude Code writes most of the code from my specs. The tests, the answer keys and the decisions file are how I check the result.

## Not in this repo

Client names, client data and anything from my employer. Secrets live in environment variables and a pre-commit hook blocks commits that contain one.
