"""Tests for the answer key and the grader.

    python -m unittest discover -s warehouse/grader -p "test_*.py"
"""

import csv
import io
import os
import sys
import tempfile
import unittest
from contextlib import redirect_stdout

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import answer_key  # noqa: E402
import grade  # noqa: E402


class TestCompare(unittest.TestCase):
    exp = {"columns": [("name", "str"), ("n", "int"), ("amt", "num")],
           "rows": [["a", 1, 10.5], ["b", 2, 20.0], ["", 3, 0]], "ordered": False}

    def test_any_order_passes(self):
        ok, _ = grade.compare(self.exp, [["b", "2", "20"], ["a", "1.0", "10.50"], [None, "3", "0.00"]])
        self.assertTrue(ok)

    def test_null_and_blank_match(self):
        ok, _ = grade.compare(self.exp, [["a", 1, 10.5], ["b", 2, 20], ["NULL", 3, 0]])
        self.assertTrue(ok)

    def test_wrong_number_fails_without_showing_answer(self):
        ok, notes = grade.compare(self.exp, [["a", 1, 10.5], ["b", 2, 25], ["", 3, 0]])
        self.assertFalse(ok)
        text = " ".join(notes)
        self.assertIn("too high", text)
        self.assertNotIn("20.00", text)

    def test_row_count(self):
        ok, notes = grade.compare(self.exp, [["a", 1, 10.5]])
        self.assertFalse(ok)
        self.assertIn("Expected 3 rows, you have 1.", notes)

    def test_column_count(self):
        ok, notes = grade.compare(self.exp, [["a", 1]])
        self.assertFalse(ok)
        self.assertIn("3 columns", notes[0])

    def test_order_counts_when_asked(self):
        exp = dict(self.exp, ordered=True)
        ok, notes = grade.compare(exp, [["b", 2, 20], ["a", 1, 10.5], ["", 3, 0]])
        self.assertFalse(ok)
        self.assertIn("The right rows, in the wrong order.", notes)

    def test_month_forms(self):
        exp = {"columns": [("m", "month"), ("n", "int")], "rows": [["2026-01", 5]], "ordered": False}
        for form in ("2026-01", "2026-01-01", "2026-01-01 00:00:00 UTC", "2026-01-01T00:00:00"):
            self.assertTrue(grade.compare(exp, [[form, 5]])[0], form)


