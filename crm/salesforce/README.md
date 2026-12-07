# Salesforce: lead to campaign, routing and the path back to ads

Status: live. The Salesforce account is a free Developer Edition. Every lead in it is made up.

## What this part does

1. The Roadwren demo form sends a lead into Salesforce with its fleet size, UTM values, click IDs, referring domain and consent choice. It goes through the Salesforce API, signed in as an integration user that can create and edit leads and nothing else. Web-to-Lead is not used, because it never tells the site whether a lead was saved. A repeat form fill updates the open lead with the same email.
2. No lead is ever blocked. A lead that does not fit is saved with a stage and a reason that say why.
3. Two record-triggered Flows judge the lead. One runs before the lead is saved and sets the fields on the lead. One runs after it is saved, sets the owner queue and adds the lead to its campaign. The fleet size rules are not typed into either Flow. They are six records of a custom metadata type, Fleet Band, that the Flows look up. Between them they set the lifecycle stage, the stage reason, the segment, the expected annual value, the Lead Source, the campaign and the owner queue.
4. Three validation rules guard what a person does by hand. `Stage_Reason_Required` stops a move to Nurture or Disqualified without a reason. `MQL_Needs_Fleet_Size` stops a lead being released to MQL with no fleet size or below the floor. `Convert_Only_From_SQL` stops a conversion from any stage but SQL. None of them can stop a form lead. A custom permission, Bypass Lead Automation, is the off switch for the rules and the Flows during a bulk load.
5. When a lead converts, the click IDs, UTM values and consent fields carry over to the opportunity.
6. A third Flow waits one day after a lead becomes MQL. If the lead is still MQL, it ticks Response Overdue and sends an alert.
7. The route back to Google Ads is Google's Data Manager connector for Salesforce, which reads the Lead and Opportunity directly. Roadwren has no Google Ads account, so this build proves the side the connector reads: the click ID, email, consent, MQL date and value survive onto the deal.
8. Five reports and a dashboard, Roadwren funnel, show the funnel. Each report was checked cell by cell against a query of the raw data.

The rules come from [`docs/roadwren-brief.md`](../../docs/roadwren-brief.md). The fields are listed in [`fields.md`](fields.md).

## The rules

The qualifying question is fleet size, in vehicles. The form offers six bands.

| Fleet size | Stage | Segment | Owner queue | Expected annual value |
|---|---|---|---|---|
| 1-19 | Nurture, reason "Below fleet threshold" | Below Threshold | Nurture Queue | blank |
| 20-49 | MQL | Small Business | Small Business Queue | $4,560 |
| 50-199 | MQL | Mid-Market | Mid-market Queue | $11,400 |
| 200-499 | MQL | Mid-Market | Mid-market Queue | $45,600 |
| 500-999 | MQL | Enterprise | Enterprise Queue | $114,000 |
| 1,000+ | MQL | Enterprise | Enterprise Queue | $228,000 |
| blank | New, no reason | blank | Needs Review Queue | blank |

| Rule | Logic |
|---|---|
| Free email | A gmail, yahoo, hotmail or outlook address with 20 or more vehicles is saved as New, reason "Free email needs review", in the Needs Review Queue. It keeps its segment and value. Capitals make no difference |
| Order | No fleet size is checked first, then under 20 vehicles, then free email. So a free email under 20 vehicles is Nurture, not New |
| Consent | Consent never changes the stage or the owner. It only decides whether the lead may be sent to an ad platform |
| Channel, with a UTM | utm_medium of cpc or ppc is Paid Search. paid_social is Paid Social. email is Email. referral is Referral. Any other value is Other. Upper and lower case are treated the same |
| Channel, no UTM | Read from the Referring Domain: a search engine is Organic Search, an AI assistant is AI Search, another website is Referral, blank is Direct |
| Lead Source | The channel is written to the standard Lead Source field |
| Campaign | Each channel is a parent campaign with no members. The lead joins the child campaign named as its utm_campaign value. A channel campaign is never matched, even when a utm_campaign has its name. With no utm_campaign it joins the channel's catch-all, such as "Direct - Other" |
| Stage reason | Required on Nurture and Disqualified |
| Owner | Set after the save, by the second Flow. Salesforce runs its own lead assignment after a before-save Flow and a Web-to-Lead lead always goes through it, so an owner set before the save would be overwritten. A lead a rep has taken is never pulled back to a queue |
| Free email release | A person sets the stage to MQL by hand. The first Flow clears the reason and the second sends the lead to its segment's queue. The free email check runs every time the first Flow judges the stage, on creation and on a Fleet Size change, unless the lead is already MQL. So a lead held for review stays held when the form is sent again, and a released lead is not sent back |

## The answer keys

Two files. Each row states the result it should get: stage, stage reason, segment, expected annual value, Lead Source, campaign and owner queue. The build is graded against these files.

The expected columns are not typed by hand. [`make_answer_keys.py`](make_answer_keys.py) works them out from the rules in the brief. To change a test lead, edit its input columns and run the script again.

```
python crm/salesforce/make_answer_keys.py
python crm/salesforce/make_answer_keys.py --check
```

The first command rewrites both files. The second changes nothing and fails if a file no longer matches the rules.

