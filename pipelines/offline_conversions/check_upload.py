"""Check an upload file against Google's written rules before it goes anywhere.

Part I. Reads the file build_upload.py wrote and rejects any row that breaks a
rule, printing the reason. Part P adds more rules.

    - no click ID (Google Click ID, GBRAID, WBRAID) and no email
    - Conversion Time not in the form 2026-11-15 13:00:00-0600
    - Conversion Time in the future, or more than 90 days ago (the longest window)
    - Email present but not a SHA-256 hash (64 lower-case hex characters)
    - Conversion Value not a number above zero
    - Conversion Currency not three capital letters
    - Order ID blank, or used twice for the same conversion name
    - Ad User Data Consent not GRANTED

    python pipelines/offline_conversions/check_upload.py upload.csv

Exit code 0 when every row passes, 1 otherwise. Standard library only.
"""

import csv
import re
import sys
from datetime import datetime, timedelta, timezone

TIME_FORMAT = re.compile(r"^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}[+-]\d{4}$")
HASH = re.compile(r"^[0-9a-f]{64}$")
LONGEST_WINDOW_DAYS = 90


def problems(row, now, seen_orders):
    """Returns a list of reasons this row would be refused. Empty means it passes."""
    found = []
    if not any((row.get(c) or "").strip() for c in ("Google Click ID", "GBRAID", "WBRAID", "Email")):
        found.append("no click ID and no email")
    when = (row.get("Conversion Time") or "").strip()
    if not TIME_FORMAT.match(when):
        found.append(f"bad time format {when!r}")
    else:
        moment = datetime.strptime(when, "%Y-%m-%d %H:%M:%S%z")
        if moment > now:
            found.append("conversion time is in the future")
        elif now - moment > timedelta(days=LONGEST_WINDOW_DAYS):
            found.append(f"conversion is more than {LONGEST_WINDOW_DAYS} days old")
    email = (row.get("Email") or "").strip()
    if email and not HASH.match(email):
        found.append("email is not a SHA-256 hash")
    try:
        if float(row.get("Conversion Value") or "") <= 0:
            found.append("value is not above zero")
    except ValueError:
        found.append("value is not a number")
    if not re.match(r"^[A-Z]{3}$", (row.get("Conversion Currency") or "").strip()):
        found.append("currency is not three capital letters")
    order = ((row.get("Conversion Name") or ""), (row.get("Order ID") or "").strip())
    if not order[1]:
        found.append("no Order ID")
    elif order in seen_orders:
        found.append("Order ID used twice for this conversion")
    seen_orders.add(order)
    if (row.get("Ad User Data Consent") or "").strip() != "GRANTED":
        found.append("ad user data consent is not GRANTED")
    return found


def check(rows, now):
    """Returns a list of (row number, reasons) for every refused row. Row 2 is the first data row."""
    seen, refused = set(), []
    for number, row in enumerate(rows, start=2):
        found = problems(row, now, seen)
        if found:
            refused.append((number, found))
    return refused


def main(argv):
    if len(argv) != 1:
        sys.exit("Usage: check_upload.py upload.csv")
    with open(argv[0], newline="", encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))
    refused = check(rows, datetime.now(timezone.utc))
    for number, found in refused:
        print(f"row {number}: " + "; ".join(found))
    print(f"{len(rows)} rows checked, {len(rows) - len(refused)} passed, {len(refused)} refused")
    return 0 if not refused else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
