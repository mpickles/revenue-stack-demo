"""The model runner, without BigQuery: file order, view names, and what each check points at."""

import os
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "grader"))
import build  # noqa: E402


class ModelFiles(unittest.TestCase):
    def test_models_build_in_dependency_order(self):
        names = [n for n, _ in build.models()]
        self.assertEqual(names, ["stg_leads", "dim_leads", "fct_opportunities", "fct_ad_spend_daily",
                                 "mart_funnel", "mart_ai_search", "stg_ai_sessions"])
        seen = set()
        for name, select in build.models():
            for other in names:
                if f"marts.{other}" in select:
                    self.assertIn(other, seen, f"{name} reads marts.{other} before it is built")
            seen.add(name)

    def test_each_model_is_one_select_with_a_stated_grain(self):
        for name, select in build.models():
            self.assertTrue(select.startswith("--"), f"{name} has no comment saying what one row is")
            self.assertFalse(select.endswith(";"), f"{name} must be one statement with no closing semicolon")
            self.assertIn("one row per", select.lower().split("select")[0], name)

    def test_view_sql_wraps_the_select(self):
        self.assertEqual(build.view_sql("x", "SELECT 1"), "CREATE OR REPLACE VIEW marts.x AS\nSELECT 1")

    def test_no_model_uses_dashes_the_site_bans(self):
        for name, select in build.models():
            self.assertNotIn("—", select, name)
            self.assertNotIn("–", select, name)


class Checks(unittest.TestCase):
    def test_expected_reads_planted_and_plain_values(self):
        key = {"planted": {"p01a": {"value": 25}}, "ai_search": {"leads": 257}}
        self.assertEqual(build.expected(key, "planted.p01a"), 25)
        self.assertEqual(build.expected(key, "ai_search.leads"), 257)
        self.assertEqual(build.expected(key, 0), 0)

    def test_same_matches_to_the_cent(self):
        self.assertTrue(build.same("113240.53999", 113240.54))
        self.assertFalse(build.same("24", 25))
        self.assertTrue(build.same("", 0))

    def test_every_check_names_a_mart(self):
        for what, sql, _ in build.CHECKS:
            self.assertIn("marts.", sql, what)


if __name__ == "__main__":
    unittest.main()
