import unittest

from count_leads import BLANK, grid, table


class GridTest(unittest.TestCase):
    ROWS = [
        {"Lifecycle_Stage__c": "MQL", "LeadSource": "Web", "expr0": 20},
        {"Lifecycle_Stage__c": "MQL", "LeadSource": "Paid Search", "expr0": 2},
        {"Lifecycle_Stage__c": "SQL", "LeadSource": None, "expr0": 1},
    ]

    def test_blanks_are_named(self):
        stages, sources, counts = grid(self.ROWS)
        self.assertIn(BLANK, sources)
        self.assertEqual(counts[("SQL", BLANK)], 1)

    def test_row_and_column_totals(self):
        out = table(*grid(self.ROWS)).splitlines()
        mql = next(line for line in out if line.startswith("MQL"))
        self.assertTrue(mql.rstrip().endswith("22"))
        self.assertTrue(out[-1].rstrip().endswith("23"))


if __name__ == "__main__":
    unittest.main()
