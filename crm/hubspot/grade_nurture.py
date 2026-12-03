"""Grade the 11 planted nurture contacts against the answer key.

Build 0. Reads nurture_contacts.csv, asks HubSpot for each contact by email,
and compares five things: Nurture Status (how far the workflows got, blank
means it never enrolled), the Salesforce stage as HubSpot sees it through the
sync (lifecycle_stage__c), Nurture entries (2 only for the one re-entry),
whether Nurture exit date is set, and the Roadwren fit score. Prints every miss, then
one line: how many matched.

It only reads. It changes nothing in HubSpot.

    python crm/hubspot/grade_nurture.py

Needs HUBSPOT_ADMIN_KEY (crm.objects.contacts.read, crm.schemas.contacts.read)
and NURTURE_INBOX, the address that stands in for row N01.
Exit code 0 when every contact matched, 1 otherwise. Standard library only.
"""

import csv
import sys
from pathlib import Path

from hubspot_api import Client, setting

HERE = Path(__file__).resolve().parent
KEY_FILE = HERE / "nurture_contacts.csv"
FIT_LABEL = "roadwren fit"
ENGAGEMENT_LABEL = "roadwren engagement"

# Exact domains, as in the score's "is not equal to any of" rule. docs/hubspot-nurture.md.
FREE_DOMAINS = {"gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "icloud.com", "me.com",
                "aol.com", "live.com", "msn.com", "proton.me", "protonmail.com"}
# The Roadwren fit score, as built in the lead scoring tool. docs/hubspot-nurture.md.
FLEET_POINTS = {"1-19": 5, "20-49": 30, "50-199": 50, "200-499": 60, "500-999": 60, "1,000+": 60}
BUSINESS_EMAIL_POINTS = 20
# After the run, a contact's fleet size is the grown value when it grew.
GROWN_TO = {"grow_after_email_1": "50-199"}
# Properties the Salesforce sync fills in HubSpot. Salesforce wins on all of them.
SF_STAGE = "lifecycle_stage__c"
SF_FLEET = "fleet_size__c"


def load_key(path=KEY_FILE, inbox=""):
    with open(path, newline="", encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))
    for row in rows:
        if row["email"] == "{NURTURE_INBOX}":
            row["email"] = inbox
        row["email"] = row["email"].strip().lower()
    return rows


def domain(email):
    return email.rsplit("@", 1)[-1].lower() if "@" in email else ""


def final_fleet(row):
    return GROWN_TO.get(row["action"], row["fleet_size"])


def expected_fit(row):
    points = FLEET_POINTS.get(final_fleet(row), 0)
    if domain(row["email"]) not in FREE_DOMAINS:
        points += BUSINESS_EMAIL_POINTS
    return points


def clean(value):
    if value is None:
        return ""
    text = str(value).strip()
    try:
        number = float(text)
    except ValueError:
        return text
    return str(int(number)) if number.is_integer() else text


def grade_row(row, props, fit_name):
    """Misses for one key row. Empty list means it matched."""
    if props is None:
        return ["no contact found with this email"]
    misses = []
    checks = [
        ("Nurture Status", row["expected_nurture_status"], props.get("nurture_status")),
        ("Salesforce stage", row["expected_salesforce_stage"], props.get(SF_STAGE)),
        ("Nurture entries", row["expected_nurture_entries"], props.get("nurture_entries")),
        ("Nurture exit date", row["expected_exit_date"], "set" if props.get("nurture_exit_date") else "blank"),
    ]
    if fit_name:
        checks.append(("Fit score", expected_fit(row), props.get(fit_name)))
    for label, want, got in checks:
        if clean(want) != clean(got):
            misses.append(f"{label}: key '{clean(want)}', HubSpot '{clean(got)}'")
    return misses


def find_score_property(client, label):
    """The lead scoring tool names its own property. Find it by its label."""
    for prop in client.get("/crm/v3/properties/contacts")["results"]:
        if label in prop.get("label", "").lower():
            return prop["name"]
    return ""


def fetch(client, emails, names):
    """Contacts by email. Returns {email: properties}, and the count per email."""
    found, counts = {}, {}
    for email in emails:
        body = {
            "filterGroups": [{"filters": [{"propertyName": "email", "operator": "EQ", "value": email}]}],
            "properties": names,
            "limit": 10,
        }
        results = client.post("/crm/v3/objects/contacts/search", body)["results"]
        counts[email] = len(results)
        if results:
            found[email] = results[0]["properties"]
    return found, counts


def grade(client, rows):
    fit_name = find_score_property(client, FIT_LABEL)
    engagement_name = find_score_property(client, ENGAGEMENT_LABEL)
    names = ["email", "nurture_status", "nurture_entries", "nurture_exit_date", SF_STAGE, SF_FLEET] + [n for n in (fit_name, engagement_name) if n]
    found, counts = fetch(client, [r["email"] for r in rows], names)

    if not fit_name:
        print("No property labelled 'Roadwren fit' yet, so fit scores are not graded.")
    matched = 0
    for row in rows:
        misses = grade_row(row, found.get(row["email"]), fit_name)
        if counts.get(row["email"], 0) > 1:
            misses.append(f"{counts[row['email']]} contacts share this email, key says 1")
        if misses:
            print(f"{row['key']} {row['company']}:")
            for miss in misses:
                print("   " + miss)
        else:
            matched += 1
    if engagement_name and rows and rows[0]["email"] in found:
        print(f"N01 engagement score: {clean(found[rows[0]['email']].get(engagement_name)) or '0'} "
              "(not graded; click a link in one of the emails to raise it)")
    print(f"{len(rows)} planted contacts, {matched} matched the key.")
    return matched == len(rows)


def main():
    inbox = setting("NURTURE_INBOX").strip().lower()
    if not inbox:
        sys.exit("NURTURE_INBOX is not set: your own address, a user of the test account.")
    client = Client(setting("HUBSPOT_ADMIN_KEY"))
    return 0 if grade(client, load_key(inbox=inbox)) else 1


if __name__ == "__main__":
    sys.exit(main())
