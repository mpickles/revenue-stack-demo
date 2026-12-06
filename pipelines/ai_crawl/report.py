"""The AI crawl report. Spec: docs/spec-ai-search.md, part 1.

Reads the counters the site writes (site/lib/aiCrawlLog.ts) and prints:
  1. crawls per bot and purpose, per week
  2. the pages each bot reads most
  3. key pages no AI bot has read
  4. the crawl-to-refer ratio per company, when referral sessions are given
  5. what was left out: unverified and unchecked requests

Only proven rows count as crawls: "verified" (the IP was inside the ranges the
bot's company publishes) and "signed" (the request carried a valid signature).

Run:  python pipelines/ai_crawl/report.py [--referrals referrals.csv]
Needs KV_REST_API_URL and KV_REST_API_TOKEN in the environment (names in
.env.example). referrals.csv has two columns: company, sessions.
"""

import argparse
import csv
import datetime
import json
import os
import sys
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).parent
DAYS_KEY = "ai_crawl:days"

# Googlebot, Bingbot and Applebot are search engine crawlers whose indexes feed
# AI answers. They get their own lines, but a page only Googlebot has read
# still counts as "no AI bot has read it".
SEARCH_ENGINE_BOTS = {"Googlebot", "bingbot", "Applebot"}

# Proven callers. "signed" carries a valid signature from a known agent.
# "verified" came from an address on the company's published list.
COUNTED = {"signed", "verified"}


def week_start(day):
    """The Monday of the week a day falls in, as text."""
    date = datetime.date.fromisoformat(day)
    return (date - datetime.timedelta(days=date.weekday())).isoformat()


def parse_rows(day, fields):
    """One day's hash from the store, as a list of row dicts.

    The store gives a flat list: field, count, field, count. Each field is the
    JSON list the site wrote: bot, company, purpose, verdict, status, page.
    A field that does not parse is skipped, never guessed at.
    """
    rows = []
    for field, count in zip(fields[0::2], fields[1::2]):
        try:
            bot, company, purpose, verdict, status, page = json.loads(field)
            rows.append({
                "day": day, "bot": bot, "company": company, "purpose": purpose,
                "verdict": verdict, "status": int(status), "page": page, "count": int(count),
            })
        except (ValueError, TypeError):
            continue
    return rows


def summarise(rows, key_pages, referrals=None):
    """Everything the report prints, as plain data, so it can be tested."""
    verified = [r for r in rows if r["verdict"] in COUNTED]

    weekly = Counter()
    for r in verified:
        weekly[(week_start(r["day"]), r["bot"], r["purpose"])] += r["count"]

    # A page counts as read when the site answered 200. A 404 is a crawl of a
    # page that does not exist, so it is listed apart.
    by_bot = defaultdict(Counter)
    read_pages = set()
    not_found = Counter()
    for r in verified:
        if r["status"] == 404:
            not_found[r["page"]] += r["count"]
            continue
        by_bot[r["bot"]][r["page"]] += r["count"]
        if r["status"] == 200 and r["bot"] not in SEARCH_ENGINE_BOTS:
            read_pages.add(r["page"])

    crawls_by_company = Counter()
    for r in verified:
        crawls_by_company[r["company"]] += r["count"]

    # Crawl-to-refer: pages crawled for each visit the company's assistant
    # sent back. No sessions means the ratio has no value, not a value of 0.
    ratios = None
    if referrals is not None:
        ratios = {}
        for company, crawls in sorted(crawls_by_company.items()):
            sessions = referrals.get(company, 0)
            ratios[company] = {
                "crawls": crawls,
                "sessions": sessions,
                "ratio": round(crawls / sessions, 1) if sessions else None,
            }

    left_out = Counter()
    for r in rows:
        if r["verdict"] not in COUNTED:
            left_out[(r["bot"], r["verdict"])] += r["count"]

    return {
        "weekly": sorted((week, bot, purpose, n) for (week, bot, purpose), n in weekly.items()),
        "top_pages": {bot: pages.most_common(5) for bot, pages in sorted(by_bot.items())},
        "unread_key_pages": [p for p in key_pages if p not in read_pages],
        "not_found": not_found.most_common(10),
        "crawl_to_refer": ratios,
        "left_out": sorted((bot, verdict, n) for (bot, verdict), n in left_out.items()),
    }


def render(summary):
    out = ["AI crawl report (verified and signed crawls only)", ""]
    out.append("Crawls per week")
    if not summary["weekly"]:
        out.append("  none yet")
    for week, bot, purpose, n in summary["weekly"]:
        out.append(f"  {week}  {bot:<17} {purpose:<12} {n}")
    out += ["", "Pages each bot reads most"]
    for bot, pages in summary["top_pages"].items():
        out.append(f"  {bot}")
        out += [f"    {n:>5}  {page}" for page, n in pages]
    out += ["", "Key pages no AI bot has read"]
    out += [f"  {p}" for p in summary["unread_key_pages"]] or ["  none: every key page has been read"]
    if summary["not_found"]:
        out += ["", "Crawled, but the page does not exist (404)"]
        out += [f"  {n:>5}  {page}" for page, n in summary["not_found"]]
    out += ["", "Crawl-to-refer ratio (pages crawled per visit sent back)"]
    if summary["crawl_to_refer"] is None:
        out.append("  not available: no referral sessions given (--referrals)")
    else:
        for company, r in summary["crawl_to_refer"].items():
            ratio = f"{r['ratio']} to 1" if r["ratio"] is not None else "no visits sent back"
            out.append(f"  {company:<11} {r['crawls']} crawls, {r['sessions']} sessions: {ratio}")
    out += ["", "Left out of every number above"]
    out += [f"  {bot:<17} {verdict:<11} {n}" for bot, verdict, n in summary["left_out"]] or ["  nothing"]
    out.append("  unverified: used a bot's name from outside its published IP ranges")
    out.append("  unchecked:  the published IP list or keys could not be read, or none is published")
    out.append("  Not in this report at all: AI agents that drive a person's own browser.")
    out.append("  They send no bot name and no signature, so every count here is a floor.")
    return "\n".join(out)


def store_call(url, token, command):
    request = urllib.request.Request(
        url, data=json.dumps(command).encode(), method="POST",
        headers={"authorization": f"Bearer {token}", "content-type": "application/json"},
    )
    with urllib.request.urlopen(request, timeout=10) as response:
        return json.load(response)["result"]


def read_all_rows(url, token):
    rows = []
    for day in sorted(store_call(url, token, ["SMEMBERS", DAYS_KEY])):
        rows += parse_rows(day, store_call(url, token, ["HGETALL", f"ai_crawl:{day}"]))
    return rows


def read_referrals(path):
    with open(path, newline="") as handle:
        return {row["company"]: int(row["sessions"]) for row in csv.DictReader(handle)}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--referrals", help="CSV of AI referral sessions: company, sessions")
    args = parser.parse_args(argv)
    url = os.environ.get("KV_REST_API_URL") or os.environ.get("UPSTASH_REDIS_REST_URL")
    token = os.environ.get("KV_REST_API_TOKEN") or os.environ.get("UPSTASH_REDIS_REST_TOKEN")
    if not url or not token:
        print("Set KV_REST_API_URL and KV_REST_API_TOKEN first (names in .env.example).", file=sys.stderr)
        return 2
    key_pages = [p["path"] for p in json.loads((HERE / "key_pages.json").read_text())["pages"]]
    referrals = read_referrals(args.referrals) if args.referrals else None
    print(render(summarise(read_all_rows(url.rstrip("/"), token), key_pages, referrals)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
