"""The answer key: the right figure for every planted problem and drill.

Worked out in Python straight from the generator, never from SQL, so the SQL
is checked against something written a different way. The key is written to
warehouse/data/answer_key.json, which git ignores. The questions are public
(warehouse/drills/), the answers are not.

    python warehouse/grader/answer_key.py
"""

import json
import os
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone
from decimal import ROUND_HALF_UP, Decimal

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "generator"))
import make_data as m  # noqa: E402

KEY_PATH = os.path.join(HERE, "..", "data", "answer_key.json")
TEST_COMPANIES = {"test", "test co", "asdf", "roadwren qa"}


def round_up(x, places):
    """Round halves away from zero, the way BigQuery's ROUND does."""
    return float(Decimal(repr(x)).quantize(Decimal(1).scaleb(-places), rounding=ROUND_HALF_UP))


def norm_email(e):
    return (e or "").strip().lower()


def params(event):
    return {p["key"]: p["value"] for p in event["event_params"]}


def latest_loads(rows, keys):
    latest = {}
    for r in rows:
        k = tuple(r[c] for c in keys)
        if k not in latest or r["_loaded_at"] > latest[k]["_loaded_at"]:
            latest[k] = r
    return latest


def lead_kind(lead):
    """Planted 10. Test first, then internal, then free email."""
    email = norm_email(lead["Email"])
    if email.startswith(("test", "asdf")) or lead["Company"].strip().lower() in TEST_COMPANIES:
        return "test"
    if email.endswith("@" + m.INTERNAL_DOMAIN):
        return "internal"
    if email.split("@")[-1] in m.FREE_DOMAINS:
        return "free"
    return "business"


