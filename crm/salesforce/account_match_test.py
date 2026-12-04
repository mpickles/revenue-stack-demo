"""Live test of Lead Flow 4, lead to account matching, against the answer key.

Makes four made-up accounts and two deals, creates the eight leads in
account_match_key.csv, then grades each lead: Account Match, Matched Account,
owner and stage. Prints every cell that differs and one line: how many matched.

    python crm/salesforce/account_match_test.py            set up, create, grade
    python crm/salesforce/account_match_test.py --grade    grade only
    python crm/salesforce/account_match_test.py --delete   delete every record it made

Uses the Salesforce CLI sign-in from Part O (alias roadwren-dev, or --org NAME).
The accounts are owned by the rep Dana if she exists (Part V), else by you, so
a lead given to the account owner visibly leaves its queue.

Exit code 0 when every lead matched, 1 otherwise. Standard library only.
"""

import csv
import json
import shutil
import subprocess
import sys
from datetime import date, timedelta
from pathlib import Path

HERE = Path(__file__).resolve().parent
KEY = HERE / "account_match_key.csv"
DEFAULT_ORG = "roadwren-dev"
ACCOUNTS = [
    # name, website, type, deal stage (or None)
    ("Match Test Customer", "https://www.customer-match.example.com/about", "Customer - Direct", None),
    ("Match Test Won", "won-match.example.com", "Prospect", "Closed Won"),
    ("Match Test Open Deal", "http://opendeal-match.example.com", "Prospect", "Prospecting"),
    ("Match Test Known", "www.known-match.example.com", "Prospect", None),
]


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


def create(sobject, values, org):
    reply = sf("data", "create", "record", "--sobject", sobject, "--values", values, "--target-org", org)
    if reply.get("status") != 0:
        sys.exit(f"Could not create {sobject} ({values}): {reply.get('message')}")
    return reply["result"]["id"]


def quote(value):
    return "'" + str(value).replace("'", "\\'") + "'"


def load_key(path=KEY):
    with open(path, newline="", encoding="utf-8") as handle:
        return list(csv.DictReader(handle))


def grade(row, lead, owner_name):
    """Returns a list of (column, expected, actual) that differ."""
    expected_owner = owner_name if row["expect_owner"] == "account owner" else row["expect_owner"]
    pairs = [
        ("match", row["expect_match"], lead.get("Account_Match__c") or ""),
        ("account", row["expect_account"], ((lead.get("Matched_Account__r") or {}).get("Name")) or ""),
        ("owner", expected_owner, ((lead.get("Owner") or {}).get("Name")) or ""),
        ("stage", row["expect_stage"], lead.get("Lifecycle_Stage__c") or ""),
    ]
    return [(c, e, a) for c, e, a in pairs if e != a]


def owner(org):
    dana = query("SELECT Id, Name FROM User WHERE FirstName = 'Dana' AND IsActive = true LIMIT 1", org)
    if dana:
        return dana[0]["Id"], dana[0]["Name"]
    me = sf("org", "display", "--target-org", org)["result"]["username"]
    row = query(f"SELECT Id, Name FROM User WHERE Username = {quote(me)}", org)[0]
    return row["Id"], row["Name"]


def setup(org):
    owner_id, _ = owner(org)
    close = (date.today() + timedelta(days=30)).isoformat()
    for name, site, kind, deal in ACCOUNTS:
        if query(f"SELECT Id FROM Account WHERE Name = {quote(name)}", org):
            print(f"  {name} already there, kept")
            continue
        acc = create("Account", f"Name={quote(name)} Website={quote(site)} Type={quote(kind)} OwnerId={owner_id}", org)
        if deal:
            create("Opportunity", f"Name={quote(name + ' deal')} AccountId={acc} StageName={quote(deal)} CloseDate={close} OwnerId={owner_id}", org)
        print(f"  made {name}")
    for row in load_key():
        if query(f"SELECT Id FROM Lead WHERE Email = {quote(row['email'])}", org):
            print(f"  {row['id']} already there, kept")
            continue
        create("Lead", f"LastName={quote(row['id'] + ' Match')} Company={quote('Match test ' + row['id'])} "
                       f"Email={quote(row['email'])} Fleet_Size__c={quote(row['fleet_size'])}", org)
        print(f"  made {row['id']}")


def run_grade(org):
    _, owner_name = owner(org)
    rows = load_key()
    emails = ", ".join(quote(r["email"]) for r in rows)
    found = {l["Email"].lower(): l for l in query(
        "SELECT Email, Account_Match__c, Matched_Account__r.Name, Owner.Name, Lifecycle_Stage__c "
        f"FROM Lead WHERE Email IN ({emails})", org)}
    passed = 0
    for row in rows:
        lead = found.get(row["email"].lower())
        if not lead:
            print(f"{row['id']}: no lead found")
            continue
        misses = grade(row, lead, owner_name)
        if misses:
            for column, want, got in misses:
                print(f"{row['id']}: {column} expected {want!r}, got {got!r}")
        else:
            passed += 1
    print(f"{passed} of {len(rows)} leads matched the key")
    return 0 if passed == len(rows) else 1


def delete(org):
    for row in load_key():
        for lead in query(f"SELECT Id FROM Lead WHERE Email = {quote(row['email'])}", org):
            sf("data", "delete", "record", "--sobject", "Lead", "--record-id", lead["Id"], "--target-org", org)
    for name, *_ in ACCOUNTS:
        for acc in query(f"SELECT Id FROM Account WHERE Name = {quote(name)}", org):
            for opp in query(f"SELECT Id FROM Opportunity WHERE AccountId = '{acc['Id']}'", org):
                sf("data", "delete", "record", "--sobject", "Opportunity", "--record-id", opp["Id"], "--target-org", org)
            sf("data", "delete", "record", "--sobject", "Account", "--record-id", acc["Id"], "--target-org", org)
    print("deleted the test leads, accounts and deals")


def main(argv):
    org = argv[argv.index("--org") + 1] if "--org" in argv else DEFAULT_ORG
    if "--delete" in argv:
        delete(org)
        return 0
    if "--grade" not in argv:
        setup(org)
    return run_grade(org)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
