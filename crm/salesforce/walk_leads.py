"""Part I: walk three MQL test leads to a deal, then try to skip a step.

For each of three leads it does what a rep would do, and reads the lead back
after each step:

    1. Take the lead: owner from the queue to you, stage Working.
       Expect First Response Date filled (Flow 1).
    2. Qualify it: stage SQL. Expect SQL Date filled (Flow 1).
    3. Convert it to an account, a contact and an opportunity.
    4. Give the opportunity an Amount and a close date of today. The first two
       are marked Closed Won, the third stays open.

Then the guard: it moves a fourth lead to Working and tries to convert it. Expect it
refused with "Move the lead to SQL before converting it." (Convert_Only_From_SQL).
That needs Setup, Lead Settings, Require Validation for Converted Leads ticked.

Last, it reads each new opportunity and checks the fields the lead field
mapping should have carried over, and Primary Campaign Source.

It changes records in Salesforce: three test leads become deals. Run it once.
Safe to run again: a lead already at SQL or already converted picks up where it stopped.

    python crm/salesforce/walk_leads.py
    python crm/salesforce/walk_leads.py --org roadwren-dev

Standard library only. Uses the Salesforce CLI sign-in from Part O.
"""

import json
import shutil
import subprocess
import sys
import tempfile
from datetime import date
from pathlib import Path

DEFAULT_ORG = "roadwren-dev"

# Three MQL test leads from test_leads.csv, with the Amount each deal gets.
WALK = [
    ("ava.lindqvist@northpost.example.com", 45600, True),    # T01, 200-499
    ("mei.tanaka@atlas.example.com", 11400, True),           # T13, 50-199
    ("amara.bello@trailhead.example.com", 45600, False),     # T19, 200-499, stays open
]
GUARD = "hana.kobayashi@tidewater.example.com"               # T07, left at MQL

# Lead field -> Opportunity field the mapping should fill.
CARRIED = [
    ("GCLID__c", "GCLID__c"),
    ("UTM_Source__c", "UTM_Source__c"),
    ("UTM_Medium__c", "UTM_Medium__c"),
    ("UTM_Campaign__c", "UTM_Campaign__c"),
    ("Lead_Email_Copy__c", "Lead_Email__c"),
    ("Ad_User_Data_Consent__c", "Ad_User_Data_Consent__c"),
    ("Fleet_Size__c", "Fleet_Size__c"),
    ("Segment__c", "Segment__c"),
    ("Expected_Annual_Value__c", "Expected_Annual_Value__c"),
    ("First_MQL_Date__c", "First_MQL_Date__c"),
]

LEAD_FIELDS = ("Id, Name, Email, IsConverted, ConvertedOpportunityId, Lifecycle_Stage__c, "
               "Owner.Name, First_Response_Date__c, SQL_Date__c, " + ", ".join(f for f, _ in CARRIED))


def sf(*args):
    exe = shutil.which("sf")
    if not exe:
        sys.exit("The Salesforce CLI (sf) is not on this computer's PATH.")
    done = subprocess.run([exe, *args, "--json"], capture_output=True, text=True, encoding="utf-8")
    try:
        return json.loads(done.stdout)
    except ValueError:
        sys.exit("The Salesforce CLI did not return JSON:\n" + done.stdout + done.stderr)


def query(soql, org):
    reply = sf("data", "query", "--query", soql, "--target-org", org)
    if reply.get("status") != 0:
        sys.exit("Query refused: " + str(reply.get("message")))
    return reply["result"]["records"]


def update(sobject, record_id, values, org):
    reply = sf("data", "update", "record", "--sobject", sobject, "--record-id", record_id,
               "--values", values, "--target-org", org)
    if reply.get("status") != 0:
        return reply.get("message", "refused")
    return None


def lead(email, org):
    rows = query(f"SELECT {LEAD_FIELDS} FROM Lead WHERE Email = '{email}'", org)
    if len(rows) != 1:
        sys.exit(f"Expected one lead with {email}, found {len(rows)}.")
    return rows[0]


