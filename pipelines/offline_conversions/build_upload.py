"""Build the Google conversion upload file from two Salesforce exports.

Part I. Roadwren sends Google two conversions (brief, section 8):

    Qualified lead   the lead became MQL     time: Latest MQL Date   value: Expected Annual Value
    Closed deal      the opportunity is won  time: Last Stage Change value: Amount

Inputs, both CSV from `sf data query --result-format csv` (export_for_upload.ps1):
    leads.csv  every lead that reached MQL, converted ones included
    deals.csv  every won opportunity

A row is written only when all of these hold. Otherwise it is skipped and the
reason is printed:
    - Ad User Data Consent is ticked
    - there is a click ID (GCLID, GBRAID or WBRAID) or an email
    - the conversion did not happen before the click
    - it is inside the upload window counted from the click to today:
      63 days when the row carries a hashed email, 90 days with a click ID only

The click is dated from the lead's Created Date, or from Latest Form Fill Date
when Form Fill Count is above 1. A won deal takes the click date of the lead it
was converted from.

    python pipelines/offline_conversions/build_upload.py leads.csv deals.csv upload.csv

Not confirmed: the exact column names Google Data Manager wants. These follow
the older "Conversions from clicks" template. Times are written in UTC (+0000).
"""

import csv
import hashlib
import sys
from datetime import datetime, timezone

COLUMNS = [
    "Google Click ID", "GBRAID", "WBRAID", "Email", "Conversion Name", "Conversion Time",
    "Conversion Value", "Conversion Currency", "Order ID",
    "Ad User Data Consent", "Ad Personalization Consent",
]
EMAIL_WINDOW_DAYS = 63
CLICK_ONLY_WINDOW_DAYS = 90
CURRENCY = "USD"


def hash_email(email):
    """Trim, lower case, SHA-256. Google matches on the hash, never the address."""
    return hashlib.sha256(email.strip().lower().encode("utf-8")).hexdigest()


def parse_time(text):
    """Salesforce writes 2026-11-29T17:05:41.000+0000. Returns an aware datetime, or None."""
    text = (text or "").strip()
    if not text:
        return None
    for pattern in ("%Y-%m-%dT%H:%M:%S.%f%z", "%Y-%m-%dT%H:%M:%S%z"):
        try:
            return datetime.strptime(text, pattern)
        except ValueError:
            pass
    raise ValueError(f"not a Salesforce date and time: {text!r}")


def google_time(moment):
    return moment.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M:%S+0000")


def ticked(value):
    return str(value).strip().lower() == "true"


def click_time(lead):
    """Created Date, or Latest Form Fill Date when the form was sent more than once."""
    count = (lead.get("Form_Fill_Count__c") or "").strip()
    if count and float(count) > 1 and lead.get("Latest_Form_Fill_Date__c"):
        return parse_time(lead["Latest_Form_Fill_Date__c"])
    return parse_time(lead["CreatedDate"])


def make_row(name, record, when, value, clicked, today):
    """Returns (row, None) or (None, reason it was skipped)."""
    if not ticked(record.get("Ad_User_Data_Consent__c")):
        return None, "no ad user data consent"
    gclid = (record.get("GCLID__c") or "").strip()
    gbraid = (record.get("GBRAID__c") or "").strip()
    wbraid = (record.get("WBRAID__c") or "").strip()
    email = (record.get("Email") or record.get("Lead_Email__c") or "").strip()
    if not (gclid or gbraid or wbraid or email):
        return None, "no click ID and no email"
    if when is None:
        return None, "no conversion time"
    if when < clicked:
        return None, "conversion happened before the click"
    window = EMAIL_WINDOW_DAYS if email else CLICK_ONLY_WINDOW_DAYS
    if (today - clicked).days > window:
        return None, f"click is more than {window} days old"
    row = {
        "Google Click ID": gclid,
        "GBRAID": gbraid,
        "WBRAID": wbraid,
        "Email": hash_email(email) if email else "",
        "Conversion Name": name,
        "Conversion Time": google_time(when),
        "Conversion Value": f"{float(value or 0):.2f}",
        "Conversion Currency": CURRENCY,
        "Order ID": record["Id"],
        "Ad User Data Consent": "GRANTED",
        "Ad Personalization Consent": "GRANTED" if ticked(record.get("Ad_Personalization_Consent__c")) else "DENIED",
    }
    return row, None


def build(leads, deals, today):
    """Returns (rows, skipped) where skipped is a list of (record id, kind, reason)."""
    rows, skipped = [], []
    lead_by_opportunity = {}
    for lead in leads:
        clicked = click_time(lead)
        if lead.get("ConvertedOpportunityId"):
            lead_by_opportunity[lead["ConvertedOpportunityId"]] = (lead, clicked)
        row, why = make_row("Qualified lead", lead, parse_time(lead.get("Latest_MQL_Date__c")),
                            lead.get("Expected_Annual_Value__c"), clicked, today)
        rows.append(row) if row else skipped.append((lead["Id"], "Qualified lead", why))
    for deal in deals:
        if deal["Id"] not in lead_by_opportunity:
            skipped.append((deal["Id"], "Closed deal", "no converted lead found for this deal"))
            continue
        lead, clicked = lead_by_opportunity[deal["Id"]]
        row, why = make_row("Closed deal", deal, parse_time(deal.get("LastStageChangeDate")),
                            deal.get("Amount"), clicked, today)
        rows.append(row) if row else skipped.append((deal["Id"], "Closed deal", why))
    return rows, skipped


def read(path):
    with open(path, newline="", encoding="utf-8-sig") as handle:
        return list(csv.DictReader(handle))


def main(argv):
    if len(argv) != 3:
        sys.exit("Usage: build_upload.py leads.csv deals.csv upload.csv")
    rows, skipped = build(read(argv[0]), read(argv[1]), datetime.now(timezone.utc))
    with open(argv[2], "w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=COLUMNS)
        writer.writeheader()
        writer.writerows(rows)
    for record_id, kind, why in skipped:
        print(f"skipped {kind} {record_id}: {why}")
    names = [r["Conversion Name"] for r in rows]
    print(f"wrote {len(rows)} rows ({names.count('Qualified lead')} qualified lead, "
          f"{names.count('Closed deal')} closed deal), skipped {len(skipped)}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
