"""Run the nurture test end to end: plant 11 contacts, act on cue, grade.

Build 0. Use it with every wait set to 1 minute: the nurture's four and the
check-ins' three (the test setting in docs/hubspot-nurture.md). The waits must
be longer than the HubSpot and Salesforce sync takes, or an exit check runs
before the change has arrived. A full run is about 15 minutes: 4 to email 5, 3 more to the sunset, the two
second passes and N11's two-minute hold.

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
  6. N03 and N11 are disqualified after email 1. Once each has exited and
     the "Nurture exit date" workflow has stamped the date, both go back to
     Nurture in Salesforce. N03's exit date is first set back 100 days, so it
     may re-enter once (Nurture entries becomes 2). N11's stays today, under
     90 days: it must stay out for two minutes (checked and printed), then its
     exit date is set back 100 days, which stands in for 90 days passing. The
     "Nurture re-entry due" segment then takes it in and it re-enters once.
  7. When every enrolled contact has reached its final status, or after 150
     minutes, it waits two minutes for the sync and the scores, then grades.

    python crm/hubspot/run_nurture_test.py            # the full run
    python crm/hubspot/run_nurture_test.py --delete   # remove the planted contacts and leads

A second run needs --delete first. It deletes every planted contact, N01
(your inbox) included, and their Salesforce leads. N01 has to go too: a
HubSpot contact keeps its link to a deleted Salesforce lead, so the sync never
made it a new one and N01 never enrolled (Dec 3 run).

N04 needs a new address after every run that reached its opt-out. HubSpot
keeps an address's unsubscribe after the contact is deleted, so a re-planted
N04 is already opted out and never enrolls (Dec 3 run). About a minute in,
the run stops if any planted contact is already unsubscribed and says which.

N07 is a 20-49 fleet, so it becomes MQL in Salesforce: expect one post in
new-leads, and an overdue alert a day later unless you run --delete.

Needs HUBSPOT_ADMIN_KEY with crm.objects.contacts.read and .write and
crm.schemas.contacts.read and communication_preferences.write,
NURTURE_INBOX, and the Salesforce CLI signed in
(the Part O sign-in, roadwren-dev). Standard library only.
"""

import json
import shutil
from datetime import datetime, timedelta, timezone
import subprocess
import sys
import time

from grade_nurture import SF_FLEET, SF_STAGE, grade, load_key
from hubspot_api import Client, setting

POLL_SECONDS = 10
TIMEOUT_SECONDS = 150 * 60
SF_ORG = "roadwren-dev"
# Marketing Information, as the workflow's gate reads it (hs_email_optout_4275270528 in workflows/).
MARKETING_INFO_SUBSCRIPTION = "4275270528"
FORM_ID = "nurture-test"
# The two opt-outs the nurture's entry rule reads: all email, and Marketing Information only.
OPTOUT_PROPS = ["hs_email_optout", "hs_email_optout_" + MARKETING_INFO_SUBSCRIPTION]
DISQUALIFY = "Lifecycle_Stage__c=Disqualified Stage_Reason__c='Not a fleet operator'"
BACK_TO_NURTURE = "Lifecycle_Stage__c=Nurture Stage_Reason__c='Below fleet threshold'"
CUES = {"grow_after_email_1": "email_1_sent",
        "disqualify_then_return_late": "email_1_sent", "disqualify_then_return_early": "email_1_sent",
        "unsubscribe_after_email_2": "email_2_sent"}
# What each Salesforce action writes on the lead.
SF_VALUES = {
    "grow_after_email_1": "Fleet_Size__c='50-199'",
    "disqualify_then_return_late": DISQUALIFY,
    "disqualify_then_return_early": DISQUALIFY,
}
# Second step, once the contact has exited and has an exit date: back to Nurture.
# True means the exit date is set back first, past the 90 days re-entry needs.
RETURNS = {"disqualify_then_return_late": True, "disqualify_then_return_early": False}
BACKDATE_DAYS = 100
# How long an early return must stay out before its exit date is set back.
HOLD_SECONDS = 120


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
    if not emails:
        return []
    body = {
        "filterGroups": [{"filters": [{"propertyName": "email", "operator": "IN", "values": emails}]}],
        "properties": ["email", "nurture_status", "nurture_exit_date", "nurture_entries"] + OPTOUT_PROPS,
        "limit": 100,
    }
    return client.post("/crm/v3/objects/contacts/search", body)["results"]