| File | Rows | Expected "created" | Expected "updated" | Load order |
|---|---|---|---|---|
| `test_leads.csv` | 25 | 25 | 0 | First |
| `test_leads_edge_cases.csv` | 12 | 10 | 2 | Second, after the first file is in. D01 and D02 load last, on their own, matched on Email |

The second file has to load after the first because two of its rows repeat leads from the first file.

Across all 37 rows:

| Expected stage | Rows | | Expected owner queue | Rows |
|---|---|---|---|---|
| MQL | 26 | | Mid-market Queue | 18 |
| New | 9 | | Needs Review Queue | 9 |
| Nurture | 2 | | Small Business Queue | 5 |
| | | | Enterprise Queue | 3 |
| | | | Nurture Queue | 2 |

### Campaigns to create first

The keys expect these campaigns to exist in your Salesforce account before the leads are loaded. The eight parents hold no members. Set Type to the channel's name on each parent and its children, and a Status and Start Date on all of them. There is no campaign for the year: these campaigns are always on, and a period is a date filter on the report.

| Parent (channel) | Child campaigns |
|---|---|
| Paid Search | brand_search, fleet_tracking, competitor, maintenance_alerts, enterprise, Paid Search - Other |
| Paid Social | ops_leaders, safety_scores, Paid Social - Other |
| Email | october_issue, Email - Other |
| Referral | fleet_summit, Referral - Other |
| Organic Search | Organic Search - Other |
| AI Search | AI Search - Other |
| Direct | Direct - Other |
| Other | Other - Other |

### What the edge cases test

| Rows | Case | Expected |
|---|---|---|
| R01, R02 | No fleet size, with a UTM and without | New, no reason, Needs Review Queue. Segment and value are blank |
| R03 | No fleet size, no UTM, came from gemini.google.com | Channel AI Search. The AI assistant list is checked before the search engine list |
| R04 | Free email with no fleet size | New, no reason. The free email rule needs 20 or more vehicles, and a blank is not 20 or more |
| C01, C02 | utm_medium typed as `CPC` and `Paid_Social` | Same channel as lower case |
| C03 | utm_medium misspelled as `paidsocial` | Channel Other, so the typo shows. The lead still joins its real campaign, because a campaign is found by name |
| B01 | Free email at 20-49 vehicles, the lowest band the rule covers | New, reason "Free email needs review", Needs Review Queue |
| B02 | Free email at 1-19 vehicles | Nurture, reason "Below fleet threshold". The fleet size rule wins |
| B03 | Free email typed in capitals | Same as lower case |
| D01 | Same person as T01, sent again | Not confirmed, see below |
| D02 | Same email as T02 with a different name | Not confirmed, see below |

The first file covers the rest: every fleet band, consent refused with a click ID present (J01, J04), free email at 20 or more vehicles (J02, J03, J05), and a lead with no UTM from a search engine (T09), an AI assistant (T18), another website (J05) and nowhere (T10).

## Duplicates

The brief's rule: the same person sending the form again is one lead, and the repeat is logged.

The form meets it in the site, not in Salesforce. Before it creates a lead, the site looks for a lead with the same email that is not converted. If it finds one it updates that lead with the latest values, adds 1 to Form Fill Count and stamps Latest Form Fill Date.

The Standard Lead Duplicate Rule has to be set to Allow, with Report ticked and Alert unticked, before the form is connected. As pulled on Nov 25 it still had Alert ticked, and through the API an alert refuses the lead. It matches on more than the email, so set to Block or Alert it could refuse a real second person who comes in through the API. With Allow and Report the lead is saved and the pair is listed under Duplicate Record Sets.

Run in Part M on Nov 29, 2026: D01 and D02 loaded as an upsert matched on Email, the same operation the Data Import Wizard's "Add new and update existing records" runs. Neither made a new lead. Each updated the lead it matched, and the stage, owner and value stayed where they were, because the fleet size did not change and Flow 1's JudgeStage only judges again when it does. So both rows now expect "updated" with the results of the row they repeat. A repeat with a different fleet size is not tested and stays "not confirmed".

Found: the import overwrites the person's details. D02 carries T02's email and a different name, and the lead's name became Joan Pruitt. An import matched on email trusts the file over the record. Form Fill Count does not move on an import either. Only the site counts a repeat.

Limit: a repeat is matched on the exact email. The same person using a second address becomes a second lead.

A Nurture lead who sends the form again is judged again by the first Flow, which watches Form Fill Count. A repeat only replaces a click ID or UTM value when the new form fill carries one. When conversions go back to Google, Latest Form Fill Date is the click date to use when there is one, so a conversion is never dated before its click.

## The setup, saved as files

Fields, the validation rule, both Flows, their tests, the queues and the lead field mapping are pulled out of Salesforce as files with the Salesforce CLI, so the build can be read and compared without logging in.

One-time setup on Windows:

1. Install the Salesforce CLI from https://developer.salesforce.com/tools/salesforcecli (the Windows installer).
2. Open a new terminal and run `sf version` to check it works.

Then, from this folder (`crm/salesforce`):

```
sf org login web --alias roadwren-dev --set-default
sf project retrieve start --manifest manifest/package.xml
python strip_queue_members.py
```

The first command opens a browser to log in. The login is stored on the computer, outside this repo. The second command writes the files into `force-app/`. The third takes the queue members back out of the queue files. A pull writes them in as Salesforce usernames, this repo is public, and a username only exists in one account, so who sits in each queue is set by hand in each account. `python strip_queue_members.py --check` changes nothing and fails if a queue file still has members.

