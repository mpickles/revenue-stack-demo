# Tracked site: consent, click IDs and one conversion event

Status: live. The site code is live at https://roadwren-demo.vercel.app. Tag Manager and GA4 are live and the accept and reject runs passed on Nov 29, 2026. The HubSpot account, the nurture and the two monitors were finished by Dec 3, 2026.

A B2B demo site that only stores a click ID after the visitor accepts, and carries it through the form into the CRM. It is for a marketing team that needs to prove its tracking respects consent and still closes the loop.

## What works today

1. All four consent signals are set to denied before the Tag Manager container loads.
2. On landing, the site reads gclid, gbraid, wbraid, fbclid, li_fat_id, msclkid and the five UTM values. Before consent they are held in memory only. After Accept they are stored in a first-party cookie.
3. Every form carries hidden fields for the click IDs, the UTM values and the GA client ID. They are filled at submit time and stay empty unless consent was given.
4. A successful submit pushes one `generate_lead` event.
5. The lead API checks the input, then creates or updates a Salesforce lead and a HubSpot contact. It never logs an email address.

The site code is in [`site/`](../site). The spec it was built from is [`docs/spec-site.md`](../docs/spec-site.md).

## Tag Manager and GA4 (Nov 29, 2026)

Container GTM-NPC2XP3W, exported to [`container.json`](container.json). GA4 property G-PLHC4RX21Q.

| Item | What it does |
|---|---|
| Google tag - GA4 | Loads GA4 on Initialization - All Pages. Consent mode is advanced, so it sends cookieless pings while consent is denied |
| CE - generate_lead | Fires on the site's `generate_lead` data layer push after a good submit |
| GA4 Event - generate_lead | Sends `generate_lead` with `form_id`, `form_type` and `plan` |
| Four variables | The measurement ID as a constant, and the three data layer values |

`generate_lead` is a key event in GA4, with no default value. GA4's own form tracking (enhanced measurement, form interactions) is off, so the site's event is the only lead event.

| Run | Result |
|---|---|
| Accept, `/demo?gclid=TEST-ACCEPT-1` | `generate_lead` in GA4 Realtime, counted as a key event. Salesforce lead has GCLID `TEST-ACCEPT-1` and consent true, became MQL, and the n8n alert posted it to Slack |
| Reject, `/demo?gclid=TEST-REJECT-1` | Google requests carry `gcs=G100` and `npa=1`. Salesforce lead has no GCLID and consent false |
| No choice made | Nothing in Realtime. Same as reject: cookieless pings only, which GA4 does not show in Realtime |

## AI search channel in GA4 (Dec 6, 2026)

A custom channel group in the GA4 property, built by hand in Admin > Data display > Channel groups. It is a copy of the default group with one channel added at the top.

| Setting | Value |
|---|---|
| Group | Roadwren channels |
| Channel | AI Search, first in the order, above Referral and above GA4's own AI Assistant channel |
| Rule | Source matches regex `chatgpt\.com\|chat\.openai\.com\|perplexity\.ai\|gemini\.google\.com\|copilot\.microsoft\.com\|claude\.ai` |

Why a custom channel when GA4 has had a default AI Assistant channel since May 2026: the default only covers the assistants Google lists, so the rest land in Referral. The custom rule is a list this project controls and can extend.

The rule reads Source, so it catches both ways an AI visit arrives: with a referrer (source is the referring site) and with `utm_source=chatgpt.com` and no referrer, which is how ChatGPT tags its links. The second kind is what a referrer-only rule files as Direct.

What it cannot see, so the number is a floor: visits from an assistant's app with no referrer and no tag, a buyer who reads an AI answer and types the address later, and Google's AI Overviews, which arrive as Organic Search. The demo form's "How did you hear about us?" question is the check on that gap.

Test: one visit to `/?utm_source=chatgpt.com` with consent accepted, sent Dec 6. Custom channel groups do not show in Realtime. The check is the next day, in Reports > Acquisition > Traffic acquisition with the dimension set to Roadwren channels. Not yet checked.

## What is left

- Three of the six test runs in the table below: withdraw, returning visitor and iPhone click. Reject and Accept passed on Nov 29, 2026. Repeat submit passed on the Salesforce side on Nov 28 (Part G, test 3, in [`crm/salesforce/README.md`](../crm/salesforce/README.md)). The HubSpot contact was not checked in that run.

## How it will be graded

| Run | Passes when |
|---|---|
| Reject | No `_ga` cookie and no stored click ID. Requests to Google carry `gcs=G100` |
| Accept | `generate_lead` shows in GA4. The HubSpot contact has the click ID and both UTM values. Requests carry `gcs=G111` |
| Withdraw | After accepting and then rejecting, the stored click ID is gone |
| Returning visitor | A saved Accept is applied before the container loads |
| iPhone click | A landing with gbraid and no gclid stores the gbraid |
| Repeat submit | The same email sent twice is one contact, and the first click ID is still on it |

## Three choices

- Advanced consent mode over basic. Google tags load with every signal denied and send requests with no cookies, so Google can model conversions from visitors who reject. A company whose legal team wants nothing sent before consent would pick basic.
- Last touch over first touch for click IDs. The most recent ad click is the one an ad platform will match an offline conversion to.
- Click IDs are held in memory before consent, not in browser storage. Browser storage is storage too and needs the same consent.

The full list, one line each, is in [`docs/decisions.md`](../docs/decisions.md).

## Tests

The unit tests and three browser tests are in [`site/tests/`](../site/tests). GitHub runs the type check and the unit tests on every pull request that touches the site.

## Limits

- No ad account is connected. Nothing here proves a live import into Google Ads.
- The `gcs` codes come from consent tool guides, not from a Google page.
- One made-up company. A real site has more forms, more tags and older code.

## About the data

The systems are real and running. Every person, company and lead is made up.