def statuses(client, emails):
    return {r["properties"]["email"].lower(): (r["properties"].get("nurture_status") or "")
            for r in search(client, emails)}


def snapshot(client, emails):
    """{email: {"status": ..., "exit_date": ..., "entries": ...}} for the progress line and the returns."""
    return {r["properties"]["email"].lower(): {"status": r["properties"].get("nurture_status") or "",
                                               "exit_date": r["properties"].get("nurture_exit_date") or "",
                                               "entries": r["properties"].get("nurture_entries") or ""}
            for r in search(client, emails)}


def due_returns(rows, snap, done):
    """Rows to send back to Nurture now: exited as stage changed, exit date stamped. Pure."""
    due = []
    for row in rows:
        if row["action"] in RETURNS and row["key"] not in done:
            now = snap.get(row["email"], {})
            if now.get("status") == "exited_qualified" and now.get("exit_date"):
                due.append(row)
    return due


def backdated(today, days=BACKDATE_DAYS):
    """A HubSpot date property value: midnight UTC, in milliseconds, `days` before today."""
    day = today - timedelta(days=days)
    return str(int(datetime(day.year, day.month, day.day, tzinfo=timezone.utc).timestamp() * 1000))


def due_late_dates(rows, returned_at, dated, now, hold=HOLD_SECONDS):
    """Early returns whose hold is over, so their exit date is set back now. Pure."""
    return [r for r in rows
            if r["action"] in RETURNS and not RETURNS[r["action"]]
            and r["key"] in returned_at and r["key"] not in dated
            and now - returned_at[r["key"]] >= hold]


def stayed_out(snap_row):
    """An early return held out: still exited as stage changed, entered once."""
    return snap_row.get("status") == "exited_qualified" and str(snap_row.get("entries")) in ("1", "1.0")


def due_actions(rows, status_by_email, done):
    """Which cued actions should fire now. Pure, so it is unit tested."""
    due = []
    for row in rows:
        cue = CUES.get(row["action"])
        if cue and row["key"] not in done and status_by_email.get(row["email"]) == cue:
            due.append(row)
    return due