If the installer says it could not update PATH, add `C:\Program Files\sf\bin` to the user PATH by hand and open a new terminal. If the account is opened with a Google sign-in, the browser page still wants the Salesforce username and password.

`manifest/package.xml` lists what to pull: every custom field in [`fields.md`](fields.md), the three validation rules, the off switch permission and its permission set, the Flows and their tests, the queues, the duplicate rules, the lead field mapping, the Fleet Band type with its six records, and the campaign Type and Lead Source lists, which hold the channel names. A field's name is its label with underscores and `__c` on the end. The consent checkbox is `Ad_User_Data_Consent__c` on both the Lead and the Opportunity. If a name in your Salesforce account is different, edit the file to match. Campaigns are records, not setup, so the manifest does not pull them. Only their Type list comes across. The manifest was first run on Nov 25, 2026. It found one wrong name, the Lead's consent checkbox, which this file had as `Consent_Given__c`. Everything not built yet comes back as a "cannot be found" warning, and the rest still downloads.

## Who can do what

An outside program never signs in as an administrator. It signs in as its own user, the Integration user, through an External Client App with the client credentials flow, and gets only what one permission set allows. A rep gets a second permission set. The rules are section 9 of the [company brief](../../docs/roadwren-brief.md).

| Permission set | For | On Leads | May edit | May only read |
|---|---|---|---|---|
| Roadwren Integration | The site form, later n8n | Read, Create, Edit. No Delete | What the form sends: email, fleet size, the five UTM values, the five click IDs, the three consent fields, Referring Domain, Landing Page, Form Fill Count, Latest Form Fill Date | Lifecycle Stage, Segment, Latest MQL Date |
| Lead Manager | A sales rep | Read, Create, Edit. No Delete | Lifecycle Stage, Stage Reason, Fleet Size | Everything the site or a Flow writes: the UTM values, click IDs and consent fields, Segment, Expected Annual Value, Lead Source, the stage dates, MQL Count, Response Overdue, Lead Email Copy, the two form fill fields, Referring Domain, Landing Page |

Roadwren Integration was built by hand in Setup and pulled into this folder. Lead Manager was written as a file and deployed:

```
sf project deploy start --metadata PermissionSet:Lead_Manager
```
A field deployed from these files is not visible to your own admin user until a permission set that lists it is assigned to you. If a query fails with "No such column" on a field you just deployed (this happened with `Heard_From__c`), run:

```
sf org assign permset -n Lead_Manager -o roadwren-dev
```


Set by hand in each account, because the files do not carry them: the Integration user and its Salesforce API Integration license, the assignment of each permission set, the External Client App and its Run As user. The key and the secret are never in this repo. Their names are in `.env.example`.

To prove the sign-in is tight, put the three `SALESFORCE_` values in a `.env` file and run:

```
python check_signin.py
```

It signs in as the Integration user and makes three reads. A Lead with allowed fields should work. A Lead field that is not on the list and an Opportunity should both be refused. The refusals are the result that matters. It only reads, and it never prints the secret or the token.

Result, Nov 28, 2026. The first run gave 2 of 3: the Integration user could read Expected Annual Value, a field its permission set does not list. The cause was its profile, Minimum Access - API Only Integrations. Salesforce ticks every new custom field for every profile by default, so that profile had Read and Edit on all of them, and a profile's access adds to a permission set's. The fix was on the profile's Lead field-level security: Read and Edit removed from the nine fields only a Flow writes (Expected Annual Value, Stage Reason, the five stage dates and counts, Response Overdue, Lead Email Copy), and Edit removed from the three the alert only reads (Lifecycle Stage, Segment, Latest MQL Date). The second run gave 3 of 3:

```
Sign-in: PASS, signed in with the client credentials flow
PASS  Read a Lead, allowed fields (should work): 1 record(s) came back
PASS  Read a Lead field that is not on the list (Expected Annual Value) (should be refused): refused: INVALID_FIELD
PASS  Read an Opportunity (should be refused): refused: INVALID_TYPE
3 of 3 checks gave the expected result.
```

The profile change is not in these files. It is set by hand in each account. Not tested: an edit by the Integration user to a field it may only read. The script only reads.

Limits: a permission set only adds access. It cannot take away what a user's profile already gives, so Lead Manager only means something on a user with a small profile, which Part V sets up. Lead Status is not in either file, because Salesforce does not let a permission set control a required standard field.

## The team (Part V)

Roadwren gets one made-up rep, so routing is tested with someone who is not the admin.

| Who | Profile and access | Sees |
|---|---|---|
| Dana Reyes, Mid-market rep | Minimum Access - Salesforce, plus Lead Manager | Leads owned by the Mid-market Queue, and her own |
| Integration user | API only, plus Roadwren Integration | Every lead, through the sharing rule. Edits only its 19 form fields |
| Admin | System Administrator | Everything |

How it is set up:

