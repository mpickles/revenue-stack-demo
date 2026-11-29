import unittest

from count_leads import BLANK, conversion, grid, opportunities, response, table, won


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


class OpportunitiesTest(unittest.TestCase):
    def test_amounts_and_blank_campaign(self):
        rows = [
            {"UTM_Source__c": "google", "UTM_Campaign__c": "brand", "expr0": 2, "expr1": 57000},
            {"UTM_Source__c": None, "UTM_Campaign__c": None, "expr0": 1, "expr1": None},
        ]
        out = opportunities(rows).splitlines()
        self.assertIn("$57,000", next(l for l in out if l.startswith("google")))
        self.assertTrue(next(l for l in out if l.startswith(BLANK)).rstrip().endswith("$0"))
        self.assertTrue(out[-1].rstrip().endswith("$57,000"))
        self.assertIn(" 3 ", out[-1])


class WonTest(unittest.TestCase):
    def test_totals(self):
        rows = [{"Name": "A", "expr0": 1, "expr1": 45600}, {"Name": "B", "expr0": 1, "expr1": 11400}]
        self.assertTrue(won(rows).splitlines()[-1].rstrip().endswith("$57,000"))


class ResponseTest(unittest.TestCase):
    def test_share_by_owner_name(self):
        rows = [
            {"OwnerId": "00G1", "Response_Overdue__c": True, "expr0": 1},
            {"OwnerId": "00G1", "Response_Overdue__c": False, "expr0": 3},
        ]
        out = response(rows, {"00G1": "Mid-market Queue"}).splitlines()
        self.assertIn("25.0%", next(l for l in out if l.startswith("Mid-market Queue")))


if __name__ == "__main__":
    unittest.main()
