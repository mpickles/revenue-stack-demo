"""Offline tests for check_conflicts.py. No HubSpot calls.

    python -m unittest discover -s crm/hubspot -p "test_*.py"
"""

import unittest
from pathlib import Path

import check_conflicts as c


class Conflicts(unittest.TestCase):
    def test_same_values_are_no_conflict(self):
        self.assertEqual(c.conflicts({"gclid": "abc", "gclid__c": "abc"}), [])

    def test_one_side_blank_is_no_conflict(self):
        self.assertEqual(c.conflicts({"gclid": "abc", "gclid__c": ""}), [])
        self.assertEqual(c.conflicts({"gclid": None, "gclid__c": "abc"}), [])

    def test_click_id_difference_is_a_bug(self):
        self.assertEqual(c.conflicts({"gclid": "abc", "gclid__c": "xyz"}),
                         [("gclid", "abc", "xyz", False)])

    def test_fleet_size_difference_is_expected(self):
        self.assertEqual(c.conflicts({"fleet_size": "1-19", "fleet_size__c": "20-49"}),
                         [("fleet_size", "1-19", "20-49", True)])

    def test_true_false_case_does_not_count(self):
        self.assertEqual(c.conflicts({"ad_user_data_consent": "true", "ad_user_data_consent__c": "True"}), [])

    def test_every_salesforce_copy_is_a_synced_field(self):
        # The doc's source: docs/system-of-record.md. The pairs must name fields
        # the sync really maps, or the check compares against nothing.
        synced = {
            "fleet_size__c", "gclid__c", "gbraid__c", "wbraid__c", "msclkid__c", "li_fat_id__c",
            "utm_source__c", "utm_medium__c", "utm_campaign__c", "utm_term__c", "utm_content__c",
            "landing_page__c", "referring_domain__c", "ad_user_data_consent__c",
            "ad_personalization_consent__c",
        }
        self.assertEqual({sf for _, sf, _ in c.PAIRS}, synced)

    def test_every_site_property_exists(self):
        doc = (Path(__file__).resolve().parents[2] / "docs" / "hubspot-properties.md").read_text(encoding="utf-8")
        for site, _, _ in c.PAIRS:
            self.assertIn(f"| {site}", doc)


if __name__ == "__main__":
    unittest.main()