1. `python crm/salesforce/make_team.py --email you@example.com` counts licenses, makes the group Roadwren Integration Access with the Integration user in it, makes Dana with Lead Manager, and puts her in the Mid-market Queue. Safe to run again.
2. By hand: Setup, Sharing Settings, Edit, Lead: Private (internal and external), Save.
3. From `crm/salesforce`: `sf project deploy start -o roadwren-dev -d force-app/main/default/sharingRules -d force-app/main/default/permissionsets/Lead_Manager.permissionset-meta.xml` adds the sharing rule and Lead Manager's tab and Lightning access. The rule needs Private first.

Checked on Nov 29, 2026, after Lead sharing went Private:

| Check | Result |
|---|---|
| `check_signin.py`, signed in as the Integration user | 3 of 3. It still reads leads |
| Logged in as Dana, All Open Leads | 15 leads, every one owned by Mid-market Queue. No Enterprise, Small Business, Nurture or Needs Review lead |

Why the sharing rule: with Lead sharing Private, the Integration user owns no leads and is in no queue, so it would find none. The MQL alert in n8n would post nothing and a repeat form fill would make a second lead. A sharing rule to a group gives it every lead without the Modify All permission, which would also allow deleting.

## Flow tests

Flow 1 has 11 saved tests, in [`force-app/main/default/flowtests`](force-app/main/default/flowtests). Each is a made-up lead and the result it should get. Salesforce runs them without saving a lead, so a change to the Flow is re-checked in seconds. All 11 passed on Nov 29, 2026.

| Test | Lead | Checks |
|---|---|---|
| MQL mid-market | New, 50-199, medium `cpc` | MQL, Mid-Market, 11,400, Paid Search, First MQL Date filled. Saved by hand in Flow Builder |
| MQL enterprise | New, 500-999, `cpc` | MQL, Enterprise, 114,000 |
| Below the floor | New, 1-19 | Nurture, Below fleet threshold, Below Threshold |
| No fleet size | New, no fleet size | New, Segment blank |
| Free email | New, 20-49, gmail address | New, Free email needs review |
| Mixed case medium | New, medium `CPC` | Paid Search |
| Unknown medium | New, medium `paidsocial` | Other |
| Email copy | New lead | Lead Email Copy equals Email |
| Update: free email gets a fleet size | A gmail lead with no fleet size, then 50-199 | Still New, Free email needs review |
| Update: released MQL changes fleet size | An MQL, then 50-199 to 200-499 | Still MQL, 45,600 |
| Update: Nurture lead fills the form again | Nurture, Form Fill Count 1 to 2 | MQL, Stage Reason blank |

Learned while writing them:

- A saved test can run an update. It takes the lead before and after, and the Flow's ISCHANGED checks see the difference.
- A blank check is "equals blank", not "is null". Flow 1 clears a field by setting it to blank text. Salesforce stores that as empty when the lead is saved, but a test reads the lead before the save, where blank text is not null.
- Flow 2 has no saved test. Two were written, for the named campaign and the catch-all, and in a test the Flow never reached the campaign lookup ("hasn't been set"). The answer keys check the campaign and the owner queue on all 37 test leads, so they cover Flow 2.
- The response alert Flow has no saved test. A test only runs paths that run immediately, and its path waits a day. Part U tested it live.

Limits, from Salesforce: up to 200 tests per flow, only paths that run immediately, and a test checks the lead itself. The owner and the campaign member are set after the save, so the answer keys check those.

The first test was made in Flow Builder (View Tests, then New Test, Run from Org Data) and pulled into this repo. The other ten were written to the same format and deployed. Run them all:

```
sf flow run test --target-org roadwren-dev --test-level RunLocalTests
sf flow get test -i <the run id it prints> -o roadwren-dev
```

`--synchronous` ran 0 tests in this account. Use the two steps above.

## What the tests show, and what they do not

Roadwren, the test leads and the answer keys are all made up, and I made them. So a match between the build and the keys proves some things and not others.

What it shows:

- The build does what the written rules say. The rules are in the [company brief](../../docs/roadwren-brief.md). The keys are worked out from the brief by a script, before the Flows exist.
- Two separate builds of the same rules agree. A Python script writes the keys and a Salesforce Flow does the routing. A rule misread in one of them shows up as a row that does not match.
- The cases that break routing are covered: no fleet size, a free email address on a large fleet, a UTM medium in capitals, a mistyped medium, the same person twice.
- You can check it yourself. Read the brief, pick any test lead, predict its result, and compare it with the key.

What it does not show:

- That these are the right rules for a real company.
- That the build holds up on real, messy data at volume. The test files are a few dozen rows.
- Any business result. No revenue moved.

The rows that did not match on the first run, and what was done about each, go in Results below. They are the most useful part of this page.

## Three choices

- Fleet size over employee count as the one qualifying question. The price is per vehicle, so vehicles decide what a deal is worth.
- No lead is ever blocked. A lead that does not fit gets a stage and a reason, because a blocked web lead is never created and nobody can review it.
- The Salesforce setup is saved as files with the Salesforce CLI, not as screenshots. A reviewer can read the Flow and the rules, and a change shows up as a diff.

The full list, one line each, is in [`docs/decisions.md`](../../docs/decisions.md).

## Results at a glance

Every number below is from a run, not a plan. The details for each part are under Results.

