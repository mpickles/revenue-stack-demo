"""Load (or reload) every raw table into BigQuery with one command.

Sandbox tables expire after 60 days. Run this again and everything is back,
the same as before, because the data comes from a fixed seed.

    python warehouse/load/load_raw.py                      # uses your gcloud default project
    python warehouse/load/load_raw.py --project roadwren-warehouse
    python warehouse/load/load_raw.py --dry-run            # print the bq commands, run nothing

Needs the bq command (Google Cloud SDK), signed in with `gcloud auth login`.
Makes the data first if warehouse/data/ has none or holds an older data
version. Ends by checking that every
table in BigQuery has the same number of rows as its file.
"""

import argparse
import csv
import gzip
import json
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.normpath(os.path.join(HERE, "..", "data"))
sys.path.insert(0, os.path.join(HERE, "..", "generator"))
import make_data  # noqa: E402

LOCATION = "US"


def table_files(data_dir):
    """(table name, data file, schema file) for every table, in a fixed order."""
    out = []
    for table, source in make_data.SOURCES.items():
        name = f"{source}__{table}"
        ext = ".jsonl.gz" if table == "events" else ".csv"
        out.append((name, os.path.join(data_dir, name + ext), os.path.join(data_dir, name + ".schema.json")))
    return out


def count_rows(path):
    if path.endswith(".gz"):
        with gzip.open(path, "rt", encoding="utf-8") as fh:
            return sum(1 for _ in fh)
    with open(path, encoding="utf-8", newline="") as fh:
        return sum(1 for _ in csv.reader(fh)) - 1


def load_commands(bq, project, dataset, data_dir):
    cmds = [[bq, f"--project_id={project}", "mk", "--force", "--dataset",
             f"--location={LOCATION}", f"{project}:{dataset}"]]
    for name, data, schema in table_files(data_dir):
        fmt = ["--source_format=NEWLINE_DELIMITED_JSON"] if data.endswith(".gz") else \
            ["--source_format=CSV", "--skip_leading_rows=1", "--allow_quoted_newlines"]
        cmds.append([bq, f"--project_id={project}", f"--location={LOCATION}", "load", "--replace",
                     "--max_bad_records=0", *fmt, f"{dataset}.{name}", data, schema])
    return cmds


def default_project():
    gcloud = shutil.which("gcloud")
    if not gcloud:
        return None
    done = subprocess.run([gcloud, "config", "get-value", "project"], capture_output=True, text=True)
    value = done.stdout.strip()
    return value if done.returncode == 0 and value and value != "(unset)" else None


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--project", help="Google Cloud project id (default: your gcloud default project)")
    ap.add_argument("--dataset", default="raw")
    ap.add_argument("--data-dir", default=DATA)
    ap.add_argument("--dry-run", action="store_true", help="print the commands only")
    args = ap.parse_args(argv)

    bq = shutil.which("bq") or "bq"
    project = args.project or default_project()
    if not project:
        sys.exit("No project. Pass --project roadwren-warehouse, or run: gcloud config set project roadwren-warehouse")

    missing = [d for _, d, _ in table_files(args.data_dir) if not os.path.exists(d)]
    stale = make_data.saved_version(args.data_dir) != make_data.DATA_VERSION
    if missing or stale:
        print("No data yet. Making it (about 30 seconds)..." if missing else
              "The saved data is from an older version. Making it again (about 30 seconds)...")
        make_data.write(make_data.World(make_data.SEED).build(), args.data_dir)

    cmds = load_commands(bq, project, args.dataset, args.data_dir)
    if args.dry_run:
        for c in cmds:
            print(" ".join(c))
        return 0
    if not shutil.which("bq"):
        sys.exit("The bq command is not installed. Install the Google Cloud SDK, then run: gcloud auth login")

    for c in cmds:
        label = c[-3] if "load" in c else f"dataset {c[-1]}"
        print(f"... {label}")
        done = subprocess.run(c, capture_output=True, text=True)
        if done.returncode != 0:
            # bq prints its reason on stdout and library warnings on stderr. Show both.
            sys.exit(f"BigQuery refused {label}:\n{done.stdout}\n{done.stderr}")

    print("\nChecking row counts")
    bad = 0
    for name, data, _ in table_files(args.data_dir):
        done = subprocess.run([bq, f"--project_id={project}", "show", "--format=json", f"{args.dataset}.{name}"],
                              capture_output=True, text=True)
        loaded = int(json.loads(done.stdout).get("numRows", -1)) if done.returncode == 0 else -1
        expected = count_rows(data)
        ok = loaded == expected
        bad += not ok
        print(f"  {'ok  ' if ok else 'FAIL'} {args.dataset}.{name}: {loaded:,} rows (file has {expected:,})")
    if bad:
        sys.exit(f"{bad} table(s) do not match.")
    print(f"\nAll {len(make_data.SOURCES)} tables loaded into {project}.{args.dataset}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