def planted(t):
    leads, opps, events = t["lead"], t["opportunity"], t["events"]
    out = {}

    def put(pid, value, what):
        out[pid] = {"value": value, "what": what}

    # 1
    by_email = Counter(norm_email(r["Email"]) for r in leads)
    put("p01a", sum(n - 1 for n in by_email.values() if n > 1),
        "Extra lead rows once email is lower-cased and trimmed (rows minus distinct emails)")
    people = defaultdict(set)
    for r in leads:
        people[(r["FirstName"], r["LastName"], r["Company"])].add(norm_email(r["Email"]))
    put("p01b", sum(1 for e in people.values() if len(e) > 1),
        "People (same first name, last name and company) with two or more different emails")

    # 2
    put("p02a", sum(1 for r in leads if not r["LeadSource"]), "Leads with no LeadSource")
    paid = set()
    for e in events:
        cts = e["collected_traffic_source"]
        p = params(e)
        if cts and cts["gclid"] and "ga_session_id" in p:
            paid.add((e["user_pseudo_id"], p["ga_session_id"]["int_value"]))
    no_gclid = {s["conversion_id"] for s in t["form_submissions"] if not s["gclid"]}
    lost = set()
    for e in events:
        if e["event_name"] != "generate_lead":
            continue
        p = params(e)
        if "ga_session_id" in p and (e["user_pseudo_id"], p["ga_session_id"]["int_value"]) in paid:
            sid = p["form_submission_id"]["string_value"]
            if sid in no_gclid:
                lost.add(sid)
    put("p02b", len(lost),
        "Form submissions whose GA4 session came from a Google Ads click (a gclid) but whose gclid field is blank")

    # 3
    channel = {c["Id"]: c["Type"] for c in t["campaign"]}
    per_lead = defaultdict(set)
    for mem in t["campaign_member"]:
        per_lead[mem["LeadId"]].add(channel[mem["CampaignId"]])
    put("p03", sum(1 for s in per_lead.values() if len(s) > 1),
        "Leads that are members of campaigns in two or more channels (campaign Type)")

    # 4
    per_acct = Counter(o["AccountId"] for o in opps)
    put("p04", sum(1 for n in per_acct.values() if n > 1), "Accounts with two or more opportunities")

    # 5
    from_leads = {r["ConvertedOpportunityId"] for r in leads if r["IsConverted"]}
    put("p05a", sum(1 for o in opps if o["Id"] not in from_leads),
        "Opportunities that no lead converted into")
    accounts = {a["Id"] for a in t["account"]}
    put("p05b", sum(1 for r in leads if r["IsConverted"] and r["ConvertedAccountId"] not in accounts),
        "Converted leads whose ConvertedAccountId is not in the account table")

    # 6
    order = {s: i for i, s in enumerate(m.STAGES)}
    hist = defaultdict(list)
    for h in sorted(t["opportunity_history"], key=lambda h: (h["OpportunityId"], h["CreatedDate"])):
        hist[h["OpportunityId"]].append(h["StageName"])
    back = lost_won = 0
    for stages in hist.values():
        seq = [order[s] for s in stages if s in order]
        if any(b < a for a, b in zip(seq, seq[1:])):
            back += 1
        if "Closed Lost" in stages and "Closed Won" in stages[stages.index("Closed Lost"):]:
            lost_won += 1
    put("p06a", back, "Opportunities that moved back to an earlier open stage at least once")
    put("p06b", lost_won, "Opportunities that were Closed Lost and later Closed Won")

    # 7
    off = 0
    for e in events:
        utc = datetime.fromtimestamp(e["event_timestamp"] / 1e6, timezone.utc).strftime("%Y%m%d")
        if utc != e["event_date"]:
            off += 1
    put("p07", off, "GA4 event rows whose event_date (Central time) is not the UTC date of event_timestamp")

    # 8
    g = t["campaign_stats"]
    ms = t["campaign_performance"]
    g_keys = Counter((r["campaign_id"], r["segments_date"]) for r in g)
    ms_keys = Counter((r["CampaignId"], r["TimePeriod"]) for r in ms)
    put("p08a", sum(1 for n in g_keys.values() if n > 1), "Google Ads campaign-days loaded more than once")
    put("p08b", sum(1 for n in ms_keys.values() if n > 1), "Microsoft Ads campaign-days loaded more than once")
    g_latest = latest_loads(g, ("campaign_id", "segments_date"))
    ms_latest = latest_loads(ms, ("CampaignId", "TimePeriod"))
    raw = sum(r["metrics_cost_micros"] for r in g) / 1e6
    fixed = sum(r["metrics_cost_micros"] for r in g_latest.values()) / 1e6
    put("p08c", round(raw - fixed, 2),
        "Google Ads spend in dollars, summing every row, minus spend keeping only the latest load per campaign-day")

    # 9
    put("p09a", sum(1 for r in g_latest.values() if r["metrics_cost_micros"] == 0),
        "Google Ads campaign-days (latest load) with zero spend")
    put("p09b", sum(1 for r in ms_latest.values() if float(r["Spend"]) == 0),
        "Microsoft Ads campaign-days (latest load) with zero spend")

    # 10
    kinds = Counter(lead_kind(r) for r in leads)
    put("p10a", kinds["test"], "Test leads: email starts with test or asdf, or company is Test, Test Co, asdf or Roadwren QA")
    put("p10b", kinds["internal"], "Internal leads: email ends with @roadwren.example (test leads excluded)")
    put("p10c", kinds["free"], "Free email leads: gmail.com, yahoo.com, hotmail.com, outlook.com (test leads excluded)")

    # 11
    put("p11a", sum(1 for e in events if "ga_session_id" not in params(e)),
        "GA4 event rows with no ga_session_id parameter")
    seen = Counter(json.dumps(e, sort_keys=True) for e in events)
    put("p11b", sum(n - 1 for n in seen.values() if n > 1),
        "Extra GA4 event rows that are exact copies of another row")

    # 12
    put("p12a", round(sum(r["metrics_conversions"] for r in g_latest.values()), 2),
        "Google Ads conversions, latest load per campaign-day, whole year")
    put("p12b", sum(1 for r in leads if r["GCLID__c"]), "Salesforce leads with a GCLID")

    # 13
    ai = set(m.AI_DOMAINS)
    put("p13a", sum(1 for c in t["contacts"]
                    if c["hs_analytics_source"] == "REFERRALS" and c["hs_analytics_source_data_1"] in ai),
        "HubSpot contacts with source REFERRALS whose source detail 1 is an AI engine domain")
    put("p13b", sum(1 for r in leads if r["LeadSource"] == "Direct" and r["UTM_Source__c"] in ai),
        "Salesforce leads with LeadSource Direct whose UTM_Source__c is an AI engine domain")
    put("p13c", len(ai_sessions(events)),
        "GA4 sessions (user_pseudo_id and ga_session_id) from AI search: a session_start whose page_referrer "
        "host or collected_traffic_source.manual_source is an AI engine domain")

    # 14
    said_ai = [r for r in leads if r["Heard_From__c"] == "ai_assistant"]
    put("p14a", sum(1 for r in leads if r["Heard_From__c"]),
        "Salesforce leads with an answer in Heard_From__c")
    put("p14b", len(said_ai), "Salesforce leads whose Heard_From__c is ai_assistant")
    put("p14c", sum(1 for r in said_ai if not tracked_ai(r)),
        "Leads that answered ai_assistant but are not tracked as AI search: LeadSource is not AI Search "
        "and UTM_Source__c is not an AI engine domain")
    return out