| Part | What was tested | Result |
|---|---|---|
| G | The live form, six cases: consent accepted and rejected, a repeat, the bot trap, a free email twice, a recycled lead | 6 of 6, after one fix |
| R | The integration sign-in: what it can and cannot read | 3 of 3, after one fix |
| U | The response alert, live, with the wait set to 2 minutes | Lead left in MQL: flagged and emailed. Lead taken: neither |
| H | 25 test leads against the answer key, seven fields each | 25 of 25 |
| L | 10 edge case leads | 10 of 10 |
| K | A lead edited by hand, four checks | 4 of 4 |
| M | The same person imported twice, and a lead from an existing customer | No new lead. The customer's lead moved to Needs Review |
| N | Saved Flow tests for Flow 1 | 11 of 11 |
| I | Three leads walked to deals, every mapped field checked | 36 of 36, and the convert guard held |
| S | Five reports against a query of the raw data | 5 of 5, every cell |

## What broke

Each of these was found by a test, not by reading the setup.

| Found in | What happened | Fix |
|---|---|---|
| O, the first pull | The Lead's consent checkbox had a different API name than the plan, and the stage value Nurture was spelled Nuture in the account | Both fixed before any Flow was built |
| U | The first test failed at the email: the label meant to hold the alert address held made-up text, not an address. The fault path caught it | Real address in the label. Flow 2 reads the same label, so it fixed both |
| R | The integration user could read a field its permission set does not list. Its profile had every new field ticked by default, and a profile adds to a permission set | Field access taken off the profile by hand. Rule since: set who sees a field when it is created |
| G | A lead arrived with a click ID and no consent. A browser that said yes before the site stored the time sent a yes with no time, and the code only sent consent with a time | A saved yes is sent with or without its time. Test 3 confirmed it |
| H | The import wizard mapped the answer column, Expected Annual Value, by its name. Left mapped, it would have handed Salesforce the answer | Unmapped by hand. Later loads drop the answer columns from the file |
| M | An import matched on email overwrote the lead's name with the file's | Left as found and written down. An import trusts the file |
| I | An MQL lead with the alert timer waiting cannot be converted at all | None needed. A rep moves the lead to Working first, which cancels the timer |
| S | The report editor previews only 20 records, and a row-level formula cannot read the Converted checkbox | Reports are read after Run. The conversion rate is a summary formula over a Converted column grouping |
| S | Pulling the reports wrote the Salesforce username into the dashboard and folder files, in a public repo | `strip_queue_members.py` now removes it after every pull |

## When a Flow fails (hardening, up-b1-1)

Before: a failure in Flow 2 or Flow 3 sent one email and nothing else. A lead
that could not be routed kept whatever owner it had, often nobody useful, and
the only record of the failure was in an inbox.

Now:

```mermaid
flowchart LR
  F[Fault, or no campaign / no queue] --> L[Write a Flow Error record]
  L -->|campaign or alert| E[Email the admin]
  L -->|owner| Q[Give the lead to Routing Failed Queue] --> E2[Email the admin]
```

- **Flow Error** (`Flow_Error__c`): one record per failure, with the Flow, the
  step (Campaign, Owner, Response alert), Salesforce's message or a plain
  reason when nothing faulted, and the lead. Reportable, so "how often does
  routing fail" has an answer. If the log itself fails, the Flow still emails.
- **Routing Failed Queue**: a Lead queue that emails its members. A lead the
  Flow cannot route lands here instead of sitting with no owner. The admin is
  its member in the queue file, so the deploy sets it.
- `test_flow_errors.py` checks the Flow files offline: every fault path goes
  through a log, nothing emails an error without logging first, every log
  writes all four fields, and owner failures end in the queue.

Deploy, from `crm/salesforce`:

```
sf project deploy start -o roadwren-dev -d force-app/main/default/objects/Flow_Error__c -d force-app/main/default/queues/Routing_Failed_Queue.queue-meta.xml -d force-app/main/default/flows/Lead_After_Save_Owner_and_Campaign.flow-meta.xml -d force-app/main/default/flows/Lead_After_Save_MQL_Response_Alert.flow-meta.xml
```

Live test: rename Nurture Queue for a minute so Flow 2 cannot find it, create
one Nurture lead (fleet 1-19), and check three things: a Flow Error record
with step Owner and "No queue named Nurture Queue was found.", the lead owned
by Routing Failed Queue, and the error email. Rename the queue back.

