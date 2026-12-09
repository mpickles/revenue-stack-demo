"""Build the marts in BigQuery as plain views, then check them against the answer key.

    python warehouse/models/build.py             # make the views, in file order
    python warehouse/models/build.py --check     # make them, then check the figures
    python warehouse/models/build.py --dry-run   # print the SQL, run nothing

Each .sql file in this folder is one SELECT. The file name gives the order and
the view name: 02_dim_leads.sql becomes marts.dim_leads. No dbt: a view is the
whole model, and the checks below do the job of dbt's tests.
Needs the bq command (Google Cloud SDK), signed in, with the raw dataset loaded.
"""

import argparse
import csv
import io
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "grader"))

DATASET = "marts"
WON_RAW = "(SELECT SUM(Amount) FROM raw.salesforce__opportunity WHERE IsWon)"

# (what is checked, SQL that returns one number, the expected value or where the key holds it)
CHECKS = [
    ("Every lead row is kept in stg_leads",
     "SELECT COUNT(*) - (SELECT COUNT(*) FROM raw.salesforce__lead) FROM marts.stg_leads", 0),
    ("Extra rows per email (planted 1)",
     "SELECT COUNT(*) - COUNT(DISTINCT email) FROM marts.stg_leads", "planted.p01a"),
    ("Test leads (planted 10)", "SELECT COUNT(*) FROM marts.stg_leads WHERE lead_kind = 'test'", "planted.p10a"),
    ("Internal leads (planted 10)", "SELECT COUNT(*) FROM marts.stg_leads WHERE lead_kind = 'internal'", "planted.p10b"),
    ("Free email leads (planted 10)", "SELECT COUNT(*) FROM marts.stg_leads WHERE lead_kind = 'free'", "planted.p10c"),
    ("Direct leads that are AI search (planted 13)",
     "SELECT COUNT(*) FROM marts.stg_leads WHERE lead_source = 'Direct' AND is_tracked_ai", "planted.p13b"),
    ("Every person is counted once in dim_leads",
     "SELECT COUNT(*) - COUNT(DISTINCT email) FROM marts.dim_leads", 0),
    ("Every opportunity is kept once",
     "SELECT COUNT(*) - (SELECT COUNT(*) FROM raw.salesforce__opportunity) FROM marts.fct_opportunities", 0),
    ("Won revenue in fct_opportunities equals raw",
     f"SELECT SUM(amount) - {WON_RAW} FROM marts.fct_opportunities WHERE is_won", 0),
    ("Opportunities with no lead (planted 5)",
     "SELECT COUNT(*) FROM marts.fct_opportunities WHERE NOT has_lead", "planted.p05a"),
    ("Google spend removed by keeping the latest load (planted 8)",
     "SELECT (SELECT SUM(metrics_cost_micros) / 1000000 FROM raw.google_ads__campaign_stats)"
     " - SUM(spend) FROM marts.fct_ad_spend_daily WHERE platform = 'Google Ads'", "planted.p08c"),
    ("Google zero-spend days (planted 9)",
     "SELECT COUNT(*) FROM marts.fct_ad_spend_daily WHERE platform = 'Google Ads' AND spend = 0", "planted.p09a"),
    ("Microsoft zero-spend days (planted 9)",
     "SELECT COUNT(*) FROM marts.fct_ad_spend_daily WHERE platform = 'Microsoft Ads' AND spend = 0", "planted.p09b"),
    ("Google conversions (planted 12)",
     "SELECT SUM(conversions) FROM marts.fct_ad_spend_daily WHERE platform = 'Google Ads'", "planted.p12a"),
    ("Leads with a Google click ID (planted 12)",
     "SELECT COUNT(*) FROM marts.stg_leads WHERE gclid IS NOT NULL", "planted.p12b"),
    ("Won revenue in mart_funnel equals raw", f"SELECT SUM(won_revenue) - {WON_RAW} FROM marts.mart_funnel", 0),
    ("People in mart_funnel equal dim_leads",
     "SELECT SUM(leads) - (SELECT COUNT(*) FROM marts.dim_leads) FROM marts.mart_funnel", 0),
    ("AI search sessions", "SELECT COUNT(*) FROM marts.stg_ai_sessions", "ai_search.sessions"),
    ("AI search leads", "SELECT COUNT(*) FROM marts.stg_leads WHERE is_tracked_ai", "ai_search.leads"),
    ("AI search won deals",
     "SELECT COUNT(*) FROM marts.fct_opportunities WHERE is_won AND channel = 'AI Search' AND has_lead",
     "ai_search.won_deals"),
    ("AI search won revenue",
     "SELECT SUM(amount) FROM marts.fct_opportunities WHERE is_won AND channel = 'AI Search' AND has_lead",
     "ai_search.won_revenue"),
    ("Leads that said AI assistant (planted 14)",
     "SELECT COUNT(*) FROM marts.stg_leads WHERE heard_from = 'ai_assistant'", "self_reported.said_ai"),
    ("Said AI assistant and tracked as AI search",
     "SELECT COUNT(*) FROM marts.stg_leads WHERE heard_from = 'ai_assistant' AND is_tracked_ai", "self_reported.both"),
]
WEEKLY_SQL = ("SELECT engine, CAST(run_week AS STRING), visibility_score, share_of_voice, citation_share "
              "FROM marts.mart_ai_search ORDER BY 1, 2")


