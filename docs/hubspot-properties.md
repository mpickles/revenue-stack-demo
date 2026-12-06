# HubSpot contact properties

/api/lead upserts contacts on `email` with
`POST /crm/v3/objects/contacts/batch/upsert`. Every property below must exist
on the Contact object before HUBSPOT_TOKEN is set, or HubSpot rejects the
batch and the route returns 502.

Settings > Properties > Contact properties > Create property.
Suggested group: "Roadwren demo attribution" (custom properties only).
Internal names must match exactly.

## Built in (already exist)

| Internal name | Sent from        |
|---------------|------------------|
| email         | email (lowercased, trimmed) |
| firstname     | first_name       |
| lastname      | last_name        |
| company       | company          |

## Custom: create these

| Internal name | Label            | Field type                 | Options (internal value = label unless shown) |
|---------------|------------------|----------------------------|------------------|
| fleet_size    | Fleet size (vehicles) | Dropdown select       | 1-19, 20-49, 50-199, 200-499, 500-999, 1,000+ |
| plan          | Plan of interest | Dropdown select            | core (Core), pro (Pro), enterprise (Enterprise) |
| heard_from    | How did you hear about us? | Dropdown select  | search_engine, ai_assistant, word_of_mouth, social_media, review_site, event_webinar, podcast_newsletter, other. Labels in site/lib/heardFrom.ts. Created by create_properties.py |
| form_id       | Lead form        | Single-line text           | |
| gclid         | gclid            | Single-line text           | |
| gbraid        | gbraid           | Single-line text           | |
| wbraid        | wbraid           | Single-line text           | |
| fbclid        | fbclid           | Single-line text           | |
| li_fat_id     | li_fat_id        | Single-line text           | |
| msclkid       | msclkid          | Single-line text           | |
| utm_source    | UTM source       | Single-line text           | |
| utm_medium    | UTM medium       | Single-line text           | |
| utm_campaign  | UTM campaign     | Single-line text           | |
| utm_term      | UTM term         | Single-line text           | |
| utm_content   | UTM content      | Single-line text           | |
| ga_client_id  | GA client ID     | Single-line text           | |
| referring_domain | Referring domain | Single-line text        | |
| landing_page  | Landing page     | Single-line text           | |
| ad_user_data_consent | Ad user data consent | Single checkbox     | true (Yes), false (No) |
| ad_personalization_consent | Ad personalization consent | Single checkbox | true (Yes), false (No) |
| ad_consent_timestamp | Ad consent timestamp | Date and time picker | |

Empty values are not sent, so a repeat lead without a click ID keeps the
value already on the contact.

The three consent properties are sent together, and only when the visitor
made a banner choice. A rejection is sent as `false`, with its time, so a
later rejection replaces an earlier acceptance. A lead sent before any choice
leaves the consent already on the contact alone. `ad_consent_timestamp` is
sent as an ISO 8601 UTC time, for example `2026-11-23T18:04:05.000Z`.

`fleet_size` replaces the earlier `employees` property, which the site no
longer sends. If `employees` was already created in the portal, archive it.
The six `fleet_size` options must be typed exactly as shown, comma included
in `1,000+`, or HubSpot rejects the value.

Private app scopes needed for HUBSPOT_TOKEN: `crm.objects.contacts.write`
(and `crm.objects.contacts.read`, which upsert needs to match on email).