def tracked_ai(lead):
    """A lead tracking can tie to AI search, after the planted 13 fix."""
    return lead["LeadSource"] == "AI Search" or is_ai(lead["UTM_Source__c"].lower())


def host(url):
    return (url or "").split("://")[-1].split("/")[0].lower()


def is_ai(domain):
    return any(domain == d or domain.endswith("." + d) for d in m.AI_DOMAINS)


def ai_sessions(events):
    """Planted 13: AI search sessions, found by referrer or by utm_source."""
    out = {}
    for e in events:
        if e["event_name"] != "session_start":
            continue
        p = params(e)
        if "ga_session_id" not in p:
            continue
        ref = host((p.get("page_referrer") or {}).get("string_value"))
        src = ((e["collected_traffic_source"] or {}).get("manual_source") or "").lower()
        if is_ai(ref) or is_ai(src):
            out[(e["user_pseudo_id"], p["ga_session_id"]["int_value"])] = e["event_date"]
    return out


def ai_search(t):
    """What mart_ai_search and Stage 4 question 11 are checked against.

    A lead is AI search when its LeadSource is AI Search or its UTM_Source__c
    is an AI engine domain (planted 13). Weekly metrics are per engine, from
    runs with status ok only, never blended (docs/spec-ai-search.md).
    """
    leads = [r for r in t["lead"] if tracked_ai(r)]
    opp_ids = {r["ConvertedOpportunityId"] for r in leads if r["IsConverted"]}
    won = [o for o in t["opportunity"] if o["Id"] in opp_ids and o["IsWon"]]
    weeks = defaultdict(lambda: [0, 0, 0, 0, 0, 0])   # answers, named, rw mentions, mentions, rw cites, cites
    unreachable = set()
    for r in t["ai_citations"]:
        if r["status"] != "ok":
            unreachable.add((r["engine"], r["run_week"]))
            continue
        w = weeks[(r["engine"], r["run_week"])]
        brands = [b for b in r["brands_named"].split(";") if b]
        urls = [u for u in r["cited_urls"].split(";") if u]
        w[0] += 1
        w[1] += "Roadwren" in brands
        w[2] += brands.count("Roadwren")
        w[3] += len(brands)
        w[4] += sum(1 for u in urls if host(u) == "roadwren.example")
        w[5] += len(urls)
    rows = [(e, wk, round_up(w[1] / w[0], 4), round_up(w[2] / w[3], 4),
             round_up(w[4] / w[5], 4) if w[5] else None)
            for (e, wk), w in sorted(weeks.items())]
    return {
        "sessions": len(ai_sessions(t["events"])),
        "leads": len(leads),
        "won_deals": len(won),
        "won_revenue": round(sum(o["Amount"] for o in won), 2),
        "unreachable_runs": sorted([e, w] for e, w in unreachable),
        "weekly": table([("engine", "str"), ("run_week", "str"), ("visibility_score", "num4"),
                         ("share_of_voice", "num4"), ("citation_share", "num4")], rows),
    }


def self_reported(t):
    """What Stage 4 question 12 is checked against (planted 14).

    Every Salesforce lead is counted, test records included, the same as the
    planted counts. "Tracked" is LeadSource AI Search or an AI engine domain
    in UTM_Source__c.
    """
    leads = t["lead"]
    said = [r for r in leads if r["Heard_From__c"] == "ai_assistant"]
    tracked = [r for r in leads if tracked_ai(r)]
    both = sum(1 for r in said if tracked_ai(r))
    by_channel = Counter(r["LeadSource"] or "(none)" for r in said if not tracked_ai(r))
    return {
        "leads": len(leads),
        "answered": sum(1 for r in leads if r["Heard_From__c"]),
        "said_ai": len(said),
        "tracked_ai": len(tracked),
        "both": both,
        "said_only": len(said) - both,
        "tracked_only": len(tracked) - both,
        "said_only_by_lead_source": table([("lead_source", "str"), ("leads", "int")],
                                          sorted(by_channel.items())),
    }


