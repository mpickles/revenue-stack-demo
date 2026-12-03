# Which system wins, field by field

HubSpot and Salesforce share a lead. This is who owns each field, what the
sync does with it, and where the two can disagree. Source: the contact field
mappings exported from the Roadwren HubSpot account on Dec 2, 2026 (66 rows,
exported again after the changes below),
read against the Salesforce field descriptions in `crm/salesforce/` and the
site code in `site/`.

## The rule

Salesforce owns the stage and everything calculated from it. HubSpot owns
email sending: subscriptions, marketing contact status, the nurture. The site
writes the form values to both at once. Nothing is owned by two systems.

## How the sync rules behave

| Sync rule | Salesforce has a value | Salesforce is blank |
|---|---|---|
| Always use Salesforce | Salesforce value goes to HubSpot | Nothing goes to Salesforce. HubSpot never writes this field there |
| Prefer Salesforce unless blank | Salesforce value goes to HubSpot | HubSpot's value is written into Salesforce |
| Two way | The most recent change wins, either side | The most recent change wins, either side |
| Don't sync | Nothing moves | Nothing moves |

## Roadwren fields

| Field (Salesforce, HubSpot copy is the same name in lower case) | Who writes it | Sync rule before Dec 2 | Sync rule now | Why |
|---|---|---|---|---|
| Lifecycle_Stage__c, Stage_Reason__c, Segment__c | Lead Flow 1 | Prefer Salesforce unless blank | **Always use Salesforce** (changed Dec 2) | The stage is decided in one place. A HubSpot edit on a lead whose stage is blank would write a stage into Salesforce that no Flow judged |
| Expected_Annual_Value__c | Lead Flow 1, from Fleet Band | Prefer Salesforce unless blank | **Always use Salesforce** (changed Dec 2) | Calculated. It is also the conversion value sent to ad platforms |
| First_MQL_Date__c, Latest_MQL_Date__c, MQL_Count__c, SQL_Date__c, Disqualified_Date__c, First_Response_Date__c | Lead Flow 1 | Prefer Salesforce unless blank | **Always use Salesforce** (changed Dec 2) | Stamped once by a Flow. These are blank until the stage is reached, which is exactly when "unless blank" lets HubSpot write them |
| Response_Overdue__c | Part U alert Flow | Always use Salesforce | Always use Salesforce | Already right |
| Form_Fill_Count__c, Latest_Form_Fill_Date__c | The site, on Salesforce | Prefer Salesforce unless blank | **Always use Salesforce** (changed Dec 2) | Counted on the Salesforce side only |
| Ad_User_Data_Consent__c, Ad_Personalization_Consent__c | The site, on both | Always use Salesforce | Always use Salesforce | Already right |
| Ad_Consent_Timestamp__c | The site, on both | Prefer Salesforce unless blank | **Always use Salesforce** (changed Dec 2) | Must move with the two consent fields above. Today the time could reach Salesforce without the answers it belongs to |
| Fleet_Size__c | The site; a rep can correct it in Salesforce | Prefer Salesforce unless blank | Prefer Salesforce unless blank | Keep. The scripted test creates contacts in HubSpot and relies on this to carry fleet size to the new lead. A rep's correction in Salesforce still wins |
| GCLID__c, GBRAID__c, WBRAID__c, MSCLKID__c, LI_FAT_ID__c, UTM_*__c, Landing_Page__c, Referring_Domain__c | The site, on both | Prefer Salesforce unless blank | Prefer Salesforce unless blank | First touch is captured once. If Salesforce somehow missed it, HubSpot's copy fills the gap |
| Lead_Email_Copy__c | Lead Flow 1, on creation | Prefer Salesforce unless blank | Prefer Salesforce unless blank | Exists only to map email onto the Opportunity. Harmless either way |
| Email | The site, on both | Two way | Two way | Either side can correct an address |
| HasOptedOutOfEmail (HubSpot: emailoptout) | Either | Two way | Two way | An unsubscribe on either side must reach the other. See conflict 2 |
| OwnerId (HubSpot: hubspot_owner_id) | Lead Flow 2, to a queue | Don't sync | Don't sync | Salesforce owners are queues, which HubSpot cannot hold |
| FirstName, LastName, Company, Description | The site, on both | Prefer Salesforce unless blank | Prefer Salesforce unless blank | A rep's correction in Salesforce wins |

The other 29 rows (address, phone, title, industry, rating and the sample
fields a Salesforce Developer Edition ships with, such as Level__c and
SICCode__c) are the integration's defaults. Roadwren writes none of them.
Left mapped; unmapping them changes nothing the build uses.

## Where the two can disagree

1. **Two copies inside HubSpot.** The site writes HubSpot's own properties
   (`fleet_size`, `gclid`, `utm_source`, the consent fields), and the sync
   writes the Salesforce copies (`fleet_size__c`, `gclid__c`, ...). The
   nurture and the scores read the `__c` copy, so Salesforce stays the source.
   The two copies differ when a rep corrects fleet size in Salesforce.
   `check_conflicts.py` lists every contact where they differ.
2. **A per-type opt-out never reaches Salesforce.** Opting out of Marketing
   Information alone does not set `emailoptout` (finding 1 in
   `hubspot-nurture.md`), so `HasOptedOutOfEmail` stays false in Salesforce.
   A rep emailing from Salesforce would not see it. Accepted for now: reps do
   not send marketing email. Fix if they ever do: a HubSpot workflow that sets
   `emailoptout` when the Marketing Information opt-out is set.
3. **Lifecycle stage only moves forward in HubSpot.** See the known limits in
   `hubspot-nurture.md`. Salesforce's `Lifecycle_Stage__c` is the one to read.
4. **The sync is not instant.** For a few minutes after a change, the two can
   differ. The nurture's real waits are days, so no gate reads a stale value
   in practice.

## Conflict log

`python crm/hubspot/check_conflicts.py` reads every HubSpot contact that has
both copies of a field and prints each one where the site's copy and the
Salesforce copy differ, with both values. It only reads. Run it after a test
or when a report looks wrong. A difference in fleet size is expected after a
rep's correction; a difference in a click ID or consent field is a bug.
