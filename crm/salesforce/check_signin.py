"""Prove the integration sign-in works and is tight.

Signs in to Salesforce as the integration user with the client credentials
flow, then makes three reads. Two should be refused.

    1. A Lead, asking only for fields the permission set allows.   Expect: works
    2. A Lead field the permission set does not allow.             Expect: refused
    3. An Opportunity.                                              Expect: refused

It only reads. It never prints the secret or the token.

Set three values first, as environment variables or as lines in a .env file
in this folder or the repo root (.env is ignored by git):

    SALESFORCE_DOMAIN         https://your-domain.my.salesforce.com
    SALESFORCE_CLIENT_ID      the Consumer Key of the External Client App
    SALESFORCE_CLIENT_SECRET  its Consumer Secret

Run:  python check_signin.py
Exit code 0 when all three checks give the expected result, 1 otherwise.
"""
import json
import os
import pathlib
import sys
import urllib.error
import urllib.parse
import urllib.request

API_VERSION = "v66.0"
NAMES = ("SALESFORCE_DOMAIN", "SALESFORCE_CLIENT_ID", "SALESFORCE_CLIENT_SECRET")

# (label, query, should it work?)
CHECKS = (
    (
        "Read a Lead, allowed fields",
        "SELECT Id, Fleet_Size__c, Segment__c, Lifecycle_Stage__c FROM Lead LIMIT 1",
        True,
    ),
    (
        "Read a Lead field that is not on the list (Expected Annual Value)",
        "SELECT Id, Expected_Annual_Value__c FROM Lead LIMIT 1",
        False,
    ),
    (
        "Read an Opportunity",
        "SELECT Id FROM Opportunity LIMIT 1",
        False,
    ),
)


def parse_env(text):
    """Turn the text of a .env file into a dict. Skips blanks and comments."""
    values = {}
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        name, value = line.split("=", 1)
        values[name.strip()] = value.strip().strip('"').strip("'")
    return values


def load_settings(environ, env_files):
    """Environment variables win. A .env file fills in what is missing."""
    settings = {}
    for path in env_files:
        if path.is_file():
            settings.update(parse_env(path.read_text(encoding="utf-8")))
    for name in NAMES:
        if environ.get(name):
            settings[name] = environ[name]
    return {name: settings.get(name, "") for name in NAMES}


def verdict(should_work, worked):
    """PASS when what happened is what the permission set says should happen."""
    return "PASS" if should_work == worked else "FAIL"


def error_code(body):
    """Pull Salesforce's error code out of an error reply, without the detail."""
    try:
        data = json.loads(body)
    except ValueError:
        return "unreadable reply"
    if isinstance(data, list) and data:
        return data[0].get("errorCode", "unknown")
    if isinstance(data, dict):
        return data.get("error", "unknown")
    return "unknown"


def get_token(domain, client_id, client_secret):
    """Ask Salesforce for a token. Returns (token, instance address)."""
    body = urllib.parse.urlencode(
        {
            "grant_type": "client_credentials",
            "client_id": client_id,
            "client_secret": client_secret,
        }
    ).encode("utf-8")
    request = urllib.request.Request(f"{domain}/services/oauth2/token", data=body)
    with urllib.request.urlopen(request, timeout=30) as reply:
        data = json.load(reply)
    return data["access_token"], data.get("instance_url", domain)


def run_query(instance, token, soql):
    """Run one read. Returns (worked, note). The note never holds record data."""
    url = f"{instance}/services/data/{API_VERSION}/query?q={urllib.parse.quote(soql)}"
    request = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}"})
    try:
        with urllib.request.urlopen(request, timeout=30) as reply:
            data = json.load(reply)
        return True, f"{data.get('totalSize', 0)} record(s) came back"
    except urllib.error.HTTPError as error:
        return False, f"refused: {error_code(error.read().decode('utf-8', 'replace'))}"


def main():
    here = pathlib.Path(__file__).resolve().parent
    settings = load_settings(os.environ, [here.parent.parent / ".env", here / ".env"])
    missing = [name for name, value in settings.items() if not value]
    if missing:
        print("Missing: " + ", ".join(missing))
        print("Set them as environment variables or in a .env file. See the top of this file.")
        return 1

    domain = settings["SALESFORCE_DOMAIN"].rstrip("/")
    try:
        token, instance = get_token(
            domain, settings["SALESFORCE_CLIENT_ID"], settings["SALESFORCE_CLIENT_SECRET"]
        )
    except urllib.error.HTTPError as error:
        print(f"Sign-in: FAIL, {error_code(error.read().decode('utf-8', 'replace'))}")
        return 1
    print("Sign-in: PASS, signed in with the client credentials flow")

    failed = 0
    for label, soql, should_work in CHECKS:
        worked, note = run_query(instance, token, soql)
        result = verdict(should_work, worked)
        expected = "should work" if should_work else "should be refused"
        print(f"{result}  {label} ({expected}): {note}")
        failed += result == "FAIL"

    print(f"{len(CHECKS) - failed} of {len(CHECKS)} checks gave the expected result.")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