def table(columns, rows, ordered=False):
    return {"columns": columns, "rows": [list(r) for r in rows], "ordered": ordered}


def stage1(t):
    leads, opps = t["lead"], t["opportunity"]
    users = {u["Id"]: u["Name"] for u in t["user"]}
    campaigns = {c["Id"]: c["Name"] for c in t["campaign"]}
    q = {}

    paid = sorted((r for r in leads if r["LeadSource"] == "Paid Search"),
                  key=lambda r: r["CreatedDate"], reverse=True)[:10]
    q["q01"] = table([("Id", "str"), ("Email", "str")], [(r["Id"], r["Email"]) for r in paid], ordered=True)

    q["q02"] = table([("lead_source", "str"), ("leads", "int")],
                     sorted(Counter(r["LeadSource"] for r in leads).items()))

    scores = defaultdict(list)
    for r in leads:
        scores[r["Lifecycle_Stage__c"]].append(r["Lead_Score__c"])
    q["q03"] = table([("stage", "str"), ("avg_score", "num1")],
                     [(k, round_up(sum(v) / len(v), 1)) for k, v in sorted(scores.items())])

    companies = Counter(r["Company"] for r in leads)
    q["q04"] = table([("company", "str"), ("leads", "int")],
                     sorted((c, n) for c, n in companies.items() if n > 1))

    months = Counter(r["CreatedDate"][:7] for r in leads)
    q["q05"] = table([("month", "month"), ("leads", "int")], sorted(months.items()))

    won = defaultdict(lambda: [0, 0.0])
    for o in opps:
        if o["IsWon"]:
            won[users[o["OwnerId"]]][0] += 1
            won[users[o["OwnerId"]]][1] += o["Amount"]
    q["q06"] = table([("rep", "str"), ("won_deals", "int"), ("won_revenue", "num")],
                     sorted((k, v[0], round(v[1], 2)) for k, v in won.items()))

    camp = defaultdict(lambda: [0, 0])
    for o in opps:
        if o["CampaignId"]:
            camp[campaigns[o["CampaignId"]]][0] += 1
            camp[campaigns[o["CampaignId"]]][1] += 1 if o["IsWon"] else 0
    q["q07"] = table([("campaign", "str"), ("opportunities", "int"), ("won", "int")],
                     sorted((k, v[0], v[1]) for k, v in camp.items()))

    accounts = {a["Id"] for a in t["account"]}
    q["q08"] = table([("leads", "int")],
                     [(sum(1 for r in leads if r["IsConverted"] and r["ConvertedAccountId"] not in accounts),)])

    bands = defaultdict(lambda: [0, 0.0])
    for o in opps:
        if o["IsWon"]:
            band = "small" if o["Amount"] < 10000 else "mid" if o["Amount"] < 50000 else "large"
            bands[band][0] += 1
            bands[band][1] += o["Amount"]
    q["q09"] = table([("band", "str"), ("deals", "int"), ("revenue", "num")],
                     sorted((k, v[0], round(v[1], 2)) for k, v in bands.items()))

    g_keys = Counter((r["campaign_id"], r["segments_date"]) for r in t["campaign_stats"])
    q["q10"] = table([("campaign_days", "int")], [(sum(1 for n in g_keys.values() if n > 1),)])
    return q


def build(seed=m.SEED, tables=None):
    t = tables or m.World(seed).build()
    return {"seed": seed, "data_version": m.DATA_VERSION, "planted": planted(t), "stage1": stage1(t),
            "ai_search": ai_search(t), "self_reported": self_reported(t)}


def load(path=KEY_PATH, seed=m.SEED):
    """Read the key, or build and save it the first time (about 20 seconds)."""
    if os.path.exists(path):
        with open(path) as fh:
            key = json.load(fh)
        if key.get("seed") == seed and key.get("data_version") == m.DATA_VERSION:
            return key
    key = build(seed)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as fh:
        json.dump(key, fh, indent=1)
    return key


if __name__ == "__main__":
    if os.path.exists(KEY_PATH):
        os.remove(KEY_PATH)
    load()
    print(f"Answer key written to {os.path.relpath(KEY_PATH)}")
