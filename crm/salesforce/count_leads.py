"""Part S: count leads by Lifecycle Stage and Lead Source, straight from the data.

The report "Leads by stage and source" should show the same grid. Run this,
then put the two side by side. Every cell should match.

Counts every lead, converted ones too, the same as a Leads report with
"All time" and no other filters.

With --segment it checks the second report instead, "Lead to opportunity
conversion by segment": leads, converted leads and the share converted, per
Segment.

    python crm/salesforce/count_leads.py
    python crm/salesforce/count_leads.py --segment
    python crm/salesforce/count_leads.py --opps

With --opps it checks the third report, "Opportunities and amount by UTM source
and campaign": deals and summed Amount per UTM Source and UTM Campaign.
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


def conversion(rows):
    """Turn GROUP BY Segment, IsConverted rows into lines of segment, leads, converted, percent."""
    seen = {}
    for row in rows:
        seg = row.get("Segment__c") or BLANK
        total, won = seen.get(seg, (0, 0))
        seen[seg] = (total + row["expr0"], won + (row["expr0"] if row["IsConverted"] else 0))
    all_total = sum(t for t, _ in seen.values())
    all_won = sum(w for _, w in seen.values())
    lines = [["Segment", "Leads", "Converted", "Rate"]]
    for seg in sorted(seen):
        total, won = seen[seg]
        lines.append([seg, str(total), str(won), f"{100 * won / total:.1f}%"])
    lines.append(["Total", str(all_total), str(all_won), f"{100 * all_won / all_total:.1f}%" if all_total else "-"])
    widths = [max(len(line[i]) for line in lines) for i in range(4)]
    return "\n".join("  ".join(cell.ljust(w) for cell, w in zip(line, widths)) for line in lines)


def opportunities(rows):
    """Turn GROUP BY UTM source and campaign rows into lines of source, campaign, deals, amount."""
    lines = [["UTM Source", "UTM Campaign", "Deals", "Amount"]]
    deals = amount = 0
    for row in sorted(rows, key=lambda r: ((r.get("UTM_Source__c") or BLANK), (r.get("UTM_Campaign__c") or BLANK))):
        n, total = row["expr0"], row["expr1"] or 0
        deals, amount = deals + n, amount + total
        lines.append([row.get("UTM_Source__c") or BLANK, row.get("UTM_Campaign__c") or BLANK,
                      str(n), f"${total:,.0f}"])
    lines.append(["Total", "", str(deals), f"${amount:,.0f}"])
    widths = [max(len(line[i]) for line in lines) for i in range(4)]
    return "\n".join("  ".join(cell.ljust(w) for cell, w in zip(line, widths)) for line in lines)


def main(argv):
    org = argv[argv.index("--org") + 1] if "--org" in argv else DEFAULT_ORG
    if "--opps" in argv:
        rows = query("SELECT UTM_Source__c, UTM_Campaign__c, COUNT(Id), SUM(Amount) FROM Opportunity "
                     "GROUP BY UTM_Source__c, UTM_Campaign__c", org)
        print(opportunities(rows))
        return
    if "--segment" in argv:
        rows = query("SELECT Segment__c, IsConverted, COUNT(Id) FROM Lead "
                     "GROUP BY Segment__c, IsConverted", org)
        print(conversion(rows))
        return
    rows = query("SELECT Lifecycle_Stage__c, LeadSource, COUNT(Id) FROM Lead "
                 "GROUP BY Lifecycle_Stage__c, LeadSource", org)
    print(table(*grid(rows)))


if __name__ == "__main__":
    main(sys.argv[1:])
