"""Says pass or fail on a drill or a planted problem count. Never prints the answer.

    python warehouse/grader/grade.py q01                 # runs warehouse/drills/stage1/q01.sql in BigQuery
    python warehouse/grader/grade.py q01 --csv q01.csv   # grades a result saved from the BigQuery console
    python warehouse/grader/grade.py p04 57              # checks your count for planted problem 4

Columns are matched by position, not by name. Row order only counts when the
question asks for it. Numbers match to the cent. A blank and a NULL are the same.
Running a .sql file needs the bq command (Google Cloud SDK) signed in to your project.
"""

import argparse
import csv
import io
import json
import os
import re
import shutil
import subprocess
import sys
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import answer_key  # noqa: E402

DRILLS = os.path.join(HERE, "..", "drills")


def norm(value, kind):
    if value is None:
        return ""
    s = str(value).strip()
    if s.lower() in ("", "null", "none"):
        return ""
    if kind == "int":
        try:
            return str(int(round(float(s))))
        except ValueError:
            return s
    if kind in ("num", "num1", "num4"):
        try:
            return f"{float(s):.{ {'num1': 1, 'num4': 4}.get(kind, 2)}f}"
        except ValueError:
            return s
    if kind == "month":
        hit = re.match(r"(\d{4})-(\d{2})", s)
        return f"{hit.group(1)}-{hit.group(2)}" if hit else s
    return s


def compare(expected, rows):
    """Returns (passed, notes). Notes never show expected values."""
    cols = expected["columns"]
    kinds = [k for _, k in cols]
    notes = []
    if rows and len(rows[0]) != len(cols):
        return False, [f"Expected {len(cols)} columns ({', '.join(n for n, _ in cols)}), you have {len(rows[0])}."]
    want = [tuple(norm(v, k) for v, k in zip(r, kinds)) for r in expected["rows"]]
    got = [tuple(norm(v, k) for v, k in zip(r, kinds)) for r in rows]
    if len(got) != len(want):
        notes.append(f"Expected {len(want)} rows, you have {len(got)}.")
    for i, (name, kind) in enumerate(cols):
        if kind in ("int", "num", "num1", "num4") and got:
            try:
                g = sum(float(r[i] or 0) for r in got)
                w = sum(float(r[i] or 0) for r in want)
                if abs(g - w) > 0.011 * max(1, len(want)):
                    notes.append(f"The total of column {i + 1} ({name}) is {'too high' if g > w else 'too low'}.")
            except ValueError:
                notes.append(f"Column {i + 1} ({name}) should be a number.")
    if expected["ordered"]:
        passed = got == want
        if not passed and Counter(got) == Counter(want):
            notes.append("The right rows, in the wrong order.")
    else:
        passed = Counter(got) == Counter(want)
    if not passed:
        extra = list((Counter(got) - Counter(want)).elements())[:3]
        for r in extra:
            notes.append(f"This row of yours is not in the answer: {list(r)}")
    return passed, notes


def run_bigquery(sql):
    bq = shutil.which("bq")
    if not bq:
        sys.exit("The bq command is not installed. Install the Google Cloud SDK, or save the result as CSV and use --csv.")
    # The query goes in on stdin. On Windows bq is a .cmd file, and a query passed
    # as an argument is cut at the first line break and trips on > < | and &.
    # CSV, not JSON: bq writes JSON with the column names sorted A to Z, which
    # loses the order the query asked for. CSV keeps it.
    done = subprocess.run([bq, "--quiet", "--format=csv", "query", "--nouse_legacy_sql", "--max_rows=100000"],
                          input=sql, capture_output=True, text=True, encoding="utf-8")
    if done.returncode != 0:
        # bq prints its reason on stdout and library warnings on stderr. Show both.
        sys.exit(f"BigQuery said:\n{done.stdout}\n{done.stderr}")
    rows = list(csv.reader(io.StringIO(done.stdout.lstrip("\r\n"), newline="")))
    return rows[1:]


def read_csv(path):
    with open(path, newline="", encoding="utf-8-sig") as fh:
        rows = list(csv.reader(fh))
    return rows[1:]


def find_sql(qid):
    for stage in sorted(os.listdir(DRILLS)) if os.path.isdir(DRILLS) else []:
        path = os.path.join(DRILLS, stage, qid + ".sql")
        if os.path.exists(path):
            return path
    sys.exit(f"No {qid}.sql in warehouse/drills/. Save your query there first.")


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("id", help="q01 to q10, or p01a to p14c")
    ap.add_argument("value", nargs="?", help="your count, for a planted problem")
    ap.add_argument("--csv", help="a result saved from the BigQuery console")
    args = ap.parse_args(argv)
    key = answer_key.load()
    qid = args.id.lower()

    if qid.startswith("p"):
        item = key["planted"].get(qid)
        if item is None:
            sys.exit(f"No planted problem {qid}. Try one of: {', '.join(key['planted'])}")
        if args.value is None:
            sys.exit(f"{qid}: {item['what']}\nGive your count: grade.py {qid} 123")
        try:
            passed = abs(float(args.value) - float(item["value"])) < 0.011
        except ValueError:
            sys.exit("Your count should be a number.")
        print(f"{qid}: {'PASS' if passed else 'FAIL'}  ({item['what']})")
        if not passed:
            print("Not it: " + ("too high." if float(args.value) > float(item["value"]) else "too low."))
        return 0 if passed else 1

    expected = None
    for stage in ("stage1",):
        expected = key.get(stage, {}).get(qid) or expected
    if expected is None:
        sys.exit(f"No drill {qid}.")
    rows = read_csv(args.csv) if args.csv else run_bigquery(open(find_sql(qid), encoding="utf-8-sig").read())
    passed, notes = compare(expected, rows)
    print(f"{qid}: {'PASS' if passed else 'FAIL'}")
    for n in notes:
        print("  - " + n)
    return 0 if passed else 1


if __name__ == "__main__":
    sys.exit(main())
