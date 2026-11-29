"""Tests for build_upload.py. Made-up records only, no Salesforce needed.

Run:  python -m unittest discover -s pipelines/offline_conversions
"""
import unittest
from datetime import datetime, timezone

from build_upload import build, hash_email

TODAY = datetime(2026, 11, 29, 20, 0, tzinfo=timezone.utc)


def lead(**over):
    base = {
        "Id": "00Q1", "Email": "Ava@Example.com", "GCLID__c": "G1", "GBRAID__c": "", "WBRAID__c": "",
        "CreatedDate": "2026-11-29T17:00:00.000+0000", "Latest_MQL_Date__c": "2026-11-29T17:00:01.000+0000",
        "Expected_Annual_Value__c": "45600", "Ad_User_Data_Consent__c": "true",
        "Ad_Personalization_Consent__c": "false", "Form_Fill_Count__c": "", "Latest_Form_Fill_Date__c": "",
        "ConvertedOpportunityId": "",
    }
    base.update(over)
    return base


class HashTests(unittest.TestCase):
    def test_trims_and_lower_cases_before_hashing(self):
        self.assertEqual(hash_email("  Ava@Example.com "), hash_email("ava@example.com"))
        self.assertEqual(len(hash_email("ava@example.com")), 64)


class BuildTests(unittest.TestCase):
    def test_a_qualified_lead_row(self):
        rows, skipped = build([lead()], [], TODAY)
        self.assertEqual(skipped, [])
        row = rows[0]
        self.assertEqual(row["Conversion Name"], "Qualified lead")
        self.assertEqual(row["Conversion Time"], "2026-11-29 17:00:01+0000")
        self.assertEqual(row["Conversion Value"], "45600.00")
        self.assertEqual(row["Email"], hash_email("ava@example.com"))
        self.assertEqual(row["Ad Personalization Consent"], "DENIED")

    def test_no_consent_is_never_written(self):
        rows, skipped = build([lead(Ad_User_Data_Consent__c="false")], [], TODAY)
        self.assertEqual(rows, [])
        self.assertEqual(skipped[0][2], "no ad user data consent")

    def test_conversion_before_a_repeat_click_is_not_written(self):
        rows, skipped = build([lead(Form_Fill_Count__c="2", Latest_Form_Fill_Date__c="2026-11-29T18:00:00.000+0000")], [], TODAY)
        self.assertEqual(skipped[0][2], "conversion happened before the click")

    def test_outside_the_window_is_not_written(self):
        rows, skipped = build([lead(CreatedDate="2026-09-01T00:00:00.000+0000",
                                    Latest_MQL_Date__c="2026-09-01T00:00:01.000+0000")], [], TODAY)
        self.assertEqual(skipped[0][2], "click is more than 63 days old")

    def test_a_won_deal_takes_its_lead_click_and_its_own_amount(self):
        deal = {"Id": "006X", "Lead_Email__c": "ava@example.com", "GCLID__c": "G1", "GBRAID__c": "", "WBRAID__c": "",
                "Amount": "45600", "LastStageChangeDate": "2026-11-29T19:00:00.000+0000",
                "Ad_User_Data_Consent__c": "true", "Ad_Personalization_Consent__c": "true"}
        rows, skipped = build([lead(ConvertedOpportunityId="006X")], [deal], TODAY)
        self.assertEqual([r["Conversion Name"] for r in rows], ["Qualified lead", "Closed deal"])
        self.assertEqual(rows[1]["Order ID"], "006X")


if __name__ == "__main__":
    unittest.main()
