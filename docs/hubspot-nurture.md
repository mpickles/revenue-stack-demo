# HubSpot nurture: small fleet nurture

Build 0. Roadwren's sales team only talks to fleets of 20 vehicles and up
(company brief, section 2). A fleet of 1 to 19 is saved in Salesforce as
Nurture, reason "Below fleet threshold", and nobody calls it. This nurture
keeps those contacts warm with five emails over 90 days and stops the moment
the contact grows, changes stage in Salesforce, or unsubscribes.

Salesforce decides the stage. HubSpot's Salesforce integration carries that
decision into HubSpot, and the nurture reads it. HubSpot keeps no copy of the
fleet rule.

It runs in a HubSpot developer test account. Marketing email from a test
account only reaches users of that account, so planted contacts are graded on
what the workflow recorded, and the owner's own address gets the real emails.

Status: live. Built and tested on Dec 1, 2026: four cases by hand, then the 10-contact scripted run, 10 of 10. Live with the real waits.

## The flow

```mermaid
flowchart TD
  F[Demo form] --> SF[(Salesforce lead)]
  SF -->|sync: Salesforce wins| C[HubSpot contact]
  C --> T{Stage Nurture, reason Below fleet threshold, fleet 1-19, not the monitor, not unsubscribed, not on Do not nurture}
  T -->|no| X0[Never enters]
  T -->|yes| S[Status: Enrolled. Set as marketing contact]
  S --> E1[Email 1, day 0]
  E1 --> G1{Gate}
  G1 -->|pass, day 7| E2[Email 2]
  E2 --> G2{Gate}
  G2 -->|pass, day 21| E3[Email 3]
  E3 --> G3{Gate}
  G3 -->|pass, day 45| E4[Email 4]
  E4 --> G4{Gate}
  G4 -->|pass, day 90| E5[Email 5: how many vans now?]
  G1 & G2 & G3 & G4 -->|fleet is not 1-19| XG[Exited: fleet grew]
  G1 & G2 & G3 & G4 -->|stage is not Nurture| XS[Exited: stage changed]
  G1 & G2 & G3 & G4 -->|unsubscribed or opted out| XU[Exited: unsubscribed]
```

Every step writes **Nurture Status** on the contact: Enrolled, Email 1 sent
to Email 5 sent, Exited: fleet grew, Exited: stage changed, Exited:
unsubscribed. Blank means the contact never entered.

Internal values, as HubSpot stores them: `enrolled`, `email_1_sent` to
`email_3_sent`, `Email 4 sent`, `Email 5 sent`, `exited_grew`,
`exited_qualified` (label "Exited: stage changed"), `exited_unsubscribed`.

## Builder conversion (Dec 3)

"Small fleet nurture" was built by hand in HubSpot's legacy workflow builder
and converted to the new builder on Dec 3, so all the nurture workflows live in
one builder and can be edited with Breeze. Checked by comparing the exports
before and after: the trigger is identical, all 32 actions keep their IDs and
order, and the four gates carry the same properties, values, blank handling
and next steps. Only the format changed (list branches became criteria
branches, the suppression list moved into a filter).

## After day 90: check-ins, sunset and one re-entry

Status: built and live Dec 3: check-ins, sunset exit date, one re-entry. Scripted run Dec 3: 9 of 11, both misses in the test harness (see "Scripted run, Dec 3").

```mermaid
flowchart TD
  E5[Nurture: Email 5 sent, day 90] --> W1[Wait 90 days]
  W1 --> C1{Gate} -->|pass| S1[Resend fleet question. Check-in 1 sent, day 180]
  S1 --> W2[Wait 90 days] --> C2{Gate} -->|pass| S2[Resend. Check-in 2 sent, day 270]
  S2 --> W3[Wait 95 days] --> C3{Gate} -->|pass| S3[Resend. Check-in 3 sent, day 365]
  S3 --> SU[Exited: no change after a year]
  C1 & C2 & C3 -->|fleet not 1-19 / stage not Nurture / unsubscribed| X[Same three exits as the nurture]
```