Result, Dec 3, 2026: passed, after one fix. Nurture Queue renamed "Nurture
Queue TEST", a lead "Harden Test" made by hand at 1-19 vehicles. Flow 2 wrote
Flow Error FE-00000 (Flow "Lead Flow 2", Step "Owner", Message "No queue named
Nurture Queue was found.", Lead "Harden Test"), the lead's owner became Routing
Failed Queue, and the lead still joined its campaign (Direct - Other). Queue
renamed back. The error email goes to the queue's member and was not checked
here. The test lead is kept as the record of the run.

Found: nobody could read the four Flow Error fields, the admin included. The
object was deployed as a file with no field access, so the Flow (which runs in
system mode) could write the record but no person could see what it said, in a
list, a page or a report. Fix, by hand in each account: Visible and Read-Only
on Flow, Step, Message and Lead for the System Administrator profile, plus a
list view "All Flow Errors" with those four columns. Same lesson as Part R:
set who sees a field when it is created.

## Lead to account matching (Flow 4)

The gap, found in Part M: a lead from a company that is already a customer came in as a new MQL in the Mid-market Queue, and a person had to move it by hand. A customer or a company in an open deal should go to the person who owns that account, not back into the new-business queue.

**How it is usually done.** Matching tools (LeanData, the best known) compare a lead's email domain, company name, website, phone and address against every account, with fuzzy logic and tie-breakers for duplicates and parent companies. Built by hand, the common core is narrower: take the domain from the lead's email, skip free email, reduce each account's Website to its domain, match the two, and route a match to the account owner. Salesforce's own duplicate rules can compare a lead with records of one other object, but only to warn or block; they do not route.

**The choice: exact domain match in a Flow, with a fixed order of tie-breaks.** Over a company name match, because names vary ("Harlow Freight" and "Harlow Freight LLC") and a fuzzy name match routes the wrong lead to the wrong rep, which is worse than no match. Over a paid matching tool, because the rules fit in one small Flow at this volume and every step can be read and tested here. Over editing Flows 1 and 2, because they are tested and live, and a separate Flow can be switched off alone.

```mermaid
flowchart TD
  L[New lead, or its email changed] --> F{Free email?}
  F -->|yes| X[Not matched]
  F -->|no| A{Account whose Website Domain = email domain?}
  A -->|none| N[No match. Keeps its queue]
  A -->|yes, newest if several| C{Type starts with Customer, or a won deal?}
  C -->|yes| CU[Customer]
  C -->|no| O{Open deal?}
  O -->|yes| OD[Open deal]
  O -->|no| K[Known account. Linked, keeps its queue]
  CU & OD --> Q{Owned by a queue?}
  Q -->|yes| OW[Owner = account owner]
  Q -->|no, a rep has it| KEEP[Owner kept]
```

| Rule | Value | Why |
|---|---|---|
| What is matched | The lead's email domain, lower case, against the account's **Website Domain** (formula: Website in lower case, no http or https, no www., nothing after the first slash) | One exact rule, no guessing |
| Free email | Never matched. Same list as Flow 1 | A gmail address says nothing about a company |
| Several accounts share a domain | The most recently changed one | A fixed rule, written down. See Limits |
| Customer | Account Type starts with "Customer", or the account has a won deal | Type is often stale; a won deal is the evidence |
| Open deal | Any deal on the account that is not closed | The deal owner is already talking to the company |
| Owner | Customer or Open deal: the account owner, but only if a queue owns the lead | A lead a rep already took is never taken away |
| Stage | Never changed | Changing it would send Flow 2 back to routing. Account Match says why the owner changed |
| Known account | Linked through Matched Account, keeps its queue | The rep sees the company is known before calling |
| When | After Flow 2 (trigger order 1500), on a new lead or a changed email | Flow 2 sets the queue first, then this decides whether the account owner takes it |
| Failure | Writes a Flow Error (Lead Flow 4, step Account match). The lead keeps Flow 2's owner | Same pattern as the hardening |

New: Account **Website Domain** (`Website_Domain__c`, formula), Lead **Matched Account** (`Matched_Account__c`, lookup) and **Account Match** (`Account_Match__c`: Customer, Open deal, Known account, No match), and the Flow `Lead_After_Save_Account_Match`. `test_account_match.py` checks the Flow file offline: it runs after Flow 2, every lookup and update logs its fault, nothing touches the stage, only Customer or Open deal on a queue-owned lead changes the owner, and the free email list matches Flow 1.

Deploy, from `crm/salesforce`:

```
sf project deploy start -o roadwren-dev -d force-app/main/default/objects/Account/fields/Website_Domain__c.field-meta.xml -d force-app/main/default/objects/Lead/fields/Matched_Account__c.field-meta.xml -d force-app/main/default/objects/Lead/fields/Account_Match__c.field-meta.xml -d force-app/main/default/permissionsets/Lead_Manager.permissionset-meta.xml -d force-app/main/default/flows/Lead_After_Save_Account_Match.flow-meta.xml
```

Then give the admin read access to the three fields, the same lesson as the Flow Error fields. It is a permission set in this repo, so no clicking:

```
sf project deploy start -o roadwren-dev -d force-app/main/default/permissionsets/Account_Match_Admin.permissionset-meta.xml
sf org assign permset -n Account_Match_Admin -o roadwren-dev
```

Account Match and Matched Account still go on the Lead page layout by hand if a person should see them on the record.

Live test: `python account_match_test.py` makes four made-up accounts (customer by Type, customer by a won deal, an open deal, a known account), creates the eight leads in `account_match_key.csv`, and grades each one's Account Match, Matched Account, owner and stage. `--delete` removes everything it made. The key covers capitals in the email, a free email, and a subdomain, which is expected not to match.

Result, Dec 3, 2026: **8 of 8** leads matched the key on the first run. Deployed from the laptop (5 components), then the test made the four accounts and eight leads. The first grade could not read Account Match: the new fields had no field access, the same as the Flow Error fields. Fixed with the Account Match Admin permission set (deployed and assigned), then `--grade` gave 8 of 8: two customers (by Type and by a won deal) and the capitals case went to the account owner, the open-deal small fleet went to the account owner and stayed Nurture, the known account and the no-match kept their queues, the free email was not matched, and the subdomain did not match, as the key expected.

Limits:
- Exact domain only. mail.harlowfreight.com does not match harlowfreight.com, and a company on two domains needs both on accounts.
- Several accounts on one domain: the newest wins, with no parent and child logic.
- A small fleet from an open-deal company keeps the stage Nurture, so HubSpot's nurture would still email it. The fix is one more line in HubSpot's "Do not nurture" segment: Account Match is Customer or Open deal. Not built here.
- No contact matching. A lead whose email is already a contact on the account is matched by domain, not as that person.

## Limits

- A free Developer Edition account, a few dozen made-up leads and one person. Nothing here shows how it holds up at volume or with real data.
- No Google Ads account. The conversion path is proven up to the deal record the connector reads, not into Google.
- The response alert counts 24 hours by the clock, weekends included. The brief says one business day.
- Leads go to queues only. No round robin. One rep, Dana, in one queue (Part V); the other queues have only the admin.
- A repeat is matched on the exact email. The same person on a second address is a second lead.
- Flow 2, the alert Flow and Flow 4 have no saved Flow tests. The answer keys cover Flow 2, and the alert was tested live.
- Some setup lives only in the account and is not in these files: the profile's field access, the integration user, the External Client App, the alert settings. A second account needs them set by hand.

## Results

### Part S: five reports match the data (Nov 29, 2026)

Opportunity field history is on, with Stage tracked. History starts from that day.

Dashboard "Roadwren funnel" in the Roadwren folder shows all five as charts.

The screenshot is [`images/part-s-roadwren-funnel.png`](images/part-s-roadwren-funnel.png).

Five reports in the Roadwren folder, each run and compared cell by cell with [`count_leads.py`](count_leads.py), which counts the same thing straight from the data. All five match.

| Report | Built as | Result | Check |
|---|---|---|---|
| Leads by stage and source | Leads, rows Lifecycle Stage, columns Lead Source | 36 leads. MQL 20, New 10, SQL 3, Nurture 2, Working 1. Paid Search 19 of 36 | `count_leads.py` |
| Lead to opp conversion by segment | Leads, rows Segment, columns Converted, summary formula | 3 of 36 converted (8.3%), all Mid-Market (3 of 18, 16.7%). 4 leads have no segment | `--segment` |
| Opportunities by UTM source and campaign | Opportunities, rows UTM Source then UTM Campaign, Amount summed | 3 deals, $102,600, all utm_source google | `--opps` |
| Won revenue by campaign | Campaigns with Opportunities, Closed Won, rows Campaign Name | 2 won deals, $57,000: brand_search $45,600, maintenance_alerts $11,400 | `--won` |
| MQL response by queue | Leads at MQL, rows Lead Owner, columns Response Overdue, summary formula | 20 MQL leads, 0 overdue on the day of loading: the Part U timers had not reached a day yet | `--response` |

The conversion rate is a summary formula, `RowCount / PARENTGROUPVAL(RowCount, Lead.Segment__c, COLUMN_GRAND_SUMMARY)`, shown under the converted column. A row-level formula cannot read the Converted checkbox ("Source field Converted is invalid or not supported"), so the column grouping does the counting.

Won revenue by campaign works because conversion filled Primary Campaign Source (Part I). The report type filters campaigns on Start Date, which defaults to the current quarter; it must be All Time.

The editor's preview stops at 20 records. The first look at the first report showed 20 and no New row. Run the report before reading any number off it.

### Part I: three leads walked to deals (Nov 29, 2026)

36 of 36 checks passed on the three deals, and the guard held.

[`walk_leads.py`](walk_leads.py) did what a rep does, through the API: took each lead from its queue (Working), qualified it (SQL), converted it, and gave the deal an Amount. Ava Lindqvist and Mei Tanaka closed won, Amara Bello stayed open. Flow 1 stamped First Response Date and SQL Date on each. Every field the lead field mapping should carry arrived on the deal: click ID, the UTM values, Lead Email, consent, Fleet Size, Segment, Expected Annual Value and First MQL Date. Primary Campaign Source was filled from the lead's campaign on all three.

The guard, `Convert_Only_From_SQL`, was built by hand. Converting Hana Kobayashi at Working was refused with "Move the lead to SQL before converting it." Require Validation for Converted Leads was already ticked in Lead Settings.

Found: an MQL lead cannot be converted at all while the Part U overdue timer is pending on it. Salesforce says "Unable to convert lead that is in use by workflow" before any rule runs. Moving the lead to Working cancels the timer, which is what a rep does first anyway.

The route for these conversions to Google is the Data Manager Salesforce connector, which reads the Lead and Opportunity objects on a schedule. Roadwren has no Google Ads account to connect, so this part proves the side the connector reads.

### Part M: repeat leads and an existing customer (Nov 29, 2026)

The duplicate rule was already Allow with Report, as pulled into this repo. Run 1, the form sent twice, is Part G test 3.

Run 2, the import. D01 and D02 loaded as an upsert matched on Email. 2 processed, 0 failed, the lead count stayed at 35, both leads kept MQL and the Mid-market Queue, and both took the new click ID. D02 overwrote the lead's name. See Duplicates above.

Existing customer. A made-up customer account, Harlow Freight Test, and a 50-199 lead from that company. It came in as MQL in the Mid-market Queue. Setting Lifecycle Stage to New and Stage Reason to Existing customer moved it to the Needs Review Queue through Flow 2, with no owner change by hand. Response Overdue false. Still to confirm a day later: the overdue alert never marks it, since it only watches MQL leads.

```powershell
sf data upsert bulk --sobject Lead --file repeat_load.csv --external-id Email --line-ending CRLF --wait 10 --target-org roadwren-dev
sf data update record --sobject Lead --where "Email='cora@harlowfreight.example.com'" --values "Lifecycle_Stage__c='New' Stage_Reason__c='Existing customer'" --target-org roadwren-dev
```

### Part L: the edge case key (Nov 29, 2026)

10 edge case leads, 10 matched the key.

Loaded on top of the 25 Part H leads, through the Salesforce CLI instead of the Data Import Wizard: the same bulk load the wizard runs, with the input columns renamed to field names and the answer columns left out. D01 and D02 left out for Part M. Every case in the brief held: no fleet size, a free email under 20 vehicles and above it, `CPC` and `Paid_Social` in other capitals, the `paidsocial` typo landing on Lead Source Other, an AI assistant referrer, and an email in capitals.

```powershell
sf data import bulk --sobject Lead --file edge_load.csv --line-ending CRLF --wait 10 --target-org roadwren-dev
python crm\salesforce\grade_leads.py crm\salesforce\test_leads_edge_cases.csv
```

### Part K: four checks on a lead edited by hand (Nov 29, 2026)

4 of 4 passed. Run through the Salesforce CLI, creating and updating leads and reading them back after each step.

| Check | Done | Result |
|---|---|---|
| 1 | New lead, no fleet size | New, no segment, no value, Needs Review Queue |
| 2 | Same lead set to 50-199, then 1-19 | MQL, Mid-Market, $11,400, First MQL Date and MQL Count 1, Mid-market Queue. Then Nurture, Below fleet threshold, Nurture Queue, First MQL Date kept |
| 3 | A gmail lead, no fleet size, then 50-199 | New, Free email needs review, Needs Review Queue. Not MQL |
| 4 | That lead released to MQL by hand, then 200-499 | Still MQL, $45,600, Mid-market Queue |

Checks 5 and 6, the missing queue and the missing campaign, were run on Nov 25: both alert emails arrived.

### Part H: the answer key, 25 test leads (Nov 29, 2026)

25 test leads loaded, 25 matched the key.

Loaded from `test_leads.csv` with the Data Import Wizard, Add new records, matched on Email, with "Trigger workflow rules and processes" ticked and the `test_id` and `expected_` columns left unmapped. 25 processed, 0 failed. Graded by [`grade_leads.py`](grade_leads.py), which reads each lead and its campaigns through the Salesforce CLI and compares Lifecycle Stage, Stage Reason, Segment, Expected Annual Value, Lead Source, owner queue and campaign with the key. All seven matched on every lead on the first run, the three fleet bands no live test had touched included: 1-19, 200-499 and 1,000+.

Caught before the load: the wizard mapped `expected_annual_value` to Expected Annual Value on its own, by matching the name. Left mapped, it would have handed Salesforce the answer before Flow 1 ran. It was unmapped by hand.

What this run does not cover: the site form. An import writes the lead directly, so it skips the form, the cookie banner and the bot checks. Part G covers those.

### Part G: the form to Salesforce, six live tests (Nov 28, 2026)

Run by hand on the live demo site against the practice account. Every lead here is made up. 6 of 6 passed, after one fix.

| Test | What was sent | Result |
| --- | --- | --- |
| 1. Cookies accepted | 50-199 vehicles, a link with a test click ID and cpc | Lead created by the Integration user. MQL, Mid-Market, $11,400, Mid-market Queue, Paid Search, click ID stored, Form Fill Count 1 |
| 2. Cookies rejected | 20-49 vehicles, the same kind of link | Lead still created. No click ID, no UTM values, both consent boxes unticked, the time of the refusal stored. MQL, Small Business Queue, Lead Source Direct |
| 3. The same person again | Same email, 200-499 vehicles | Still one lead. Form Fill Count 2, Latest Form Fill Date filled, $45,600, still MQL, MQL Count still 1, click ID kept |
| 4. The bot trap | Hidden field filled in through DevTools | Thanks page, no lead |
| 5. A free email, sent twice | A gmail address, 50-199 then 200-499 | One lead, still New, reason Free email needs review, Needs Review Queue, Form Fill Count 2 |
| 6. A recycled lead comes back | A 200-499 lead set to Nurture by hand, then the form sent again with the same fleet size | Back to MQL, reason cleared, Mid-market Queue, MQL Count 2, First MQL Date unchanged, Latest MQL Date new, Form Fill Count 3 |

What broke: test 1 arrived with a click ID and both consent boxes unticked. The browser had accepted cookies before the site stored the time of the choice, so it sent a yes and no time, and the CRM code only sent consent when a time was present. That lead could never have gone back to Google Ads. Fixed in pull request 74: a saved yes is sent with or without its time. Test 3 confirmed the fix.

What test 1 settled: Flow 1 sets Segment on a save made by the Integration user, who has no Edit on Segment.

Test 6 needed one more case in Flow 1's JudgeStage formula: Form Fill Count changed and the stage is Nurture. Changed in Setup on Nov 28 and pulled into this repo the same day. A rate limit on sends per address was left out by choice: the trap field and the timer are enough for a demo site.

Not tested: two open leads with one email.