class TestAnswerKey(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.key = answer_key.build()

    def test_every_planted_problem_has_a_count(self):
        ids = set(self.key["planted"])
        for n in range(1, 15):
            self.assertTrue(any(i.startswith(f"p{n:02d}") for i in ids), n)
        for item in self.key["planted"].values():
            self.assertGreater(item["value"], 0, item["what"])

    def test_known_counts(self):
        self.assertEqual(self.key["planted"]["p05b"]["value"], 24)
        self.assertEqual(self.key["stage1"]["q08"]["rows"], [[24]])
        self.assertEqual(self.key["stage1"]["q10"]["rows"][0][0], self.key["planted"]["p08a"]["value"])
        self.assertGreater(self.key["planted"]["p12a"]["value"], self.key["planted"]["p12b"]["value"])

    def test_self_reported_block(self):
        k, p = self.key["self_reported"], self.key["planted"]
        self.assertEqual(k["answered"], p["p14a"]["value"])
        self.assertEqual(k["said_ai"], p["p14b"]["value"])
        self.assertEqual(k["said_only"], p["p14c"]["value"])
        self.assertEqual(k["tracked_ai"], self.key["ai_search"]["leads"])
        self.assertEqual(k["both"] + k["said_only"], k["said_ai"])
        self.assertEqual(k["both"] + k["tracked_only"], k["tracked_ai"])
        self.assertEqual(sum(n for _, n in k["said_only_by_lead_source"]["rows"]), k["said_only"])
        self.assertGreater(k["said_ai"], k["tracked_ai"])   # tracking under-counts
        self.assertGreater(k["tracked_only"], 0)            # and the answer misses some too

    def test_ai_search_block(self):
        a = self.key["ai_search"]
        self.assertGreater(a["sessions"], self.key["planted"]["p13c"]["value"] - 1)
        self.assertGreater(a["leads"], self.key["planted"]["p13b"]["value"])
        self.assertGreater(a["won_deals"], 0)
        self.assertGreater(a["won_revenue"], 0)
        # 52 weeks x 3 engines, less the runs that could not reach an engine.
        self.assertEqual(len(a["weekly"]["rows"]), 52 * 3 - len(a["unreachable_runs"]))
        self.assertEqual(len(a["unreachable_runs"]), 2)
        for _, _, vis, sov, cite in a["weekly"]["rows"]:
            for x in (vis, sov, cite):
                self.assertTrue(x is None or 0 <= x <= 1)

    def test_four_decimal_numbers(self):
        q = {"columns": [("engine", "str"), ("share", "num4")], "rows": [["Gemini", 0.25]], "ordered": False}
        self.assertTrue(grade.compare(q, [["Gemini", "0.25000"]])[0])
        self.assertFalse(grade.compare(q, [["Gemini", "0.2501"]])[0])

    def test_ten_drills(self):
        self.assertEqual(sorted(self.key["stage1"]), [f"q{n:02d}" for n in range(1, 11)])
        for q in self.key["stage1"].values():
            self.assertTrue(q["rows"])

    def test_q01_is_ten_rows_in_order(self):
        q = self.key["stage1"]["q01"]
        self.assertEqual(len(q["rows"]), 10)
        self.assertTrue(q["ordered"])

    def test_csv_of_the_answer_passes_and_a_changed_one_fails(self):
        q = self.key["stage1"]["q06"]
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d, "q06.csv")
            with open(path, "w", newline="") as fh:
                w = csv.writer(fh)
                w.writerow([c for c, _ in q["columns"]])
                w.writerows(q["rows"])
            self.assertEqual(grade.compare(q, grade.read_csv(path))[0], True)
            rows = [list(r) for r in q["rows"]]
            rows[0][2] = rows[0][2] * 2
            self.assertFalse(grade.compare(q, rows)[0])

    def test_planted_grading(self):
        old = grade.answer_key.load
        try:
            grade.answer_key.load = lambda *a, **k: self.key
            right = str(self.key["planted"]["p04"]["value"])
            with redirect_stdout(io.StringIO()) as out:
                self.assertEqual(grade.main(["p04", right]), 0)
            self.assertIn("PASS", out.getvalue())
            with redirect_stdout(io.StringIO()) as out:
                self.assertEqual(grade.main(["p04", "1"]), 1)
            self.assertNotIn(right, out.getvalue().replace("p04", ""))
        finally:
            grade.answer_key.load = old


FAKE_BQ = r'''#!/usr/bin/env python3
import json, os, sys
sql = sys.stdin.read()
json.dump({"args": sys.argv[1:], "sql": sql}, open(os.environ["FAKE_BQ_SEEN"], "w"))
if "refuse" in sql:
    print("Error in query string: the reason")
    sys.stderr.write("a library warning\\n")
    sys.exit(1)
if "--format=csv" not in sys.argv:
    print(json.dumps([{"Id": "1", "Email": "a@b.example.com"}], sort_keys=True))  # what bq really does
else:
    print()
    print("Id,Email")
    print('1,a@b.example.com')
    print('2,"Smith, Jo"')
    print('3,')
'''


@unittest.skipIf(os.name == "nt", "the fake bq is a shell script")
class TestRunBigQuery(unittest.TestCase):
    def setUp(self):
        d = tempfile.mkdtemp()
        path = os.path.join(d, "bq")
        with open(path, "w") as fh:
            fh.write(FAKE_BQ)
        os.chmod(path, 0o755)
        self.old_path = os.environ["PATH"]
        os.environ["PATH"] = d + os.pathsep + self.old_path
        os.environ["FAKE_BQ_SEEN"] = self.seen = os.path.join(d, "seen.json")

    def tearDown(self):
        os.environ["PATH"] = self.old_path

    def test_the_whole_query_reaches_bq_on_stdin(self):
        import json
        sql = "SELECT Id, Email\nFROM raw.salesforce__lead\nWHERE Lead_Score__c > 5 AND Id < 'z'\n"
        # columns come back in the order the query asked for, not A to Z
        self.assertEqual(grade.run_bigquery(sql), [["1", "a@b.example.com"], ["2", "Smith, Jo"], ["3", ""]])
        seen = json.load(open(self.seen))
        self.assertEqual(seen["sql"], sql)
        self.assertNotIn(sql, seen["args"])

    def test_a_refusal_shows_the_reason_even_with_a_warning(self):
        with self.assertRaises(SystemExit) as stop:
            grade.run_bigquery("refuse")
        self.assertIn("the reason", str(stop.exception))


if __name__ == "__main__":
    unittest.main()
