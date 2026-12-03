"""Create every Roadwren contact property in the HubSpot test account.

Build 0. Makes the two property groups and every custom property the site
sends (docs/hubspot-properties.md) plus Nurture Status, which the nurture
workflow sets at each step, and Nurture exit date, which the "Nurture exit
date" workflow stamps when Nurture Status turns to an exit. A property that already exists is left alone and
reported. Safe to run twice.

    python crm/hubspot/create_properties.py          # create what is missing
    python crm/hubspot/create_properties.py --check  # only list what is missing

Needs HUBSPOT_ADMIN_KEY with crm.schemas.contacts.read and
crm.schemas.contacts.write. Standard library only.
"""

import sys

from hubspot_api import Client, HubSpotError, setting

ATTRIBUTION_GROUP = ("roadwren_demo_attribution", "Roadwren demo attribution")
NURTURE_GROUP = ("roadwren_nurture", "Roadwren nurture")

FLEET_SIZES = ["1-19", "20-49", "50-199", "200-499", "500-999", "1,000+"]

TEXT_FIELDS = [
    ("form_id", "Lead form"),
    ("gclid", "gclid"),
    ("gbraid", "gbraid"),
    ("wbraid", "wbraid"),
    ("fbclid", "fbclid"),
    ("li_fat_id", "li_fat_id"),
    ("msclkid", "msclkid"),
    ("utm_source", "UTM source"),
    ("utm_medium", "UTM medium"),
    ("utm_campaign", "UTM campaign"),
    ("utm_term", "UTM term"),
    ("utm_content", "UTM content"),
    ("ga_client_id", "GA client ID"),
    ("referring_domain", "Referring domain"),
    ("landing_page", "Landing page"),
]

# Internal value, label. The workflow sets these; grade_nurture reads them.
NURTURE_STATUSES = [
    ("enrolled", "Enrolled"),
    ("email_1_sent", "Email 1 sent"),
    ("email_2_sent", "Email 2 sent"),
    ("email_3_sent", "Email 3 sent"),
    # Added by hand in HubSpot, so the internal value is the label.
    ("Email 4 sent", "Email 4 sent"),
    ("Email 5 sent", "Email 5 sent"),
    ("exited_grew", "Exited: fleet grew"),
    # Renamed from "Exited: qualified" in HubSpot. The internal value cannot change.
    ("exited_qualified", "Exited: stage changed"),
    ("exited_unsubscribed", "Exited: unsubscribed"),
]

# The statuses that end the nurture. The "Nurture exit date" workflow triggers on these.
EXIT_STATUSES = ["exited_grew", "exited_qualified", "exited_unsubscribed"]


def options(pairs):
    return [{"value": v, "label": l, "displayOrder": i, "hidden": False} for i, (v, l) in enumerate(pairs)]


def text(name, label):
    return {"name": name, "label": label, "type": "string", "fieldType": "text",
            "groupName": ATTRIBUTION_GROUP[0]}


def checkbox(name, label):
    return {"name": name, "label": label, "type": "bool", "fieldType": "booleancheckbox",
            "groupName": ATTRIBUTION_GROUP[0], "options": options([("true", "Yes"), ("false", "No")])}


def properties():
    """Every custom property, in the order HubSpot should show them."""
    props = [
        {"name": "fleet_size", "label": "Fleet size (vehicles)", "type": "enumeration",
         "fieldType": "select", "groupName": ATTRIBUTION_GROUP[0],
         "options": options([(s, s) for s in FLEET_SIZES])},
        {"name": "plan", "label": "Plan of interest", "type": "enumeration", "fieldType": "select",
         "groupName": ATTRIBUTION_GROUP[0],
         "options": options([("core", "Core"), ("pro", "Pro"), ("enterprise", "Enterprise")])},
    ]
    props += [text(n, l) for n, l in TEXT_FIELDS]
    props += [
        checkbox("ad_user_data_consent", "Ad user data consent"),
        checkbox("ad_personalization_consent", "Ad personalization consent"),
        {"name": "ad_consent_timestamp", "label": "Ad consent timestamp", "type": "datetime",
         "fieldType": "date", "groupName": ATTRIBUTION_GROUP[0]},
        {"name": "nurture_status", "label": "Nurture Status", "type": "enumeration",
         "fieldType": "select", "groupName": NURTURE_GROUP[0],
         "description": "Set by the Small fleet nurture workflow at each step. Read by grade_nurture.py.",
         "options": options(NURTURE_STATUSES)},
        {"name": "nurture_exit_date", "label": "Nurture exit date", "type": "date",
         "fieldType": "date", "groupName": NURTURE_GROUP[0],
         "description": "Set by the Nurture exit date workflow when Nurture Status turns to an exit."},
    ]
    return props


def main(argv):
    check_only = "--check" in argv
    client = Client(setting("HUBSPOT_ADMIN_KEY"))
    have_groups = {g["name"] for g in client.get("/crm/v3/properties/contacts/groups")["results"]}
    have_props = {p["name"] for p in client.get("/crm/v3/properties/contacts")["results"]}

    missing = 0
    for name, label in (ATTRIBUTION_GROUP, NURTURE_GROUP):
        if name in have_groups:
            continue
        missing += 1
        print(f"group {name}: missing" + ("" if check_only else ", creating"))
        if not check_only:
            client.post("/crm/v3/properties/contacts/groups", {"name": name, "label": label})

    for prop in properties():
        if prop["name"] in have_props:
            if prop["name"] == "nurture_status" and not check_only:
                # The status list is this build's own, so keep it in step with the spec.
                client.patch("/crm/v3/properties/contacts/nurture_status", {"options": prop["options"]})
                print("nurture_status: already there, options refreshed")
                continue
            print(f"{prop['name']}: already there")
            continue
        missing += 1
        if check_only:
            print(f"{prop['name']}: missing")
            continue
        try:
            client.post("/crm/v3/properties/contacts", prop)
            print(f"{prop['name']}: created")
        except HubSpotError as err:
            print(f"{prop['name']}: FAILED, {err}")
            return 1

    word = "missing" if check_only else "created"
    print(f"{missing} {word}, {len(properties()) + 2 - missing} already there.")
    return 1 if (check_only and missing) else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
