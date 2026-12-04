"""Offline checks on the account match answer key and its grader. No Salesforce calls."""
import unittest

import account_match_test as amt


class Key(unittest.TestCase):
    def test_every_kind_and_the_known_limits_are_in_the_key(self):
        rows = amt.load_key()
        self.assertEqual({r["expect_match"] for r in rows}, {"Customer", "Open deal", "Known account", "No match", ""})
        whys = " ".join(r["why"] for r in rows)
        for case in ("won deal", "Free email", "Capitals", "subdomain"):
            self.assertIn(case, whys)
        names = {a[0] for a in amt.ACCOUNTS}
        for r in rows:
            if r["expect_account"]:
                self.assertIn(r["expect_account"], names, r["id"])
        self.assertTrue(all(r["email"].endswith(("example.com", "gmail.com")) for r in rows), "made-up addresses only")

    def test_grade_reads_account_owner_as_the_account_owner_name(self):
        row = {"expect_match": "Customer", "expect_account": "Match Test Customer", "expect_owner": "account owner", "expect_stage": "MQL"}
        lead = {"Account_Match__c": "Customer", "Matched_Account__r": {"Name": "Match Test Customer"}, "Owner": {"Name": "Dana Ruiz"}, "Lifecycle_Stage__c": "MQL"}
        self.assertEqual(amt.grade(row, lead, "Dana Ruiz"), [])
        self.assertEqual(amt.grade(row, lead, "Someone Else"), [("owner", "Someone Else", "Dana Ruiz")])

    def test_grade_treats_a_blank_match_as_blank(self):
        row = {"expect_match": "", "expect_account": "", "expect_owner": "Needs Review Queue", "expect_stage": "New"}
        lead = {"Account_Match__c": None, "Matched_Account__r": None, "Owner": {"Name": "Needs Review Queue"}, "Lifecycle_Stage__c": "New"}
        self.assertEqual(amt.grade(row, lead, "x"), [])


if __name__ == "__main__":
    unittest.main()