def finished(rows, status_by_email, returned):
    """Every row the key expects to enroll is at its final status, and every
    return has been made (N03 passes through its final-looking exit first)."""
    if any(r["key"] not in returned for r in rows if r["action"] in RETURNS):
        return False
    return all(status_by_email.get(r["email"], "") == r["expected_nurture_status"]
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


def send_back(client, row, contact_id):
    """Second step of the return cases. Returns False to try again next poll."""
    if RETURNS[row["action"]]:
        value = backdated(datetime.now(timezone.utc).date())
        client.patch(f"/crm/v3/objects/contacts/{contact_id}", {"properties": {"nurture_exit_date": value}})
        print(f"{row['key']}: exit date set back {BACKDATE_DAYS} days")
    ids = lead_ids([row["email"]]).get(row["email"], [])
    if not ids:
        print(f"{row['key']}: no Salesforce lead found, will try again")
        return False
    sf(["data", "update", "record", "--sobject", "Lead", "--record-id", ids[0], "--values", BACK_TO_NURTURE])
    print(f"{row['key']}: back to Nurture in Salesforce")
    return True


def already_opted_out(hits):
    """Emails of planted contacts that start the run unsubscribed. None should."""
    return sorted(h["properties"]["email"].lower() for h in hits
                  if any(str(h["properties"].get(p) or "").lower() == "true" for p in OPTOUT_PROPS))


def delete(client, rows):
    emails = [r["email"] for r in rows]
    gone = 0
    for hit in search(client, emails):
        client.call("DELETE", f"/crm/v3/objects/contacts/{hit['id']}")
        gone += 1
    leads = [i for ids in lead_ids(emails).values() for i in ids]
    for lead in leads:
        sf(["data", "delete", "record", "--sobject", "Lead", "--record-id", lead])
    print(f"{gone} HubSpot contacts and {len(leads)} Salesforce leads deleted.")


def main(argv):
    inbox = setting("NURTURE_INBOX").strip().lower()
    if not inbox:
        sys.exit("NURTURE_INBOX is not set: your own address, a user of the test account.")
    client = Client(setting("HUBSPOT_ADMIN_KEY"))
    rows = load_key(inbox=inbox)
    emails = [r["email"] for r in rows]

    if "--delete" in argv:
        delete(client, rows)
        return 0

    sf(["org", "display"])  # fail now, not 20 minutes in, if the CLI is not signed in
    stale = {e: s for e, s in statuses(client, emails).items() if s}
    if stale:
        sys.exit(f"{len(stale)} planted contacts already have a Nurture Status from an earlier run. "
                 "Run with --delete first.")

    print(f"Planted {upsert(client, rows)} contacts. Watching every {POLL_SECONDS} seconds.")
    started, done, returned, sent_twice = time.time(), set(), set(), False
    returned_at, dated, held = {}, set(), {}
    by_key = {r["key"]: r for r in rows}

    while time.time() - started < TIMEOUT_SECONDS:
        time.sleep(POLL_SECONDS)
        if not sent_twice and time.time() - started >= 60:
            again = [r for r in rows if r["action"] == "send_twice"]
            upsert(client, again)
            print(", ".join(r["key"] for r in again) + ": sent a second time")
            sent_twice = True
            blocked = already_opted_out(search(client, emails))
            if blocked:
                sys.exit(f"Already unsubscribed before the run: {', '.join(blocked)}. HubSpot keeps an "
                         "opt-out after the contact is deleted, so these never enroll. Give each a new "
                         "address in nurture_contacts.csv, run --delete, then run again.")
        snap = snapshot(client, emails)
        now = {e: v["status"] for e, v in snap.items()}
        for row in due_actions(rows, now, done):
            if act(client, row):
                done.add(row["key"])
        back = due_returns(rows, snap, returned)
        if back:  # HubSpot refuses a search with an empty list
            ids = {h["properties"]["email"].lower(): h["id"] for h in search(client, [r["email"] for r in back])}
            for row in back:
                if row["email"] in ids and send_back(client, row, ids[row["email"]]):
                    returned.add(row["key"])
                    returned_at[row["key"]] = time.time()
        late = due_late_dates(rows, returned_at, dated, time.time())
        if late:
            ids = {h["properties"]["email"].lower(): h["id"] for h in search(client, [r["email"] for r in late])}
            for row in late:
                held[row["key"]] = stayed_out(snap.get(row["email"], {}))
                print(f"{row['key']}: stayed out under 90 days: {'yes' if held[row['key']] else 'NO'}")
                value = backdated(datetime.now(timezone.utc).date())
                client.patch(f"/crm/v3/objects/contacts/{ids[row['email']]}",
                             {"properties": {"nurture_exit_date": value}})
                print(f"{row['key']}: exit date set back {BACKDATE_DAYS} days (stands in for 90 days passing)")
                dated.add(row["key"])
        line = "  ".join(f"{k}={now.get(by_key[k]['email'], '') or '-'}" for k in by_key)
        print(f"{int(time.time() - started) // 60}m  {line}")
        if sent_twice and finished(rows, now, returned):
            break
    else:
        print("150 minutes passed before every contact finished. Grading what is there.")

    print("Waiting two minutes for the sync and the scores...")
    time.sleep(120)
    graded = grade(client, rows)
    early = [r["key"] for r in rows if r["action"] in RETURNS and not RETURNS[r["action"]]]
    held_ok = all(held.get(k) for k in early)
    print("Early return stayed out until 90 days: " + ("yes" if held_ok else "NO"))
    return 0 if graded and held_ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
