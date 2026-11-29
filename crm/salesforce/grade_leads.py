"""Grade the loaded test leads against the answer key.

Part H. Reads test_leads.csv (or the file you name), asks Salesforce for the
lead with each row's email and for that lead's campaigns, and compares what
Salesforce did with the expected columns. Prints every cell that differs, then
one line: how many leads matched.

It only reads. It changes nothing in Salesforce.

It uses the Salesforce CLI sign-in from Part O, so run it from the repo folder
on the laptop where `sf` is signed in:

    python crm/salesforce/grade_leads.py
    python crm/salesforce/grade_leads.py crm/salesforce/test_leads_edge_cases.csv
    python crm/salesforce/grade_leads.py --org roadwren-dev

Exit code 0 when every lead matched, 1 otherwise.

What it checks, per row: the lead exists, Lifecycle Stage, Stage Reason,
Segment, Expected Annual Value, Lead Source, the owner queue, and that the lead
sits in exactly one campaign, the one the key names. Rows expected "created"
or "updated" are graded; any other row is skipped and counted apart.

Standard library only.
"""

import csv
import json
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEFAULT_FILE = HERE / "test_leads.csv"
DEFAULT_ORG = "roadwren-dev"
# Leads from either key file are expected in the account. Part L loads its
# file on top of Part H's, so neither counts as a stray when grading the other.
KEY_FILES = [HERE / "test_leads.csv", HERE / "test_leads_edge_cases.csv"]

# "updated" is a repeat row: the import matched an existing lead by email.
GRADED_RESULTS = ("created", "updated")

# Key column -> (label to print, Salesforce field in the query reply).
CHECKS = [
    ("expected_lifecycle_stage", "Lifecycle Stage", "Lifecycle_Stage__c"),
    ("expected_stage_reason", "Stage Reason", "Stage_Reason__c"),
    ("expected_segment", "Segment", "Segment__c"),
    ("expected_annual_value", "Expected Annual Value", "Expected_Annual_Value__c"),
    ("expected_lead_source", "Lead Source", "LeadSource"),
    ("expected_owner_queue", "Owner", "Owner.Name"),
]


def clean(value):
    """Blank, None and spaces all count as empty. Numbers lose a trailing .0."""
    if value is None:
        return ""
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)):
        return str(int(value)) if float(value).is_integer() else str(value)
    text = str(value).strip()
    try:
        number = float(text.replace(",", ""))
    except ValueError:
        return text
    if text.replace(",", "").replace(".", "", 1).lstrip("-").isdigit() and number.is_integer():
        return str(int(number))
    return text


def field(record, path):
    """Read 'Owner.Name' style paths out of a query reply record."""
    value = record
    for part in path.split("."):
        if not isinstance(value, dict):
            return None
        value = value.get(part)
    return value


def grade_row(row, record, campaign_names):
    """Return a list of misses for one key row. An empty list means it matched."""
    if record is None:
        return ["no lead found with this email"]
    misses = []
    for column, label, sf_field in CHECKS:
        want = clean(row.get(column))
        got = clean(field(record, sf_field))
        if want != got:
            misses.append(f"{label}: key '{want}', Salesforce '{got}'")
    want_campaign = clean(row.get("expected_campaign"))
    got_campaigns = sorted(clean(name) for name in campaign_names)
    if got_campaigns != ([want_campaign] if want_campaign else []):
        shown = ", ".join(got_campaigns) if got_campaigns else "none"
        misses.append(f"Campaign: key '{want_campaign}', Salesforce '{shown}'")
    return misses


def soql_list(values):
    return ", ".join("'" + v.replace("\\", "\\\\").replace("'", "\\'") + "'" for v in values)


def run_query(soql, org):
    """Run one read through the Salesforce CLI and return its records."""
    sf = shutil.which("sf")
    if not sf:
        sys.exit("The Salesforce CLI (sf) is not on this computer's PATH.")
    done = subprocess.run(
        [sf, "data", "query", "--query", soql, "--target-org", org, "--json"],
        capture_output=True, text=True, encoding="utf-8",
    )
    try:
        reply = json.loads(done.stdout)
    except ValueError:
        sys.exit("The Salesforce CLI did not return JSON:\n" + done.stdout + done.stderr)
    if reply.get("status") != 0:
        sys.exit("The query was refused: " + str(reply.get("message", reply)))
    return reply["result"]["records"]


def main(argv):
    args = list(argv)
    org = DEFAULT_ORG
    if "--org" in args:
        at = args.index("--org")
        org = args[at + 1]
        del args[at:at + 2]
    key_file = Path(args[0]) if args else DEFAULT_FILE

    with open(key_file, newline="", encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))
    graded = [r for r in rows if r.get("expected_result", "").strip() in GRADED_RESULTS]
    skipped = [r for r in rows if r not in graded]
    emails = sorted({r["email"].strip().lower() for r in graded})

    leads = run_query(
        "SELECT Id, Email, IsConverted, Lifecycle_Stage__c, Stage_Reason__c, Segment__c, "
        "Expected_Annual_Value__c, LeadSource, Owner.Name FROM Lead "
        f"WHERE Email IN ({soql_list(emails)})",
        org,
    )
    members = run_query(
        "SELECT Lead.Email, Campaign.Name FROM CampaignMember "
        f"WHERE Lead.Email IN ({soql_list(emails)})",
        org,
    )
    all_leads = run_query("SELECT Id, Email FROM Lead", org)

    by_email = {}
    for lead in leads:
        by_email.setdefault((lead.get("Email") or "").lower(), []).append(lead)
    campaigns = {}
    for member in members:
        email = (field(member, "Lead.Email") or "").lower()
        campaigns.setdefault(email, []).append(field(member, "Campaign.Name"))

    matched = 0
    for row in graded:
        email = row["email"].strip().lower()
        found = by_email.get(email, [])
        misses = grade_row(row, found[0] if found else None, campaigns.get(email, []))
        if len(found) > 1:
            misses.append(f"{len(found)} leads have this email, expected 1")
        if misses:
            print(f"{row['test_id']} {email}: MISS")
            for miss in misses:
                print(f"    {miss}")
        else:
            matched += 1
            print(f"{row['test_id']} {email}: ok")

    key_emails = {r["email"].strip().lower() for r in rows}
    for other in KEY_FILES:
        if other.exists():
            with open(other, newline="", encoding="utf-8") as handle:
                key_emails |= {r["email"].strip().lower() for r in csv.DictReader(handle)}
    extra = [l for l in all_leads if (l.get("Email") or "").lower() not in key_emails]
    print()
    if skipped:
        print(f"Skipped {len(skipped)} row(s) not expected to be created: "
              + ", ".join(r["test_id"] for r in skipped))
    if extra:
        print(f"{len(extra)} lead(s) in Salesforce are in neither key file. Delete them before grading.")
    print(f"{len(graded)} test leads graded, {matched} matched the key.")
    return 0 if matched == len(graded) and not extra else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
