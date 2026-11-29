"""Tests for check_upload.py, including the three planted bad rows from Part I.

Run:  python -m unittest discover -s pipelines/offline_conversions
"""
import unittest
from datetime import datetime, timezone

from build_upload import hash_email
from check_upload import check

NOW = datetime(2026, 11, 29, 20, 0, tzinfo=timezone.utc)
GOOD = {
    "Google Click ID": "G1", "GBRAID": "", "WBRAID": "", "Email": hash_email("ava@example.com"),
    "Conversion Name": "Qualified lead", "Conversion Time": "2026-11-29 17:00:01+0000",
    "Conversion Value": "45600.00", "Conversion Currency": "USD", "Order ID": "00Q1",
    "Ad User Data Consent": "GRANTED", "Ad Personalization Consent": "DENIED",
}


class CheckTests(unittest.TestCase):
    def test_a_good_row_passes(self):
        self.assertEqual(check([GOOD], NOW), [])

    def test_the_three_planted_bad_rows_are_all_refused(self):
        no_ids = dict(GOOD, **{"Google Click ID": "", "Email": "", "Order ID": "00Q2"})
        bad_time = dict(GOOD, **{"Conversion Time": "11/29/2026 5:00 PM", "Order ID": "00Q3"})
        too_old = dict(GOOD, **{"Conversion Time": "2026-07-01 12:00:00+0000", "Order ID": "00Q4"})
        refused = check([GOOD, no_ids, bad_time, too_old], NOW)
        self.assertEqual([n for n, _ in refused], [3, 4, 5])
        self.assertIn("no click ID and no email", refused[0][1])
        self.assertTrue(refused[1][1][0].startswith("bad time format"))
        self.assertIn("conversion is more than 90 days old", refused[2][1])

    def test_a_plain_email_is_refused(self):
        refused = check([dict(GOOD, Email="ava@example.com")], NOW)
        self.assertIn("email is not a SHA-256 hash", refused[0][1])

    def test_the_same_order_twice_is_refused(self):
        self.assertEqual(len(check([GOOD, dict(GOOD)], NOW)), 1)

    def test_a_future_time_is_refused(self):
        refused = check([dict(GOOD, **{"Conversion Time": "2026-12-25 00:00:00+0000"})], NOW)
        self.assertIn("conversion time is in the future", refused[0][1])


if __name__ == "__main__":
    unittest.main()
