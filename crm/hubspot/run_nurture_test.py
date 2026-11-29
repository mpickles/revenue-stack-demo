"""Run the nurture test end to end: plant 10 contacts, act on cue, grade.

Build 0. Use it with the workflow's two waits set to 3 minutes (the test
setting in docs/hubspot-nurture.md). It does what a real contact would do,
at the moment it matters, then hands over to grade_nurture.py:

  1. Plants the 10 contacts in nurture_contacts.csv, the way the site writes
     them (one batch upsert on email). N05 is planted as a customer.
  2. Sends N08 a second time a minute later, like a second form fill.
  3. When N02 reaches "Email 1 sent": its fleet size becomes 50-199.
  4. When N03 reaches "Email 1 sent": Lifecycle Stage becomes MQL, the way a
     person would release it.
  5. When N04 reaches "Email 2 sent": it stops and asks you to unsubscribe
     N04 by hand (one click path, printed), then carries on.
  6. When every enrolled contact has finished or exited, or after 30 minutes,
     it waits a minute for the scores and grades.

    python crm/hubspot/run_nurture_test.py            # the full run
    python crm/hubspot/run_nurture_test.py --delete   # remove the planted contacts

A contact enrolls once (re-enrollment is off), so a second run needs
--delete first. N01 is your own inbox and is never deleted by --delete.

Needs HUBSPOT_ADMIN_KEY with crm.objects.contacts.read and .write and
crm.schemas.contacts.read, and NURTURE_INBOX. Standard library only.
"""

import sys
import time

from grade_nurture import grade, load_key
from hubspot_api import Client, setting

POLL_SECONDS = 20
TIMEOUT_SECONDS = 30 * 60
TERMINAL = {"email_3_sent", "exited_grew", "exited_qualified", "exited_unsubscribed"}


def contact_input(row):
    props = {"email": row["email"], "firstname": row["firstname"],
             "lastname": row["lastname"], "company": row["company"]}
    if row["fleet_size"]:
        props["fleet_size"] = row["fleet_size"]
    if row["plant_lifecycle"]:
        props["lifecyclestage"] = row["plant_lifecycle"]
    return {"idProperty": "email", "id": row["email"], "properties": props}


def upsert(client, rows):
    body = {"inputs": [contact_input(r) for r in rows]}
    reply = client.post("/crm/v3/objects/contacts/batch/upsert", body)
    return len(reply.get("results", []))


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


def contact_ids(client, emails):
    return {r["properties"]["email"].lower(): r["id"] for r in search(client, emails)}


def due_actions(rows, status_by_email, done):
    """Which cued actions should fire now. Pure, so it is unit tested."""
    cues = {"grow_after_email_1": "email_1_sent", "qualify_after_email_1": "email_1_sent",
            "unsubscribe_after_email_2": "email_2_sent"}
    due = []
    for row in rows:
        cue = cues.get(row["action"])
        if cue and row["key"] not in done and status_by_email.get(row["email"]) == cue:
            due.append(row)
    return due


def finished(rows, status_by_email):
    """Every row the key expects to enroll has reached a final status."""
    return all(status_by_email.get(r["email"], "") in TERMINAL
               for r in rows if r["expected_nurture_status"])


def act(client, row, ids):
    if row["email"] not in ids:  # search can lag a few seconds behind a create
        ids.update(contact_ids(client, [row["email"]]))
    contact = ids[row["email"]]
    if row["action"] == "grow_after_email_1":
        client.patch(f"/crm/v3/objects/contacts/{contact}", {"properties": {"fleet_size": "50-199"}})
        print(f"{row['key']}: fleet size now 50-199")
    elif row["action"] == "qualify_after_email_1":
        client.patch(f"/crm/v3/objects/contacts/{contact}",
                     {"properties": {"lifecyclestage": "marketingqualifiedlead"}})
        print(f"{row['key']}: Lifecycle Stage set to MQL")
    elif row["action"] == "unsubscribe_after_email_2":
        print(f"\n{row['key']} just got email 2. Unsubscribe it now, by hand:")
        print(f"  Contacts, open {row['firstname']} {row['lastname']} ({row['email']}),")
        print("  left panel, Communication subscriptions, Manage subscriptions,")
        print("  Unsubscribe from all email, Save.")
        input("  Press Enter here when it is done... ")


def delete(client, rows, inbox):
    found = 0
    for row in rows:
        if row["email"] == inbox:
            continue
        body = {"filterGroups": [{"filters": [{"propertyName": "email", "operator": "EQ", "value": row["email"]}]}],
                "properties": ["email"], "limit": 10}
        for hit in client.post("/crm/v3/objects/contacts/search", body)["results"]:
            client.call("DELETE", f"/crm/v3/objects/contacts/{hit['id']}")
            found += 1
    print(f"{found} planted contacts deleted. N01, your inbox, was left alone.")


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

    stale = {e: s for e, s in statuses(client, emails).items() if s and e != inbox}
    if stale:
        sys.exit(f"{len(stale)} planted contacts already have a Nurture Status from an earlier run. "
                 "Run with --delete first.")

    planted = upsert(client, rows)
    print(f"Planted {planted} contacts. Watching every {POLL_SECONDS} seconds.")
    time.sleep(5)
    ids = contact_ids(client, emails)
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
            act(client, row, ids)
            done.add(row["key"])
        line = "  ".join(f"{k}={now.get(by_key[k]['email'], '') or '-'}" for k in by_key)
        print(f"{int(time.time() - started)}s  {line}")
        if sent_twice and finished(rows, now):
            break
    else:
        print("30 minutes passed before every contact finished. Grading what is there.")

    print("Waiting a minute for the scores to update...")
    time.sleep(60)
    return 0 if grade(client, rows) else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
