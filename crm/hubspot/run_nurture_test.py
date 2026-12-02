"""Run the nurture test end to end: plant 10 contacts, act on cue, grade.

Build 0. Use it with the workflow's four waits set to 15 minutes (the test
setting in docs/hubspot-nurture.md). The waits must be longer than the
HubSpot and Salesforce sync takes, or an exit check runs before the change
has arrived. A full run is about 75 minutes, mostly waiting.

What it does:

  1. Plants the 10 contacts in nurture_contacts.csv in HubSpot, with a Lead
     form value so they are on the "Sync to Salesforce" list. The sync makes
     a Salesforce lead for each, Flow 1 judges it, and the stage comes back
     to HubSpot. N05 is planted as a customer.
  2. Sends N08 a second time a minute later.
  3. When N02 reaches "Email 1 sent": its Fleet Size becomes 50-199 in
     Salesforce. Flow 1 makes it MQL.
  4. When N03 reaches "Email 1 sent": a rep disqualifies it in Salesforce.
  5. When N04 reaches "Email 2 sent": it opts N04 out of Marketing
     Information through the API. Only that one type, not "Unsubscribe from
     all": this is the case the first gate missed on Dec 1
     (docs/hubspot-nurture.md). Nobody has to watch the run.
  6. When every enrolled contact has finished or exited, or after 105
     minutes, it waits two minutes for the sync and the scores, then grades.

    python crm/hubspot/run_nurture_test.py            # the full run
    python crm/hubspot/run_nurture_test.py --delete   # remove the planted contacts and leads

A contact enrolls once (re-enrollment is off), so a second run needs
--delete first. N01 is your own inbox: --delete leaves its HubSpot contact
alone and removes its Salesforce lead.

N07 is a 20-49 fleet, so it becomes MQL in Salesforce: expect one post in
new-leads, and an overdue alert a day later unless you run --delete.

Needs HUBSPOT_ADMIN_KEY with crm.objects.contacts.read and .write and
crm.schemas.contacts.read and communication_preferences.write,
NURTURE_INBOX, and the Salesforce CLI signed in
(the Part O sign-in, roadwren-dev). Standard library only.
"""

import json
import shutil
import subprocess
import sys
import time

from grade_nurture import SF_FLEET, grade, load_key
from hubspot_api import Client, setting

POLL_SECONDS = 30
TIMEOUT_SECONDS = 105 * 60
SF_ORG = "roadwren-dev"
# Marketing Information, as the workflow's gate reads it (hs_email_optout_4275270528 in workflows/).
MARKETING_INFO_SUBSCRIPTION = "4275270528"
FORM_ID = "nurture-test"
TERMINAL = {"Email 5 sent", "exited_grew", "exited_qualified", "exited_unsubscribed"}
CUES = {"grow_after_email_1": "email_1_sent", "disqualify_after_email_1": "email_1_sent",
        "unsubscribe_after_email_2": "email_2_sent"}
# What each Salesforce action writes on the lead.
SF_VALUES = {
    "grow_after_email_1": "Fleet_Size__c='50-199'",
    "disqualify_after_email_1": "Lifecycle_Stage__c=Disqualified Stage_Reason__c='Not a fleet operator'",
}


def contact_input(row):
    props = {"email": row["email"], "firstname": row["firstname"], "lastname": row["lastname"],
             "company": row["company"], "form_id": FORM_ID}
    if row["fleet_size"]:
        props["fleet_size"] = row["fleet_size"]   # what the site writes
        props[SF_FLEET] = row["fleet_size"]       # what the sync carries to the new Salesforce lead
    if row["plant_lifecycle"]:
        props["lifecyclestage"] = row["plant_lifecycle"]
    return {"idProperty": "email", "id": row["email"], "properties": props}


def upsert(client, rows):
    body = {"inputs": [contact_input(r) for r in rows]}
    return len(client.post("/crm/v3/objects/contacts/batch/upsert", body).get("results", []))


def search(client, emails):
    body = {
        "filterGroups": [{"filters": [{"propertyName": "email", "operator": "IN", "values": emails}]}],
        "properties": ["email", "nurture_status"],
        "limit": 100,
    }
    return client.post("/crm/v3/objects/contacts/search", body)["results"]


def statuses(client, emails):
    return {r["properties"]["email"].lower(): (r["properties"].get("nurture_status") or "")
            for r in search(client, emails)}


def due_actions(rows, status_by_email, done):
    """Which cued actions should fire now. Pure, so it is unit tested."""
    due = []
    for row in rows:
        cue = CUES.get(row["action"])
        if cue and row["key"] not in done and status_by_email.get(row["email"]) == cue:
            due.append(row)
    return due


