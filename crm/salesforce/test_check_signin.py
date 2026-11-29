"""Tests for the parts of check_signin.py that do not talk to Salesforce."""
import pathlib
import tempfile
import unittest

import check_signin


class ParseEnv(unittest.TestCase):
    def test_reads_names_and_values(self):
        text = "SALESFORCE_DOMAIN=https://x.my.salesforce.com\nSALESFORCE_CLIENT_ID=abc\n"
        self.assertEqual(
            check_signin.parse_env(text),
            {"SALESFORCE_DOMAIN": "https://x.my.salesforce.com", "SALESFORCE_CLIENT_ID": "abc"},
        )

    def test_skips_comments_blanks_and_strips_quotes(self):
        text = '# a comment\n\nSALESFORCE_CLIENT_SECRET="s=1"\nnot a setting\n'
        self.assertEqual(check_signin.parse_env(text), {"SALESFORCE_CLIENT_SECRET": "s=1"})


class LoadSettings(unittest.TestCase):
    def test_environment_wins_over_the_file(self):
        with tempfile.TemporaryDirectory() as folder:
            env_file = pathlib.Path(folder) / ".env"
            env_file.write_text("SALESFORCE_DOMAIN=from-file\nSALESFORCE_CLIENT_ID=id-from-file\n")
            settings = check_signin.load_settings({"SALESFORCE_DOMAIN": "from-env"}, [env_file])
        self.assertEqual(settings["SALESFORCE_DOMAIN"], "from-env")
        self.assertEqual(settings["SALESFORCE_CLIENT_ID"], "id-from-file")
        self.assertEqual(settings["SALESFORCE_CLIENT_SECRET"], "")

    def test_a_missing_file_is_not_an_error(self):
        settings = check_signin.load_settings({}, [pathlib.Path("no-such-folder") / ".env"])
        self.assertEqual(set(settings.values()), {""})


class Verdict(unittest.TestCase):
    def test_a_refusal_that_was_expected_passes(self):
        self.assertEqual(check_signin.verdict(should_work=False, worked=False), "PASS")

    def test_a_read_that_should_have_been_refused_fails(self):
        self.assertEqual(check_signin.verdict(should_work=False, worked=True), "FAIL")

    def test_a_read_that_should_work_and_did_passes(self):
        self.assertEqual(check_signin.verdict(should_work=True, worked=True), "PASS")


class ErrorCode(unittest.TestCase):
    def test_query_error(self):
        body = '[{"message":"No such column","errorCode":"INVALID_FIELD"}]'
        self.assertEqual(check_signin.error_code(body), "INVALID_FIELD")

    def test_sign_in_error(self):
        body = '{"error":"invalid_client","error_description":"bad secret"}'
        self.assertEqual(check_signin.error_code(body), "invalid_client")

    def test_a_reply_that_is_not_json(self):
        self.assertEqual(check_signin.error_code("<html>"), "unreadable reply")


class TheChecks(unittest.TestCase):
    def test_one_read_should_work_and_two_should_be_refused(self):
        self.assertEqual([should_work for _, _, should_work in check_signin.CHECKS], [True, False, False])

    def test_no_check_writes(self):
        for _, soql, _ in check_signin.CHECKS:
            self.assertTrue(soql.upper().startswith("SELECT "))


if __name__ == "__main__":
    unittest.main()
