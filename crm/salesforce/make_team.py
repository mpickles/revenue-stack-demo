"""Part V: give Roadwren a made-up sales rep, and keep the Integration user working.

Run it before Lead sharing is set to Private. It does four things, and each one
is skipped when it is already done, so it is safe to run again:

    1. Counts free Salesforce user licenses. A rep needs a full Salesforce license.
    2. Makes the public group Roadwren Integration Access and puts the Integration
       user in it. The Lead sharing rule in force-app/main/default/sharingRules
       shares every lead with this group, read and edit, once Lead sharing is
       Private. Field access still comes from the Roadwren Integration permission set.
    3. Makes the rep Dana Reyes on the Minimum Access - Salesforce profile and gives
       her the Lead Manager permission set. The profile gives almost nothing, so
       Lead Manager decides what she can do on Leads.
    4. Puts Dana in the Mid-market Queue. With Lead sharing Private, a queue member
       sees the leads the queue owns, and nothing else.

Salesforce sends Dana's welcome email to the address you give, so use your own.
It is not saved anywhere in the repo.

    python crm/salesforce/make_team.py --email you@example.com
    python crm/salesforce/make_team.py --email you@example.com --org roadwren-dev

Standard library only. Uses the Salesforce CLI sign-in from Part O.
"""

import json
import shutil
import subprocess
import sys

DEFAULT_ORG = "roadwren-dev"
REP_PROFILE = "Minimum Access - Salesforce"
INTEGRATION_PROFILE = "Minimum Access - API Only Integrations"
GROUP_NAME = "Roadwren_Integration_Access"
GROUP_LABEL = "Roadwren Integration Access"
REP = {"FirstName": "Dana", "LastName": "Reyes", "Alias": "dreyes", "Title": "Mid-market rep"}
REP_QUEUE = "Mid_market_Queue"
REP_PERMISSION_SET = "Lead_Manager"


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
        sys.exit(f"Could not create the {sobject}: " + str(reply.get("message")))
    return reply["result"]["id"]


def rep_username(org_id):
    """A username has to be unique across every Salesforce account in the world,
    so it carries the end of this account's ID."""
    return f"dana.reyes.{org_id[-6:].lower()}@roadwren.example"


def values(pairs):
    """Turn a dict into the CLI's --values text, quoting each value."""
    return " ".join(f"{k}='{v}'" for k, v in pairs.items())


def member_of(group_id, user_id, org):
    rows = query(f"SELECT Id FROM GroupMember WHERE GroupId = '{group_id}' "
                 f"AND UserOrGroupId = '{user_id}'", org)
    return bool(rows)


def main(argv):
    org = DEFAULT_ORG
    email = None
    i = 0
    while i < len(argv):
        if argv[i] == "--org":
            org = argv[i + 1]; i += 2
        elif argv[i] == "--email":
            email = argv[i + 1]; i += 2
        else:
            sys.exit(f"Unknown option {argv[i]}. Use --email and, if needed, --org.")
    if not email or "@" not in email:
        sys.exit("Give the address for Dana's welcome email: --email you@example.com")

    # 1. Licenses
    lic = query("SELECT TotalLicenses, UsedLicenses FROM UserLicense WHERE Name = 'Salesforce'", org)
    free = lic[0]["TotalLicenses"] - lic[0]["UsedLicenses"] if lic else 0
    print(f"1. Salesforce licenses: {free} free")

    # 2. Integration group
    groups = query(f"SELECT Id FROM Group WHERE DeveloperName = '{GROUP_NAME}' AND Type = 'Regular'", org)
    group_id = groups[0]["Id"] if groups else create(
        "Group", values({"Name": GROUP_LABEL, "DeveloperName": GROUP_NAME, "Type": "Regular"}), org)
    integ = query(f"SELECT Id, Username FROM User WHERE Profile.Name = '{INTEGRATION_PROFILE}' "
                  "AND IsActive = true", org)
    if len(integ) != 1:
        sys.exit(f"Expected one active user on {INTEGRATION_PROFILE}, found {len(integ)}. Stopping.")
    if not member_of(group_id, integ[0]["Id"], org):
        create("GroupMember", values({"GroupId": group_id, "UserOrGroupId": integ[0]["Id"]}), org)
    print(f"2. Group {GROUP_LABEL}: Integration user is a member")

    # 3. The rep
    org_id = sf("org", "display", "--target-org", org)["result"]["id"]
    username = rep_username(org_id)
    found = query(f"SELECT Id FROM User WHERE Username = '{username}'", org)
    if found:
        rep_id = found[0]["Id"]
        print(f"3. Dana Reyes already exists ({username})")
    else:
        if free < 1:
            sys.exit("3. No free Salesforce license, so no rep can be made. Stopping here.")
        prof = query(f"SELECT Id FROM Profile WHERE Name = '{REP_PROFILE}'", org)
        if not prof:
            sys.exit(f"3. No profile called {REP_PROFILE} in this account. Stopping.")
        rep_id = create("User", values({**REP, "Username": username, "Email": email,
                                         "ProfileId": prof[0]["Id"],
                                         "TimeZoneSidKey": "America/Chicago", "LocaleSidKey": "en_US",
                                         "EmailEncodingKey": "UTF-8", "LanguageLocaleKey": "en_US"}), org)
        print(f"3. Dana Reyes made ({username})")
    ps = query(f"SELECT Id FROM PermissionSet WHERE Name = '{REP_PERMISSION_SET}'", org)
    if not ps:
        sys.exit(f"   No permission set {REP_PERMISSION_SET}. Deploy it first (Part R). Stopping.")
    if not query(f"SELECT Id FROM PermissionSetAssignment WHERE AssigneeId = '{rep_id}' "
                 f"AND PermissionSetId = '{ps[0]['Id']}'", org):
        create("PermissionSetAssignment",
               values({"AssigneeId": rep_id, "PermissionSetId": ps[0]["Id"]}), org)
    print("   Lead Manager assigned")

    # 4. Queue
    queue = query(f"SELECT Id FROM Group WHERE DeveloperName = '{REP_QUEUE}' AND Type = 'Queue'", org)
    if not queue:
        sys.exit(f"4. No queue {REP_QUEUE}. Stopping.")
    if not member_of(queue[0]["Id"], rep_id, org):
        create("GroupMember", values({"GroupId": queue[0]["Id"], "UserOrGroupId": rep_id}), org)
    print("4. Dana is in the Mid-market Queue")
    print("\nNext: set Lead sharing to Private in Setup, then deploy the sharing rule.")


if __name__ == "__main__":
    main(sys.argv[1:])
