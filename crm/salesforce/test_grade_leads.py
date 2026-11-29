"""Tests for grade_leads.py. No Salesforce needed: they feed it made-up replies.

Run:  python -m unittest crm/salesforce/test_grade_leads.py
"""

import unittest

from grade_leads import clean, grade_row

ROW = {
    "test_id": "T01",
    "email": "ava.lindqvist@northpost.example.com",
    "expected_result": "created",
    "expected_lifecycle_stage": "MQL",
    "expected_stage_reason": "",
    "expected_segment": "Mid-Market",
    "expected_annual_value": "45600",
    "expected_lead_source": "Paid Search",
    "expected_campaign": "brand_search",
    "expected_owner_queue": "Mid-market Queue",
}

RECORD = {
    "Email": "ava.lindqvist@northpost.example.com",
    "Lifecycle_Stage__c": "MQL",
    "Stage_Reason__c": None,
    "Segment__c": "Mid-Market",
    "Expected_Annual_Value__c": 45600.0,
    "LeadSource": "Paid Search",
    "Owner": {"Name": "Mid-market Queue"},
}


class CleanTests(unittest.TestCase):
    def test_empty_values_are_the_same(self):
        self.assertEqual(clean(None), "")
        self.assertEqual(clean("  "), "")

    def test_a_whole_number_loses_its_decimal(self):
        self.assertEqual(clean(45600.0), "45600")
        self.assertEqual(clean("45600"), "45600")

    def test_text_is_kept(self):
        self.assertEqual(clean(" Mid-Market "), "Mid-Market")


class GradeRowTests(unittest.TestCase):
    def test_a_matching_lead_has_no_misses(self):
        self.assertEqual(grade_row(ROW, RECORD, ["brand_search"]), [])

    def test_a_missing_lead_is_one_miss(self):
        self.assertEqual(grade_row(ROW, None, []), ["no lead found with this email"])

    def test_a_wrong_owner_is_reported(self):
        record = dict(RECORD, Owner={"Name": "Small Business Queue"})
        misses = grade_row(ROW, record, ["brand_search"])
        self.assertEqual(misses, ["Owner: key 'Mid-market Queue', Salesforce 'Small Business Queue'"])

    def test_a_wrong_value_is_reported(self):
        record = dict(RECORD, Expected_Annual_Value__c=11400.0)
        self.assertEqual(len(grade_row(ROW, record, ["brand_search"])), 1)

    def test_no_campaign_is_reported(self):
        misses = grade_row(ROW, RECORD, [])
        self.assertEqual(misses, ["Campaign: key 'brand_search', Salesforce 'none'"])

    def test_two_campaigns_is_reported(self):
        misses = grade_row(ROW, RECORD, ["brand_search", "Paid Search - Other"])
        self.assertEqual(len(misses), 1)

    def test_a_blank_expected_value_matches_an_empty_field(self):
        row = dict(ROW, expected_annual_value="")
        record = dict(RECORD, Expected_Annual_Value__c=None)
        self.assertEqual(grade_row(row, record, ["brand_search"]), [])

    def test_a_blank_expected_value_does_not_match_zero(self):
        row = dict(ROW, expected_annual_value="")
        record = dict(RECORD, Expected_Annual_Value__c=0.0)
        self.assertEqual(len(grade_row(row, record, ["brand_search"])), 1)


if __name__ == "__main__":
    unittest.main()