def convert(lead_id, org):
    """Convert through Apex, the same call the Convert button makes. Returns (ok, opp id or error)."""
    apex = f"""
Database.LeadConvert lc = new Database.LeadConvert();
lc.setLeadId('{lead_id}');
lc.setConvertedStatus([SELECT MasterLabel FROM LeadStatus WHERE IsConverted = true LIMIT 1].MasterLabel);
Database.LeadConvertResult r = Database.convertLead(lc, false);
System.debug('WALK_RESULT|' + r.isSuccess() + '|' + (r.isSuccess() ? (String) r.getOpportunityId() : r.getErrors()[0].getMessage()));
"""
    with tempfile.NamedTemporaryFile("w", suffix=".apex", delete=False, encoding="utf-8") as handle:
        handle.write(apex)
        path = handle.name
    try:
        reply = sf("apex", "run", "--file", path, "--target-org", org)
    finally:
        Path(path).unlink(missing_ok=True)
    logs = (reply.get("result") or {}).get("logs", "")
    for line in logs.splitlines():
        if "USER_DEBUG" in line and "WALK_RESULT|" in line:
            ok, _, detail = line.split("WALK_RESULT|", 1)[1].partition("|")
            return ok == "true", detail.strip()
    return False, "no result in the Apex log: " + str(reply.get("message", ""))


def check(label, ok, detail=""):
    print(f"    [{'PASS' if ok else 'FAIL'}] {label}" + (f": {detail}" if detail else ""))
    return ok


def main(argv):
    org = argv[argv.index("--org") + 1] if "--org" in argv else DEFAULT_ORG
    me = sf("org", "display", "user", "--target-org", org)["result"]["id"]
    passed = failed = 0

    def tally(ok):
        nonlocal passed, failed
        passed, failed = passed + ok, failed + (not ok)

    for email, amount, won in WALK:
        start = lead(email, org)
        print(f"\n{start['Name']} ({email})")
        if start["IsConverted"]:
            ok, detail = True, start["ConvertedOpportunityId"]
            print("    already converted on an earlier run, checking its deal")
            now = start
        else:
            if start["Lifecycle_Stage__c"] == "MQL":
                error = update("Lead", start["Id"], f"OwnerId='{me}' Lifecycle_Stage__c='Working'", org)
                now = lead(email, org)
                tally(check("taken: Working, owned by you", not error and now["Lifecycle_Stage__c"] == "Working"
                            and now["Owner"]["Name"] != start["Owner"]["Name"], error or now["Owner"]["Name"]))
                tally(check("First Response Date filled", bool(now["First_Response_Date__c"]), now["First_Response_Date__c"]))
            if lead(email, org)["Lifecycle_Stage__c"] == "Working":
                error = update("Lead", start["Id"], "Lifecycle_Stage__c='SQL'", org)
                now = lead(email, org)
                tally(check("qualified: SQL", not error and now["Lifecycle_Stage__c"] == "SQL", error or ""))
                tally(check("SQL Date filled", bool(now["SQL_Date__c"]), now["SQL_Date__c"]))
            now = lead(email, org)
            if now["Lifecycle_Stage__c"] != "SQL":
                tally(check("at SQL before converting", False, now["Lifecycle_Stage__c"]))
                continue
            ok, detail = convert(start["Id"], org)
            tally(check("converted to a deal", ok, detail))
            if not ok:
                continue
        stage = "Closed Won" if won else "Prospecting"
        error = update("Opportunity", detail,
                       f"Amount={amount} StageName='{stage}' CloseDate={date.today().isoformat()}", org)
        tally(check(f"deal: Amount {amount}, {stage}", not error, error or ""))

        opp = query("SELECT Id, Name, Amount, StageName, CampaignId, Campaign.Name, "
                    + ", ".join(o for _, o in CARRIED) + f" FROM Opportunity WHERE Id = '{detail}'", org)[0]
        for lead_field, opp_field in CARRIED:
            want, got = now.get(lead_field), opp.get(opp_field)
            same = (want == got) or (want is not None and got is not None and str(want).split(".")[0] in str(got))
            tally(check(f"carried {lead_field} -> {opp_field}", same, f"{want} / {got}"))
        tally(check("Primary Campaign Source filled", bool(opp["CampaignId"]),
                    (opp.get("Campaign") or {}).get("Name", "blank")))

    print(f"\nGuard: convert {GUARD} at Working, before SQL")
    guard = lead(GUARD, org)
    if guard["IsConverted"]:
        tally(check("refused", False, "already converted on an earlier run: the guard did not stop it"))
        print(f"\n{passed} checks passed, {failed} failed.")
        return 1
    if guard["Lifecycle_Stage__c"] == "MQL":
        # An MQL lead still has the Part U timer pending, and Salesforce refuses to convert a
        # lead "in use by workflow" before any rule runs. Working clears the timer.
        update("Lead", guard["Id"], "Lifecycle_Stage__c='Working'", org)
    ok, detail = convert(guard["Id"], org)
    tally(check("refused", not ok and "SQL" in detail, detail))

    print(f"\n{passed} checks passed, {failed} failed.")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
