"""Export the nurture workflows from HubSpot into the repo as JSON files.

Build 0. Reads "Small fleet nurture", "Lifecycle stage from Salesforce",
"Nurture exit date" and "Small fleet check-ins" through the workflows API (v4) and writes each to crm/hubspot/workflows/ as
sorted JSON, so a change made in HubSpot shows up as a diff in git. It only
reads. It changes nothing in HubSpot.

    python crm/hubspot/export_workflows.py           # write the files
    python crm/hubspot/export_workflows.py --list    # only list the workflows the key can see

Needs HUBSPOT_ADMIN_KEY with the automation scope. HubSpot has no read-only
workflow scope, so this key could also change workflows: keep it in .env.

Known HubSpot limit: the v4 API can hide a workflow that has "Edit record"
steps, or answer 403 for it, and both of these workflows set properties. If a
workflow is missing, the script says so and exits 1. Run --list to see what
the key can reach. Standard library only.
"""

import json
import re
import sys
from pathlib import Path

from hubspot_api import Client, HubSpotError, setting

HERE = Path(__file__).resolve().parent
OUT = HERE / "workflows"
WANTED = ["Small fleet nurture", "Lifecycle stage from Salesforce", "Nurture exit date",
          "Small fleet check-ins"]
# Fields that change on every save or read. Left out so the files only differ
# when the workflow itself changed.
VOLATILE = {"revisionId", "createdAt", "updatedAt", "lastUpdatedBy", "lastUpdatedByUserId"}


def slug(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def clean(value):
    """Drop volatile keys at every level, and put lists HubSpot returns in a
    random order (dataSources) into a fixed one. Keep everything else."""
    if isinstance(value, dict):
        out = {k: clean(v) for k, v in value.items() if k not in VOLATILE}
        if isinstance(out.get("dataSources"), list):
            out["dataSources"] = sorted(out["dataSources"], key=lambda d: json.dumps(d, sort_keys=True))
        return out
    if isinstance(value, list):
        return [clean(v) for v in value]
    return value


def write(path, text):
    """Always LF, so a run on Windows does not show every file as changed."""
    with open(path, "w", encoding="utf-8", newline="\n") as out:
        out.write(text)


def as_text(flow):
    return json.dumps(clean(flow), indent=2, sort_keys=True, ensure_ascii=False) + "\n"


def pick(flows, wanted):
    """Match listed flows to the wanted names, case-insensitive.

    Returns ({name: flow id}, [names not found]).
    """
    by_name = {}
    for flow in flows:
        by_name.setdefault((flow.get("name") or "").strip().lower(), flow["id"])
    found = {n: by_name[n.lower()] for n in wanted if n.lower() in by_name}
    return found, [n for n in wanted if n not in found]


def list_flows(client):
    flows, after = [], ""
    while True:
        page = client.get("/automation/v4/flows?limit=100" + (f"&after={after}" if after else ""))
        flows += page.get("results", [])
        after = page.get("paging", {}).get("next", {}).get("after", "")
        if not after:
            return flows


def main(argv):
    client = Client(setting("HUBSPOT_ADMIN_KEY"))
    flows = list_flows(client)
    if "--list" in argv:
        for flow in flows:
            print(f"{flow['id']}  {flow.get('name', '')}  ({'on' if flow.get('isEnabled') else 'off'})")
        print(f"{len(flows)} workflows visible to this key.")
        return 0

    found, missing = pick(flows, WANTED)
    OUT.mkdir(exist_ok=True)
    failed = list(missing)
    for name, flow_id in found.items():
        try:
            flow = client.get(f"/automation/v4/flows/{flow_id}")
        except HubSpotError as err:
            print(f"{name}: could not read, {err}")
            failed.append(name)
            continue
        path = OUT / f"{slug(name)}.json"
        write(path, as_text(flow))
        print(f"{name}: written to {path.relative_to(HERE.parent.parent)}")
    for name in missing:
        print(f"{name}: not in the list this key can see (see the note at the top of this file)")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
