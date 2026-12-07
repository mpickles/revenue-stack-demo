"""Tests for the BigQuery load script. A fake bq stands in for BigQuery.

    python -m unittest discover -s warehouse/load -p "test_*.py"
"""

import io
import json
import os
import stat
import sys
import tempfile
import unittest
from contextlib import redirect_stdout

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import load_raw  # noqa: E402

FAKE_BQ = r'''#!/usr/bin/env python3
import csv, gzip, json, os, sys
state = os.environ["FAKE_BQ_STATE"]
tables = json.load(open(state)) if os.path.exists(state) else {}
args = [a for a in sys.argv[1:] if not a.startswith("--project_id")]
cmd = args[0] if args[0] != "--location=US" else args[1]
if cmd == "load":
    files = [a for a in args if not a.startswith("--")]
    name, data = files[1], files[2]
    if data.endswith(".gz"):
        n = sum(1 for _ in gzip.open(data, "rt"))
    else:
        n = sum(1 for _ in csv.reader(open(data, newline=""))) - 1
    tables[name] = n - int(os.environ.get("FAKE_BQ_DROP", "0"))
    json.dump(tables, open(state, "w"))
    if os.environ.get("FAKE_BQ_REFUSE"):
        print("BigQuery error in load operation: the reason")
        sys.stderr.write("a library warning\n")
        sys.exit(1)
elif cmd == "show":
    print(json.dumps({"numRows": str(tables.get(args[-1], 0))}))
'''


class TestLoad(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = tempfile.mkdtemp()
        import make_data
        make_data.write(make_data.World(make_data.SEED).build(), cls.data)

    def fake_bq(self, drop=0):
        d = tempfile.mkdtemp()
        path = os.path.join(d, "bq")
        with open(path, "w") as fh:
            fh.write(FAKE_BQ)
        os.chmod(path, os.stat(path).st_mode | stat.S_IEXEC)
        os.environ["PATH"] = d + os.pathsep + os.environ["PATH"]
        os.environ["FAKE_BQ_STATE"] = os.path.join(d, "state.json")
        os.environ["FAKE_BQ_DROP"] = str(drop)

    def test_one_command_per_table_plus_the_dataset(self):
        cmds = load_raw.load_commands("bq", "p", "raw", self.data)
        self.assertEqual(len(cmds), 1 + 13)
        self.assertIn("--location=US", cmds[0])
        for c in cmds[1:]:
            self.assertIn("--replace", c)
            self.assertIn("--max_bad_records=0", c)
        events = [c for c in cmds if "raw.ga4__events" in c][0]
        self.assertIn("--source_format=NEWLINE_DELIMITED_JSON", events)

    def test_dry_run_prints_and_runs_nothing(self):
        with redirect_stdout(io.StringIO()) as out:
            self.assertEqual(load_raw.main(["--project", "p", "--data-dir", self.data, "--dry-run"]), 0)
        self.assertEqual(out.getvalue().count(" load "), 13)

    @unittest.skipIf(os.name == "nt", "the fake bq is a shell script")
    def test_load_and_row_check_pass(self):
        self.fake_bq()
        with redirect_stdout(io.StringIO()) as out:
            self.assertEqual(load_raw.main(["--project", "p", "--data-dir", self.data]), 0)
        self.assertIn("All 13 tables loaded", out.getvalue())

    @unittest.skipIf(os.name == "nt", "the fake bq is a shell script")
    def test_row_check_catches_a_short_table(self):
        self.fake_bq(drop=1)
        with redirect_stdout(io.StringIO()), self.assertRaises(SystemExit):
            load_raw.main(["--project", "p", "--data-dir", self.data])

    def test_old_data_version_is_rebuilt(self):
        import make_data
        d = tempfile.mkdtemp()
        make_data.write(make_data.World(make_data.SEED).build(), d)
        lead = os.path.join(d, "salesforce__lead.csv")
        for stamp in ("2\n", None):  # an older version, then a copy from before the stamp existed
            with open(lead, "w") as fh:
                fh.write("old\n")
            stamp_path = os.path.join(d, make_data.VERSION_FILE)
            if stamp is None:
                os.remove(stamp_path)
            else:
                with open(stamp_path, "w") as fh:
                    fh.write(stamp)
            with redirect_stdout(io.StringIO()) as out:
                load_raw.main(["--project", "p", "--data-dir", d, "--dry-run"])
            self.assertIn("older version", out.getvalue())
            self.assertEqual(load_raw.count_rows(lead), load_raw.count_rows(os.path.join(self.data, "salesforce__lead.csv")))
            self.assertEqual(make_data.saved_version(d), make_data.DATA_VERSION)

    def test_current_data_is_not_rebuilt(self):
        with redirect_stdout(io.StringIO()) as out:
            load_raw.main(["--project", "p", "--data-dir", self.data, "--dry-run"])
        self.assertNotIn("Making it", out.getvalue())

    @unittest.skipIf(os.name == "nt", "the fake bq is a shell script")
    def test_a_refusal_shows_the_reason_even_with_a_warning(self):
        self.fake_bq()
        os.environ["FAKE_BQ_REFUSE"] = "1"
        try:
            with redirect_stdout(io.StringIO()), self.assertRaises(SystemExit) as stop:
                load_raw.main(["--project", "p", "--data-dir", self.data])
        finally:
            del os.environ["FAKE_BQ_REFUSE"]
        self.assertIn("the reason", str(stop.exception))

    def test_counts_match_the_tables(self):
        import make_data
        t = make_data.World(make_data.SEED).build()
        for name, data, _ in load_raw.table_files(self.data):
            table = name.split("__", 1)[1]
            self.assertEqual(load_raw.count_rows(data), len(t[table]), name)


if __name__ == "__main__":
    unittest.main()
