import unittest

from count_leads import BLANK, conversion, grid, table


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


class ConversionTest(unittest.TestCase):
    def test_rate_per_segment_and_total(self):
        rows = [
            {"Segment__c": "Mid-Market", "IsConverted": False, "expr0": 9},
            {"Segment__c": "Mid-Market", "IsConverted": True, "expr0": 1},
            {"Segment__c": None, "IsConverted": False, "expr0": 2},
        ]
        out = conversion(rows).splitlines()
        self.assertIn("10.0%", next(l for l in out if l.startswith("Mid-Market")))
        self.assertTrue(next(l for l in out if l.startswith(BLANK)).rstrip().endswith("0.0%"))
        self.assertTrue(out[-1].rstrip().endswith("8.3%"))


if __name__ == "__main__":
    unittest.main()