def models():
    """(view name, SELECT) for every model file, in file order."""
    out = []
    for name in sorted(f for f in os.listdir(HERE) if f.endswith(".sql")):
        with open(os.path.join(HERE, name), encoding="utf-8") as fh:
            out.append((name[3:-4], fh.read().strip()))
    return out


def view_sql(name, select):
    return f"CREATE OR REPLACE VIEW {DATASET}.{name} AS\n{select}"


def run(bq, sql):
    # The query goes in on stdin: on Windows bq is a .cmd file and cuts an argument at the first line break.
    done = subprocess.run([bq, "--quiet", "--format=csv", "query", "--nouse_legacy_sql", "--max_rows=100000"],
                          input=sql, capture_output=True, text=True, encoding="utf-8")
    if done.returncode != 0:
        sys.exit(f"BigQuery said:\n{done.stdout}\n{done.stderr}")
    return list(csv.reader(io.StringIO(done.stdout.lstrip("\r\n"), newline="")))[1:]


def expected(key, want):
    if not isinstance(want, str):
        return want
    section, name = want.split(".")
    value = key[section][name]
    return value["value"] if isinstance(value, dict) else value


def same(got, want):
    return abs(float(got or 0) - float(want)) < 0.011


def check(bq, key):
    failed = 0
    for what, sql, want in CHECKS:
        got = run(bq, sql)[0][0]
        good = same(got, expected(key, want))
        failed += not good
        print(f"{'PASS' if good else 'FAIL'}  {what}")
    fmt = lambda v: "" if v in (None, "") else f"{float(v):.4f}"  # noqa: E731
    got = [(r[0], r[1], fmt(r[2]), fmt(r[3]), fmt(r[4])) for r in run(bq, WEEKLY_SQL)]
    want = [(r[0], r[1], fmt(r[2]), fmt(r[3]), fmt(r[4])) for r in key["ai_search"]["weekly"]["rows"]]
    good = got == want
    failed += not good
    print(f"{'PASS' if good else 'FAIL'}  Weekly AI visibility, share of voice and citation share by engine")
    print("All checks pass" if not failed else f"{failed} checks failed")
    return failed


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--check", action="store_true", help="check the figures against the answer key after building")
    ap.add_argument("--dry-run", action="store_true", help="print the SQL, run nothing")
    args = ap.parse_args(argv)
    if args.dry_run:
        for name, select in models():
            print(view_sql(name, select) + ";\n")
        return 0
    bq = shutil.which("bq")
    if not bq:
        sys.exit("The bq command is not installed. Install the Google Cloud SDK first (warehouse/load/setup.md).")
    subprocess.run([bq, "mk", "--force", "--dataset", "--location=US", DATASET], check=True, capture_output=True)
    for name, select in models():
        run(bq, view_sql(name, select))
        print(f"Built {DATASET}.{name}")
    if args.check:
        import answer_key
        return 1 if check(bq, answer_key.load()) else 0
    return 0


if __name__ == "__main__":
    sys.exit(main())