- **"Small fleet check-ins"**, a second workflow. Starts when Nurture Status
  changes to Email 5 sent, every time it does. Each quarter it runs the same
  gate as the nurture, then resends email 5 ("how many vans now?"), because
  fleet size only changes when the contact answers. After the day 365 send it
  sets **Exited: no change after a year** (`exited_sunset`), which stamps
  Nurture exit date like the other exits.
- **One re-entry.** The nurture raises **Nurture entries** (`nurture_entries`)
  by 1 at enrollment and has re-enrollment on. Its trigger has two groups:
  the entry rule with Nurture entries unknown ("first time in"), or member of
  the active segment **Nurture re-entry due** (id 67): the entry rule plus
  Nurture entries is 1, Nurture Status is Exited: fleet grew or Exited: stage
  changed, and Nurture exit date is more than 90 days ago. Unsubscribed and
  sunset never come back.
- **Why a segment (Dec 3).** A date filter inside a workflow trigger only
  re-enrolls when that date property changes (HubSpot's re-enrollment rules),
  so a contact back at Nurture before day 90 would never re-enter by time
  alone. A segment's membership is rechecked as the days pass, and joining a
  segment re-enrolls. The segment was made from the trigger group's own
  filters, so the rule is the same, only the timing changed.
- New statuses: Check-in 1 sent, Check-in 2 sent, Check-in 3 sent, Exited: no
  change after a year.
- Re-entry was built Dec 3: two filter groups on the nurture's trigger ("first
  time in" and "the one re-entry"), "Records can repeat runs" on, and an
  "Increase property value" step right after Enrolled. Published with "only
  start runs when records become eligible after publishing", so nobody already
  matching got the emails again. Breeze added the counter step but cannot edit
  triggers, so the two groups were set by hand. **Breeze's miss:** its counter
  step pointed at a property HubSpot flagged as "no longer exists"; it would
  have failed on every contact. Caught in the editor before publishing and
  re-picked by hand.

Built Dec 3 with Breeze Assistant from a one-paragraph spec (the trigger, the
three waits, the gate in order, the email to resend, the statuses), approved
as a draft, published after a look at the canvas, then checked against the
export. Breeze's one choice: a single shared set of the three exit steps that
all three gates point to, over three copies per gate as in the nurture. Same
behavior with fewer steps. `test_nurture.py` checks that every gate leads to
the right exit, the waits add up to day 365, every send is email 5, and the
statuses run Check-in 1, 2, 3, then the sunset.

**Nurture exit date** (`nurture_exit_date`, date) records when a contact left.
A separate workflow, "Nurture exit date", triggers when Nurture Status changes
to any of the three exits, lets a contact run again on a later exit, and sets
the date to the day the action runs. Export: `crm/hubspot/workflows/nurture-exit-date.json`.

Built Dec 3 with HubSpot's Breeze Assistant from this prompt:

```
Create a contact-based workflow named "Nurture exit date".
Enrollment trigger: Nurture Status is any of Exited: fleet grew, Exited: stage changed, Exited: unsubscribed.
Turn on re-enrollment when Nurture Status changes.
One action: edit record, set Nurture exit date to the date of step.
Do not enroll contacts who already meet the trigger.
```

What Breeze chose: a "Property value changed" event trigger in place of the
filter trigger the prompt asked for. Kept, because an event trigger fires on
each change and never picks up contacts who already had an exit, which covers
both the re-enrollment and the no-backfill lines of the prompt. It created the
workflow as a draft. Checked by hand before publishing: the three exits on the
trigger, "Records can repeat runs" on, and the action set to "Use the date the
action completes". `test_nurture.py` checks the same three things against the
export.
The last two emails' options were added by hand, so their value is the label.

## The emails

Generated by `crm/hubspot/email_templates/build.py` as coded templates and
checked by `test_email_templates.py` against `docs/brand.md`.

| Day | Subject | Job |
|---|---|---|
| 0 | 3 leaks in a small fleet | Say plainly that sales will not call, then give something useful |
| 7 | The whiteboard broke at 20 vans | One story, labelled as an illustration |
| 21 | Your 5-minute Friday fleet check | A checklist that needs no software |
| 45 | The 20-van wall | Three signs the shop is about to outgrow its tools |
| 90 | How many vans now? | A plain note with three links to the demo form, fleet size already chosen |

## Rules

| Rule | Value | Why |
|---|---|---|
| Who enters | All of: Salesforce stage is Nurture, Stage Reason is Below fleet threshold, Salesforce Fleet Size is 1-19, Company name is not Roadwren Monitor, Unsubscribed from all email is not true (blank counts as not true) | One rule, decided in Salesforce. A lead parked in Nurture for another reason is a 20+ fleet and gets different emails |
| Who never enters, or is removed at any point | Anyone on the segment "Do not nurture": HubSpot Lifecycle stage is Customer or Evangelist, or Company name is Roadwren Monitor | A second safety net beside the enrollment rule |
| Enrolls | Once, plus one re-entry 90 days after a "fleet grew" or "stage changed" exit (see "After day 90") | A second form fill must not restart the emails |
| Marketing contact | Set before the first send | HubSpot only sends marketing email to marketing contacts, and contacts synced from Salesforce are not marked as one |
| Gate before emails 2, 3, 4 and 5 | Checked in this order: Fleet Size is not 1-19, Salesforce stage is not Nurture, Unsubscribed from all email is true OR Opted out of email: Marketing Information is yes | The first match wins, so the recorded reason is the most specific one |
| Remove when the enrollment rule stops matching | Off | With it on, a contact would leave before a gate could record why |
| Waits | 7, 14, 24 and 45 days; check-ins 90, 90 and 95 days. 1 minute each in the test run (15 before Dec 3) | Emails land on day 0, 7, 21, 45 and 90; check-ins on day 180, 270 and 365 |
| The day 90 answer | A link to `/demo?fleet=<band>`, then a normal form submit | A click alone never changes a lead, so a mail scanner that follows links cannot qualify anyone |
| HubSpot Lifecycle stage | Follows Salesforce through the workflow "Lifecycle stage from Salesforce": MQL is Marketing Qualified Lead, SQL is Sales Qualified Lead, everything else is Lead | HubSpot's own reports read HubSpot's field |
| Lead scores | Inform, never qualify | Brief section 10: MQL is a rule, not a score |

## Lead scores

**Roadwren fit**

| Group (limit) | Rule | Points |
|---|---|---|
| Fleet size (60) | Salesforce Fleet Size | 1-19: 5. 20-49: 30. 50-199: 50. 200-499, 500-999, 1,000+: 60 |
| Work email (20) | Email Domain is not equal to any of gmail.com, yahoo.com, hotmail.com, outlook.com, icloud.com, me.com, aol.com, live.com, msn.com, proton.me, protonmail.com | 20 |

The domain rule is an exact match. "Does not contain" would count acme.com as
free email, because it contains me.com.

**Roadwren engagement**

| Group (limit) | Rule | Points |
|---|---|---|
| Nurture clicks (30) | Clicked a link in a marketing email | 10 each time |

Opens are not scored. Mail apps and security scanners open email on their own.

## Scorecard

Dashboard "Small fleet nurture scorecard": contacts by Nurture Status, contacts
enrolled, small fleets that came back qualified (Nurture Status known and
Salesforce stage MQL or SQL), and clicks, unsubscribes and spam reports per
email. No open rate.

## Test run, Dec 1, 2026

Four contacts, 15-minute waits, one hour end to end.

| Case | What was done | Expected | Result |
|---|---|---|---|
| Stays under 20 | Form fill with the owner's address, fleet 1-19 | Five emails, 15 minutes apart, status Email 5 sent | Pass. All five arrived. The first landed in spam |
| Fleet grew | Fleet Size changed to 20-49 in Salesforce during the first wait | Exited: fleet grew, no email 2 | Pass |
| Stage changed | Stage changed in Salesforce during the first wait | Exited: stage changed, no email 2 | Pass |
| Unsubscribed | Unsubscribed from every subscription type during the first wait | Exited: unsubscribed, no email 2 | **Failed, then passed.** The first gate let the contact through. Fixed and caught at the second gate |

## What the test found

1. **Unsubscribing by type does not set "Unsubscribed from all email".** The gate checked only that field, so an opted-out contact passed and was stamped "Email 2 sent". HubSpot itself would not deliver that email, but the record was wrong. Each gate now also checks the Marketing Information opt-out.
2. **Negative filters skip blanks.** "Is not equal to" and "is none of" leave out contacts where the field is empty unless "include empty" is ticked. Without the tick on the unsubscribe rule, nobody would have enrolled.
3. **Five conditions first landed in five OR groups.** That would have enrolled nearly every contact. Caught on review before turn-on.
4. **HubSpot rewrites two tracking tags.** See below.
5. **The status stamp runs even when HubSpot drops a send.** "Email N sent" means the workflow reached that step, not that the email was delivered. Delivery is read from the email report.
6. **A free-mail sender address is rewritten and can land in spam.** A real company sends from its own domain with its email records set.

## Scripted run, Dec 1, 2026, evening

`run_nurture_test.py` with 15-minute waits: 10 planted contacts, graded on
Nurture Status, Salesforce stage and fit score. Final grade: **10 of 10**.
It found two bugs the hand test had not, both fixed in HubSpot during the run:

7. **The entry rule shut out every new contact.** The Marketing Information opt-out check, added to the entry rule after finding 1, had "include empty" unticked. A new contact has that field blank, so nobody could enroll: after 20 minutes all ten were correct in Salesforce and none had entered. Same cause as finding 2, in a new place. Fixed by ticking "include empty"; the waiting contacts then enrolled.
8. **The work-email points went to free email.** The Roadwren fit rule read "is equal to any of" the free domains instead of "is not equal to any of", so gmail addresses got the 20 points and work addresses got none. Every fit score missed on the first grade. Fixed; the regrade matched all ten.

Every Nurture Status and Salesforce stage matched the key on the first grade: six enrolled, four never entered (a customer, a 20-49 fleet, the monitor's company, no fleet size), the fleet that grew exited as grown, the disqualified lead exited as stage changed, the opt-out exited as unsubscribed, and the double form fill made one contact and one run.

The hand test's four contacts were made by the form, which writes to Salesforce directly. The scripted run makes contacts in HubSpot only and relies on the sync to create the Salesforce leads, so it also proved that path: all leads appeared in Salesforce within seconds and the stages came back to HubSpot.

## Scripted run, Dec 3, 2026

`run_nurture_test.py` with every wait at 15 minutes, 11 contacts, now also
graded on Nurture entries and Nurture exit date. Final grade: **9 of 11**.

Every case the new work added matched the key: N03 was disqualified, its exit
date set back 100 days, sent back to Nurture, re-entered (entries 2) and ran
through the three check-ins to the sunset; N11, sent back under 90 days, did
not re-enter; every exit stamped an exit date; the grown, disqualified and
never-enrolled contacts matched as on Dec 1.

The two misses never entered the nurture at all, for reasons in the test
setup, not the workflows:

9. **N01 had no Salesforce lead.** `--delete` deleted N01's lead but kept
   the HubSpot contact (the owner's inbox), which still pointed at the deleted
   lead. The sync never made a new one, so no stage came back and the entry
   rule never matched. Checked in Salesforce: no Pinecrest Plumbing lead.
   Fix: `--delete` now deletes N01's contact like the others.
10. **N04 was already opted out.** HubSpot keeps an address's unsubscribe after
   the contact is deleted, and N04's address was opted out on purpose in the
   Dec 1 run. The re-planted contact matched every rule but the opt-out one,
   which is the entry rule working. Its Salesforce lead is there, at Nurture.
   Fix: N04 has a new address, and the run now stops a minute in if any
   planted contact starts out unsubscribed.

Not re-run for these two: the unsubscribe exit passed on Dec 1, and N01's path
(stay to the sunset) is the one N03 took after its re-entry.

## Late re-entry run, Dec 3, 2026, evening

Same 11 contacts, every wait at 1 minute, the script checking every 10
seconds, about 15 minutes end to end. Re-entry now through the "Nurture
re-entry due" segment. Final grade: **11 of 11**, and the separate check
passed: N11, sent back to Nurture on the day it exited, stayed out (still
Exited: stage changed, entries 1) for the two-minute hold. Its exit date was
then set back 100 days, the segment took it in, and it re-entered and ran to
the sunset with Nurture entries 2. N03 did the same through the segment with
its date set back before the return. Waits restored to the real ones after.

## Tracking, as observed

The templates tag every link with `utm_source=hubspot`, `utm_medium=email`,
`utm_campaign=nurture_below_threshold` and `utm_content=e{n}_{link}`. On a
workflow email HubSpot keeps the campaign and medium and replaces the other
two, even with source tracking set to "only if no existing tags":

| Tag | In the template | What arrives on the site |
|---|---|---|
| utm_campaign | nurture_below_threshold | nurture_below_threshold |
| utm_medium | email | email |
| utm_source | hubspot | hs_automation |
| utm_content | e1_button | HubSpot's ID for that email |

So the site and GA4 can tell that a visit came from this nurture and from
which email. Which link was clicked comes from HubSpot's click report for the
email.

## Scripts

All in `crm/hubspot/`, standard library only, key in `.env` (`HUBSPOT_ADMIN_KEY`, `NURTURE_INBOX`).

| Script | What it does |
|---|---|
| `create_properties.py` | Makes the Roadwren property groups, the site's properties and Nurture Status (Enrolled, Email 1 to 5 sent, three exits) and Nurture exit date. Safe to run twice. `--check` only lists what is missing |
| `run_nurture_test.py` | Plants the 11 contacts in `nurture_contacts.csv`, acts on cue (fleet grows and two reps disqualify after email 1, an opt-out of Marketing Information only after email 2, made through the API), sends the two disqualified contacts back to Nurture once their exit date is stamped (N03 with the date set back 100 days, so it re-enters once; N11 the same day, so it does not), then grades status, Salesforce stage, Nurture entries, exit date and fit. Nobody has to watch it. Needs all seven waits at 15 minutes and the Salesforce CLI signed in. About 130 minutes. `--delete` removes every planted contact, the inbox one included, and their leads. Stops a minute in if a planted contact starts out unsubscribed |
| `grade_nurture.py` | Reads only. Compares each planted contact's Nurture Status, Salesforce stage, Nurture entries, exit date and fit score with the key |
| `export_workflows.py` | Reads only. Writes the three workflows to `crm/hubspot/workflows/` as sorted JSON with the per-save fields left out, so a change in HubSpot is a diff in git. Needs the `automation` scope |
| `test_nurture.py`, `test_export_workflows.py` | Offline tests: `python -m unittest discover -s crm/hubspot -p "test_*.py"` |

The 10-contact run is wider than the four-contact run on Dec 1: it adds a
customer, a free-mail address, a 20-49 fleet, a double form fill, the monitor
and a lead with no fleet size, none of which should enroll twice or at all.

## Known limits

- HubSpot's Lifecycle stage only moves forward. When Salesforce moves a lead back (SQL to Nurture, say), "Lifecycle stage from Salesforce" is blocked and HubSpot keeps the later stage. Seen in the scripted run on N05, planted as a customer while Salesforce said Nurture, which is the right outcome there. Accepted: Salesforce's stage is the one the nurture and the reports read. The usual workaround, clearing the stage before setting it, would let a sync error demote a real customer.
- The nurture is in HubSpot's classic workflow builder, which HubSpot now offers to convert. Not converted: the tested behavior and the exported file are for the classic version, and a conversion would need the scripted run again.
- The lifecycle workflow was built with HubSpot's AI builder. Workflows made there cannot be enrolled by hand, so contacts that already had a stage were not backfilled.
- The sync signs in to Salesforce as the admin user, not a dedicated integration user.
- The sync is not instant. A change in Salesforce can take minutes to reach HubSpot, so a gate can read a stale value. The real waits are days, so this only matters in a test.
- Replies go to the sender's own inbox (the reply-to is the owner's address), not into HubSpot, so a reply does not stop the nurture. Production design, not built here: the reply-to is a HubSpot team inbox, a reply is logged on the contact and sets Nurture Status to Exited: replied (added to the "Do not nurture" segment, which stops active runs), and a task goes to the owner. Tried Dec 3: the team inbox "Nurture replies" exists, but a test account cannot verify its address as a reply-to (the verification email is never delivered), and forwarding a personal Gmail into it was not worth it for a demo whose only possible replier is the owner.
- Not checked in Outlook or on a phone's mail app. Checked in Chrome and in Gmail on the web.
- Workflow export depends on HubSpot's workflows API, which can hide or refuse workflows that set properties. Both of these do. If the export cannot reach one, the JSON for it is missing and the screenshots stay the record.
