"""Part S: count leads by Lifecycle Stage and Lead Source, straight from the data.

The report "Leads by stage and source" should show the same grid. Run this,
then put the two side by side. Every cell should match.

Counts every lead, converted ones too, the same as a Leads report with
"All time" and no other filters.

    python crm/salesforce/count_leads.py
    python crm/salesforce/count_leads.py --org roadwren-dev

Reads only. Standard library only. Uses the Salesforce CLI sign-in from Part O.
"""

import sys

from walk_leads import DEFAULT_ORG, query

BLANK = "(blank)"


def grid(rows):
    """Turn GROUP BY rows into (stages, sources, counts) with blanks named."""
    counts = {}
    for row in rows:
        stage = row.get("Lifecycle_Stage__c") or BLANK
        source = row.get("LeadSource") or BLANK
        counts[(stage, source)] = counts.get((stage, source), 0) + row["expr0"]
    stages = sorted({s for s, _ in counts})
    sources = sorted({s for _, s in counts})
    return stages, sources, counts


def table(stages, sources, counts):
    head = ["Lifecycle Stage", *sources, "Total"]
    lines = [head]
    for stage in stages:
        cells = [counts.get((stage, src), 0) for src in sources]
        lines.append([stage, *map(str, cells), str(sum(cells))])
    totals = [sum(counts.get((st, src), 0) for st in stages) for src in sources]
    lines.append(["Total", *map(str, totals), str(sum(totals))])
    widths = [max(len(line[i]) for line in lines) for i in range(len(head))]
    return "\n".join("  ".join(cell.ljust(w) for cell, w in zip(line, widths)) for line in lines)


def main(argv):
    org = argv[argv.index("--org") + 1] if "--org" in argv else DEFAULT_ORG
    rows = query("SELECT Lifecycle_Stage__c, LeadSource, COUNT(Id) FROM Lead "
                 "GROUP BY Lifecycle_Stage__c, LeadSource", org)
    print(table(*grid(rows)))


if __name__ == "__main__":
    main(sys.argv[1:])
