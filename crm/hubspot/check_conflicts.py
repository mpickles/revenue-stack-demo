"""List HubSpot contacts where the site's copy of a field and the Salesforce copy differ.

Build 0, docs/system-of-record.md ("Conflict log"). The site writes HubSpot's
own properties (fleet_size, gclid, ...) and the Salesforce sync writes the
__c copies. They should match. This prints every contact where they do not.
It only reads.

    python crm/hubspot/check_conflicts.py

Needs HUBSPOT_ADMIN_KEY with crm.objects.contacts.read. Standard library only.
"""

import sys

from hubspot_api import Client, setting

# (site's HubSpot property, Salesforce copy in HubSpot, a difference is expected?)
PAIRS = [
    ("fleet_size", "fleet_size__c", True),   # a rep can correct fleet size in Salesforce
    ("gclid", "gclid__c", False),
    ("gbraid", "gbraid__c", False),
    ("wbraid", "wbraid__c", False),
    ("msclkid", "msclkid__c", False),
    ("li_fat_id", "li_fat_id__c", False),
    ("utm_source", "utm_source__c", False),
    ("utm_medium", "utm_medium__c", False),
    ("utm_campaign", "utm_campaign__c", False),
    ("utm_term", "utm_term__c", False),
    ("utm_content", "utm_content__c", False),
    ("landing_page", "landing_page__c", False),
    ("referring_domain", "referring_domain__c", False),
    ("ad_user_data_consent", "ad_user_data_consent__c", False),
    ("ad_personalization_consent", "ad_personalization_consent__c", False),
]


def norm(value):
    """Blank is blank, and true/false compare the same whatever the case."""
    if value is None:
        return ""
    text = str(value).strip()
    return text.lower() if text.lower() in ("true", "false") else text


def conflicts(props):
    """[(site property, site value, Salesforce value, expected)] where both are set and differ.

    One side blank is not a conflict: the sync or the site has not written it yet.
    """
    out = []
    for site, sf, expected in PAIRS:
        a, b = norm(props.get(site)), norm(props.get(sf))
        if a and b and a != b:
            out.append((site, a, b, expected))
    return out


def all_contacts(client):
    names = ["email"] + [p for pair in PAIRS for p in pair[:2]]
    after = ""
    while True:
        page = client.get("/crm/v3/objects/contacts?limit=100&properties=" + ",".join(names)
                          + (f"&after={after}" if after else ""))
        yield from page.get("results", [])
        after = page.get("paging", {}).get("next", {}).get("after", "")
        if not after:
            return


def main():
    client = Client(setting("HUBSPOT_ADMIN_KEY"))
    seen = bugs = 0
    for contact in all_contacts(client):
        seen += 1
        props = contact.get("properties", {})
        for site, a, b, expected in conflicts(props):
            bugs += not expected
            label = "expected after a rep's correction" if expected else "BUG"
            print(f"{props.get('email')}: {site} is '{a}' from the site, '{b}' from Salesforce ({label})")
    print(f"{seen} contacts checked, {bugs} unexpected differences.")
    return 1 if bugs else 0


if __name__ == "__main__":
    sys.exit(main())