def finished(rows, status_by_email):
    """Every row the key expects to enroll has reached a final status."""
    return all(status_by_email.get(r["email"], "") in TERMINAL
               for r in rows if r["expected_nurture_status"])


def sf(args):
    """Run one Salesforce CLI command and return its result. Stops on a refusal."""
    exe = shutil.which("sf")
    if not exe:
        sys.exit("The Salesforce CLI (sf) is not on this computer's PATH.")
    done = subprocess.run([exe] + args + ["--target-org", SF_ORG, "--json"],
                          capture_output=True, text=True, encoding="utf-8")
    try:
        reply = json.loads(done.stdout)
    except ValueError:
        sys.exit("The Salesforce CLI did not return JSON:\n" + done.stdout + done.stderr)
    if reply.get("status") != 0:
        sys.exit("Salesforce refused: " + str(reply.get("message", reply)))
    return reply["result"]


def soql_list(values):
    return ", ".join("'" + v.replace("\\", "\\\\").replace("'", "\\'") + "'" for v in values)


def lead_ids(emails):
    """Open Salesforce leads for these emails: {email: [lead id, ...]}."""
    soql = f"SELECT Id, Email FROM Lead WHERE IsConverted = false AND Email IN ({soql_list(emails)})"
    found = {}
    for rec in sf(["data", "query", "--query", soql])["records"]:
        found.setdefault(rec["Email"].lower(), []).append(rec["Id"])
    return found


def optout_body(email):
    """Opt out of one subscription type only, the case the first gate missed."""
    return {"emailAddress": email, "subscriptionId": MARKETING_INFO_SUBSCRIPTION}


def act(client, row):
    if row["action"] in SF_VALUES:
        ids = lead_ids([row["email"]]).get(row["email"], [])
        if not ids:
            print(f"{row['key']}: no Salesforce lead yet, will try again")
            return False
        sf(["data", "update", "record", "--sobject", "Lead", "--record-id", ids[0],
            "--values", SF_VALUES[row["action"]]])
        print(f"{row['key']}: Salesforce lead updated ({SF_VALUES[row['action']]})")
    elif row["action"] == "unsubscribe_after_email_2":
        client.post("/communication-preferences/v3/unsubscribe", optout_body(row["email"]))
        print(f"{row['key']}: opted out of Marketing Information only")
    return True


def delete(client, rows, inbox):
    emails = [r["email"] for r in rows]
    gone = 0
    for hit in search(client, [e for e in emails if e != inbox]):
        client.call("DELETE", f"/crm/v3/objects/contacts/{hit['id']}")
        gone += 1
    leads = [i for ids in lead_ids(emails).values() for i in ids]
    for lead in leads:
        sf(["data", "delete", "record", "--sobject", "Lead", "--record-id", lead])
    print(f"{gone} HubSpot contacts and {len(leads)} Salesforce leads deleted. "
          "N01's HubSpot contact, your inbox, was left alone.")


def main(argv):
    inbox = setting("NURTURE_INBOX").strip().lower()
    if not inbox:
        sys.exit("NURTURE_INBOX is not set: your own address, a user of the test account.")
    client = Client(setting("HUBSPOT_ADMIN_KEY"))
    rows = load_key(inbox=inbox)
    emails = [r["email"] for r in rows]

    if "--delete" in argv:
        delete(client, rows, inbox)
        return 0

    sf(["org", "display"])  # fail now, not 20 minutes in, if the CLI is not signed in
    stale = {e: s for e, s in statuses(client, emails).items() if s and e != inbox}
    if stale:
        sys.exit(f"{len(stale)} planted contacts already have a Nurture Status from an earlier run. "
                 "Run with --delete first.")

    print(f"Planted {upsert(client, rows)} contacts. Watching every {POLL_SECONDS} seconds.")
    started, done, sent_twice = time.time(), set(), False
    by_key = {r["key"]: r for r in rows}

    while time.time() - started < TIMEOUT_SECONDS:
        time.sleep(POLL_SECONDS)
        if not sent_twice and time.time() - started >= 60:
            again = [r for r in rows if r["action"] == "send_twice"]
            upsert(client, again)
            print(", ".join(r["key"] for r in again) + ": sent a second time")
            sent_twice = True
        now = statuses(client, emails)
        for row in due_actions(rows, now, done):
            if act(client, row):
                done.add(row["key"])
        line = "  ".join(f"{k}={now.get(by_key[k]['email'], '') or '-'}" for k in by_key)
        print(f"{int(time.time() - started) // 60}m  {line}")
        if sent_twice and finished(rows, now):
            break
    else:
        print("105 minutes passed before every contact finished. Grading what is there.")

    print("Waiting two minutes for the sync and the scores...")
    time.sleep(120)
    return 0 if grade(client, rows) else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
