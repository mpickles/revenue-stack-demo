"""Part S: count leads by Lifecycle Stage and Lead Source, straight from the data.

The report "Leads by stage and source" should show the same grid. Run this,
then put the two side by side. Every cell should match.

Counts every lead, converted ones too, the same as a Leads report with
"All time" and one filter: Company is not "Roadwren Monitor", the broken form
monitor's test lead (automation/monitors/README.md), which the reports leave out.

With --segment it checks the second report instead, "Lead to opportunity
conversion by segment": leads, converted leads and the share converted, per
Segment.

    python crm/salesforce/count_leads.py
    python crm/salesforce/count_leads.py --segment
    python crm/salesforce/count_leads.py --opps
    python crm/salesforce/count_leads.py --won
    python crm/salesforce/count_leads.py --response

With --opps it checks the third report, "Opportunities and amount by UTM source
and campaign": deals and summed Amount per UTM Source and UTM Campaign.

With --won it checks "Won revenue by campaign": won deals and summed Amount per
Primary Campaign Source.

With --response it checks "MQL response by queue": leads at MQL per owner, and
the share with Response Overdue ticked.
    python crm/salesforce/count_leads.py --org roadwren-dev

Reads only. Standard library only. Uses the Salesforce CLI sign-in from Part O.
"""

import sys

from walk_leads import DEFAULT_ORG, query

BLANK = "(blank)"


# The reports filter out the monitor's test lead, so the counts do too.
NOT_MONITOR = "Company != 'Roadwren Monitor'"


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


def won(rows):
    """Lines of campaign, won deals, amount, from GROUP BY Campaign.Name rows."""
    lines = [["Campaign", "Won deals", "Amount"]]
    deals = amount = 0
    for row in sorted(rows, key=lambda r: r.get("Name") or BLANK):
        n, total = row["expr0"], row["expr1"] or 0
        deals, amount = deals + n, amount + total
        lines.append([row.get("Name") or BLANK, str(n), f"${total:,.0f}"])
    lines.append(["Total", str(deals), f"${amount:,.0f}"])
    widths = [max(len(line[i]) for line in lines) for i in range(3)]
    return "\n".join("  ".join(cell.ljust(w) for cell, w in zip(line, widths)) for line in lines)


def response(rows, names):
    """Lines of owner, MQL leads, overdue, share, from GROUP BY OwnerId, Response_Overdue__c rows."""
    seen = {}
    for row in rows:
        owner = names.get(row["OwnerId"], row["OwnerId"])
        total, late = seen.get(owner, (0, 0))
        seen[owner] = (total + row["expr0"], late + (row["expr0"] if row["Response_Overdue__c"] else 0))
    lines = [["Owner", "MQL leads", "Overdue", "Share"]]
    for owner in sorted(seen):
        total, late = seen[owner]
        lines.append([owner, str(total), str(late), f"{100 * late / total:.1f}%"])
    all_total = sum(t for t, _ in seen.values())
    all_late = sum(l for _, l in seen.values())
    lines.append(["Total", str(all_total), str(all_late), f"{100 * all_late / all_total:.1f}%" if all_total else "-"])
    widths = [max(len(line[i]) for line in lines) for i in range(4)]
    return "\n".join("  ".join(cell.ljust(w) for cell, w in zip(line, widths)) for line in lines)


def main(argv):
    org = argv[argv.index("--org") + 1] if "--org" in argv else DEFAULT_ORG
    if "--won" in argv:
        rows = query("SELECT Campaign.Name, COUNT(Id), SUM(Amount) FROM Opportunity "
                     "WHERE IsWon = true GROUP BY Campaign.Name", org)
        print(won(rows))
        return
    if "--response" in argv:
        rows = query("SELECT OwnerId, Response_Overdue__c, COUNT(Id) FROM Lead "
                     "WHERE Lifecycle_Stage__c = 'MQL' GROUP BY OwnerId, Response_Overdue__c", org)
        ids = "','".join({r["OwnerId"] for r in rows})
        names = {}
        if ids:
            for sobject in ("Group", "User"):
                for rec in query(f"SELECT Id, Name FROM {sobject} WHERE Id IN ('{ids}')", org):
                    names[rec["Id"]] = rec["Name"]
        print(response(rows, names))
        return
    if "--opps" in argv:
        rows = query("SELECT UTM_Source__c, UTM_Campaign__c, COUNT(Id), SUM(Amount) FROM Opportunity "
                     "GROUP BY UTM_Source__c, UTM_Campaign__c", org)
        print(opportunities(rows))
        return
    if "--segment" in argv:
        rows = query("SELECT Segment__c, IsConverted, COUNT(Id) FROM Lead "
                     f"WHERE {NOT_MONITOR} GROUP BY Segment__c, IsConverted", org)
        print(conversion(rows))
        return
    rows = query("SELECT Lifecycle_Stage__c, LeadSource, COUNT(Id) FROM Lead "
                 f"WHERE {NOT_MONITOR} GROUP BY Lifecycle_Stage__c, LeadSource", org)
    print(table(*grid(rows)))


if __name__ == "__main__":
    main(sys.argv[1:])
