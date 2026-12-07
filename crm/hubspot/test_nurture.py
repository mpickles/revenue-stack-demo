"""Offline tests for the nurture scripts. No HubSpot calls.

    python -m unittest discover -s crm/hubspot -p "test_*.py"
"""

import json
import unittest
from pathlib import Path

import create_properties
import grade_nurture as g
import run_nurture_test as r
from hubspot_api import parse_env, setting

INBOX = "me@example.org"
# The "Nurture re-entry due" segment, created Dec 3 (its rules: docs/hubspot-nurture.md).
RE_ENTRY_SEGMENT_ID = "67"


class KeyFile(unittest.TestCase):
    def setUp(self):
        self.rows = g.load_key(inbox=INBOX)

    def test_eleven_rows_unique_keys_and_emails(self):
        self.assertEqual(len(self.rows), 11)
        self.assertEqual(len({x["key"] for x in self.rows}), 11)
        self.assertEqual(len({x["email"] for x in self.rows}), 11)

    def test_inbox_replaces_placeholder(self):
        self.assertEqual(self.rows[0]["email"], INBOX)

    def test_statuses_are_real_options(self):
        allowed = {v for v, _ in create_properties.NURTURE_STATUSES} | {""}
        for row in self.rows:
            self.assertIn(row["expected_nurture_status"], allowed, row["key"])

    def test_status_list_matches_five_email_build(self):
        labels = [l for _, l in create_properties.NURTURE_STATUSES]
        for n in range(1, 6):
            self.assertIn(f"Email {n} sent", labels)
        values = [v for v, _ in create_properties.NURTURE_STATUSES]
        for gone in ("exited_grew", "exited_qualified", "exited_unsubscribed"):
            self.assertIn(gone, values)

    def test_exit_statuses_are_the_exited_options(self):
        exited = [v for v, _ in create_properties.NURTURE_STATUSES if v.startswith("exited_")]
        self.assertEqual(sorted(create_properties.EXIT_STATUSES), sorted(exited))

    def test_exit_date_is_a_date_in_the_nurture_group(self):
        prop = {p["name"]: p for p in create_properties.properties()}["nurture_exit_date"]
        self.assertEqual((prop["type"], prop["fieldType"]), ("date", "date"))
        self.assertEqual(prop["groupName"], create_properties.NURTURE_GROUP[0])
        self.assertEqual(prop["label"], "Nurture exit date")

    def test_entries_is_a_number_in_the_nurture_group(self):
        prop = {p["name"]: p for p in create_properties.properties()}["nurture_entries"]
        self.assertEqual((prop["type"], prop["fieldType"]), ("number", "number"))
        self.assertEqual(prop["groupName"], create_properties.NURTURE_GROUP[0])

    def test_stayers_finish_on_the_sunset(self):
        for row in self.rows:
            if row["action"] in ("none", "send_twice") and row["expected_nurture_status"]:
                self.assertEqual(row["expected_nurture_status"], "exited_sunset", row["key"])

    def test_one_re_entry_only_after_90_days(self):
        by_key = {x["key"]: x for x in self.rows}
        self.assertEqual(by_key["N03"]["expected_nurture_entries"], "2")
        self.assertEqual(by_key["N03"]["expected_nurture_status"], "exited_sunset")
        # N11 comes back early, stays out, then re-enters once the 90 days are up.
        self.assertEqual(by_key["N11"]["expected_nurture_entries"], "2")
        self.assertEqual(by_key["N11"]["expected_nurture_status"], "exited_sunset")
        self.assertGreater(r.BACKDATE_DAYS, create_properties.RE_ENTRY_DAYS)

    def test_entries_and_exit_date_follow_enrollment(self):
        for row in self.rows:
            if row["expected_nurture_status"]:
                self.assertIn(row["expected_nurture_entries"], ("1", "2"), row["key"])
                self.assertEqual(row["expected_exit_date"], "set", row["key"])
            else:
                self.assertEqual((row["expected_nurture_entries"], row["expected_exit_date"]), ("", "blank"), row["key"])

    def test_fleet_sizes_are_real_options(self):
        for row in self.rows:
            self.assertIn(row["fleet_size"], create_properties.FLEET_SIZES + [""], row["key"])

    def test_only_rows_under_20_enroll(self):
        for row in self.rows:
            if row["expected_nurture_status"]:
                self.assertEqual(row["fleet_size"], "1-19", row["key"])

    def test_monitor_company_never_enrolls(self):
        for row in self.rows:
            if row["company"] == "Roadwren Monitor":
                self.assertEqual(row["expected_nurture_status"], "")

    def test_no_real_monitor_address(self):
        self.assertNotIn("monitor@roadwren-monitor.example.com", [x["email"] for x in self.rows])


WORKFLOWS = Path(__file__).resolve().parent / "workflows"


def load_flow(name):
    return json.loads((WORKFLOWS / name).read_text(encoding="utf-8"))


def static_writes(flow, prop):
    """Values the workflow writes to prop with a fixed value, in action order."""
    return [a["fields"]["value"]["staticValue"] for a in flow["actions"]
            if a.get("fields", {}).get("property_name") == prop
            and a["fields"].get("value", {}).get("type") == "STATIC_VALUE"]


class ExportedWorkflow(unittest.TestCase):
    """The exported workflows are the truth: every status they write is an option, and
    every option is written by the nurture or the check-ins."""
    files = ["small-fleet-nurture.json", "small-fleet-check-ins.json"]

    def written(self):
        return {v for f in self.files for v in static_writes(load_flow(f), "nurture_status")}

    def test_every_written_status_is_an_option(self):
        known = {v for v, _ in create_properties.NURTURE_STATUSES}
        self.assertEqual(self.written() - known, set())

    def test_every_option_is_written(self):
        known = {v for v, _ in create_properties.NURTURE_STATUSES}
        self.assertEqual(known - self.written(), set())


class ExitDateWorkflow(unittest.TestCase):
    """The exported "Nurture exit date" workflow matches docs/hubspot-nurture.md."""
    path = Path(__file__).resolve().parent / "workflows" / "nurture-exit-date.json"

    def setUp(self):
        self.flow = json.loads(self.path.read_text(encoding="utf-8"))

    def test_on_and_re_enrolls(self):
        self.assertTrue(self.flow["isEnabled"])
        self.assertTrue(self.flow["enrollmentCriteria"]["shouldReEnroll"])

    def test_triggers_on_exactly_the_exit_statuses(self):
        values = set()
        for branch in self.flow["enrollmentCriteria"]["eventFilterBranches"]:
            for f in branch["filters"]:
                if f["property"] == "hs_name":
                    self.assertEqual(f["operation"]["value"], "nurture_status")
                if f["property"] == "hs_value":
                    values |= set(f["operation"]["values"])
        self.assertEqual(values, set(create_properties.EXIT_STATUSES))

    def test_one_action_stamps_the_date_of_the_step(self):
        actions = self.flow["actions"]
        self.assertEqual(len(actions), 1)
        fields = actions[0]["fields"]
        self.assertEqual(fields["property_name"], "nurture_exit_date")
        self.assertEqual(fields["value"]["timestampType"], "EXECUTION_TIME")


class CheckinsWorkflow(unittest.TestCase):
    """"Small fleet check-ins" matches docs/hubspot-nurture.md: starts on Email 5 sent,
    three gated resends of the fleet question, then the sunset exit."""

    def setUp(self):
        self.flow = load_flow("small-fleet-check-ins.json")
        self.nurture = load_flow("small-fleet-nurture.json")

    def test_on_and_runs_each_time(self):
        self.assertTrue(self.flow["isEnabled"])
        self.assertTrue(self.flow["enrollmentCriteria"]["shouldReEnroll"])

    def test_starts_when_email_5_is_sent(self):
        text = json.dumps(self.flow["enrollmentCriteria"])
        self.assertIn('"nurture_status"', text)
        self.assertIn('"Email 5 sent"', text)

    def test_resends_email_5_three_times(self):
        email_5 = [a["fields"]["content_id"] for a in self.nurture["actions"]
                   if a.get("actionTypeId") == "0-4"][-1]
        sends = [a["fields"]["content_id"] for a in self.flow["actions"] if a.get("actionTypeId") == "0-4"]
        self.assertEqual(sends, [email_5] * 3)

    def test_waits_reach_day_365(self):
        days = [int(a["fields"]["delta"]) / 1440 for a in self.flow["actions"]
                if a.get("actionTypeId") == "0-1"]
        self.assertEqual(days, [float(d) for d in create_properties.CHECKIN_WAITS])
        self.assertEqual(90 + sum(days), 365)

    def test_writes_each_check_in_then_sunset(self):
        writes = static_writes(self.flow, "nurture_status")
        main_line = [w for w in writes if w.startswith("checkin_") or w == "exited_sunset"]
        self.assertEqual(main_line, ["checkin_1_sent", "checkin_2_sent", "checkin_3_sent", "exited_sunset"])

    def test_every_gate_leads_to_the_three_exits(self):
        by_id = {a["actionId"]: a for a in self.flow["actions"]}
        want = {"Fleet grew": "exited_grew", "Stage changed": "exited_qualified",
                "Unsubscribed": "exited_unsubscribed"}
        gates = [a for a in self.flow["actions"] if a.get("type") == "CRITERIA_BRANCH"]
        self.assertEqual(len(gates), 3)
        for gate in gates:
            got = {b["branchName"]: by_id[b["connection"]["nextActionId"]]["fields"]["value"]["staticValue"]
                   for b in gate["branches"]}
            self.assertEqual(got, want, gate["actionId"])


class NurtureReEntry(unittest.TestCase):
    """The nurture lets a contact in once more, per docs/hubspot-nurture.md."""

    def setUp(self):
        self.flow = load_flow("small-fleet-nurture.json")
        self.trigger = json.dumps(self.flow["enrollmentCriteria"])

    def test_re_enrollment_on(self):
        self.assertTrue(self.flow["enrollmentCriteria"]["shouldReEnroll"])

    def test_counts_entries_by_one_right_after_enrolled(self):
        # The new builder's "Increase or decrease property value" action names the
        # property as "<object type>/<name>" in targetProperty.
        counts = [a for a in self.flow["actions"]
                  if a.get("fields", {}).get("targetProperty", "").endswith("/nurture_entries")]
        self.assertEqual(len(counts), 1)
        self.assertEqual(counts[0]["fields"]["numericValue"], "1")
        first = next(a for a in self.flow["actions"] if a["actionId"] == "1")
        self.assertEqual(first["connection"]["nextActionId"], counts[0]["actionId"])

    def test_first_entry_needs_no_entries_yet(self):
        first = self.flow["enrollmentCriteria"]["listFilterBranch"]["filterBranches"][0]
        entries = [f for f in first["filters"] if f.get("property") == "nurture_entries"]
        self.assertEqual([f["operation"]["operator"] for f in entries], ["IS_UNKNOWN"])

    def test_re_entry_is_the_segment_so_time_alone_can_let_a_contact_in(self):
        # A date filter in a trigger only re-enrolls when that property changes
        # (HubSpot docs). A segment's membership is rechecked as days pass, and
        # joining a segment re-enrolls. So the re-entry group is the segment alone.
        second = self.flow["enrollmentCriteria"]["listFilterBranch"]["filterBranches"][1]
        self.assertEqual([f["filterType"] for f in second["filters"]], ["IN_LIST"])
        self.assertEqual(second["filters"][0]["listId"], RE_ENTRY_SEGMENT_ID)

    def test_never_lets_unsubscribed_or_sunset_back(self):
        self.assertNotIn("exited_unsubscribed", create_properties.RE_ENTRY_STATUSES)
        self.assertNotIn("exited_sunset", create_properties.RE_ENTRY_STATUSES)


class FitScore(unittest.TestCase):
    def row(self, email, fleet, action="none"):
        return {"email": email, "fleet_size": fleet, "action": action}

    def test_business_email_small_fleet(self):
        self.assertEqual(g.expected_fit(self.row("a@b.example.com", "1-19")), 25)

    def test_free_email_gets_no_email_points(self):
        self.assertEqual(g.expected_fit(self.row("a@gmail.com", "1-19")), 5)

    def test_domain_match_is_exact(self):
        # A "contains" rule would call acme.com free email because it contains me.com.
        self.assertEqual(g.expected_fit(self.row("a@acme.com", "1-19")), 25)
        self.assertEqual(g.expected_fit(self.row("a@me.com", "1-19")), 5)

    def test_no_fleet_size(self):
        self.assertEqual(g.expected_fit(self.row("a@b.example.com", "")), 20)

    def test_grown_contact_is_scored_on_new_size(self):
        self.assertEqual(g.expected_fit(self.row("a@b.example.com", "1-19", "grow_after_email_1")), 70)

    def test_score_never_over_100(self):
        for fleet in create_properties.FLEET_SIZES:
            self.assertLessEqual(g.expected_fit(self.row("a@b.example.com", fleet)), 100)


class Grading(unittest.TestCase):
    row = {"key": "N01", "email": INBOX, "fleet_size": "1-19", "action": "none",
           "expected_nurture_status": "exited_sunset", "expected_salesforce_stage": "Nurture",
           "expected_nurture_entries": "1", "expected_exit_date": "set"}
    done = {"nurture_status": "exited_sunset", "lifecycle_stage__c": "Nurture",
            "nurture_entries": "1", "nurture_exit_date": "1764720000000"}

    def test_match(self):
        self.assertEqual(g.grade_row(self.row, dict(self.done, fit="25.0"), "fit"), [])

    def test_missing_contact(self):
        self.assertEqual(g.grade_row(self.row, None, "fit"), ["no contact found with this email"])

    def test_wrong_status_is_reported(self):
        misses = g.grade_row(self.row, dict(self.done, nurture_status="email_2_sent", fit="25"), "fit")
        self.assertEqual(len(misses), 1)
        self.assertIn("Nurture Status", misses[0])

    def test_wrong_entry_count_is_reported(self):
        misses = g.grade_row(self.row, dict(self.done, nurture_entries="2"), "")
        self.assertEqual(len(misses), 1)
        self.assertIn("Nurture entries", misses[0])

    def test_missing_exit_date_is_reported(self):
        misses = g.grade_row(self.row, dict(self.done, nurture_exit_date=None), "")
        self.assertEqual(len(misses), 1)
        self.assertIn("Nurture exit date", misses[0])

    def test_never_enrolled_blank_matches_none(self):
        row = dict(self.row, expected_nurture_status="", expected_nurture_entries="", expected_exit_date="blank")
        props = {"nurture_status": None, "lifecycle_stage__c": "Nurture"}
        self.assertEqual(g.grade_row(row, props, ""), [])

    def test_no_fit_property_skips_fit(self):
        self.assertEqual(g.grade_row(self.row, self.done, ""), [])


class Cues(unittest.TestCase):
    rows = g.load_key(inbox=INBOX)

    def email(self, key):
        return next(x["email"] for x in self.rows if x["key"] == key)

    def test_grow_fires_on_email_1(self):
        due = r.due_actions(self.rows, {self.email("N02"): "email_1_sent"}, set())
        self.assertEqual([x["key"] for x in due], ["N02"])

    def test_action_fires_once(self):
        due = r.due_actions(self.rows, {self.email("N02"): "email_1_sent"}, {"N02"})
        self.assertEqual(due, [])

    def test_unsubscribe_waits_for_email_2(self):
        self.assertEqual(r.due_actions(self.rows, {self.email("N04"): "email_1_sent"}, set()), [])
        due = r.due_actions(self.rows, {self.email("N04"): "email_2_sent"}, set())
        self.assertEqual([x["key"] for x in due], ["N04"])

    def test_finished_needs_every_row_at_its_final_status(self):
        enrolled = [x for x in self.rows if x["expected_nurture_status"]]
        returned = {x["key"] for x in self.rows if x["action"] in r.RETURNS}
        final = {x["email"]: x["expected_nurture_status"] for x in enrolled}
        self.assertTrue(r.finished(self.rows, final, returned))
        partway = dict(final, **{self.email("N03"): "exited_qualified"})
        self.assertFalse(r.finished(self.rows, partway, returned))

    def test_finished_waits_for_the_returns(self):
        final = {x["email"]: x["expected_nurture_status"] for x in self.rows if x["expected_nurture_status"]}
        self.assertFalse(r.finished(self.rows, final, {"N03"}))

    def test_return_waits_for_exit_and_exit_date(self):
        n03 = self.email("N03")
        self.assertEqual(r.due_returns(self.rows, {n03: {"status": "exited_qualified", "exit_date": ""}}, set()), [])
        self.assertEqual(r.due_returns(self.rows, {n03: {"status": "email_1_sent", "exit_date": "x"}}, set()), [])
        due = r.due_returns(self.rows, {n03: {"status": "exited_qualified", "exit_date": "1764720000000"}}, set())
        self.assertEqual([x["key"] for x in due], ["N03"])
        self.assertEqual(r.due_returns(self.rows, {n03: {"status": "exited_qualified", "exit_date": "x"}}, {"N03"}), [])

    def test_already_opted_out_reads_both_opt_outs(self):
        def hit(email, **props):
            return {"properties": dict(email=email, **props)}
        hits = [hit("a@x.example", hs_email_optout="true"),
                hit("b@x.example", **{"hs_email_optout_" + r.MARKETING_INFO_SUBSCRIPTION: "true"}),
                hit("c@x.example", hs_email_optout="false"),
                hit("d@x.example")]
        self.assertEqual(r.already_opted_out(hits), ["a@x.example", "b@x.example"])

    def test_search_reads_the_opt_outs(self):
        self.assertIn("hs_email_optout", r.OPTOUT_PROPS)
        self.assertIn("hs_email_optout_4275270528", r.OPTOUT_PROPS)

    def test_late_date_waits_for_the_hold(self):
        rows = [{"key": "N11", "action": "disqualify_then_return_early"},
                {"key": "N03", "action": "disqualify_then_return_late"}]
        self.assertEqual(r.due_late_dates(rows, {"N11": 100.0}, set(), 100.0 + r.HOLD_SECONDS - 1), [])
        due = r.due_late_dates(rows, {"N11": 100.0, "N03": 100.0}, set(), 100.0 + r.HOLD_SECONDS)
        self.assertEqual([x["key"] for x in due], ["N11"])
        self.assertEqual(r.due_late_dates(rows, {"N11": 100.0}, {"N11"}, 10_000.0), [])

    def test_stayed_out_means_exited_and_entered_once(self):
        self.assertTrue(r.stayed_out({"status": "exited_qualified", "entries": "1"}))
        self.assertFalse(r.stayed_out({"status": "enrolled", "entries": "2"}))
        self.assertFalse(r.stayed_out({}))

    def test_only_n03_is_backdated(self):
        self.assertTrue(r.RETURNS["disqualify_then_return_late"])
        self.assertFalse(r.RETURNS["disqualify_then_return_early"])

    def test_backdated_is_midnight_utc_100_days_before(self):
        from datetime import date
        self.assertEqual(r.backdated(date(2026, 12, 3)), "1787616000000")  # 2026-08-25 00:00 UTC

    def test_optout_is_marketing_information_only(self):
        body = r.optout_body("a@b.example.com")
        self.assertEqual(body, {"emailAddress": "a@b.example.com", "subscriptionId": "4275270528"})

    def test_optout_matches_the_gate_in_the_exported_workflow(self):
        flow = (Path(__file__).resolve().parent / "workflows" / "small-fleet-nurture.json").read_text(encoding="utf-8")
        self.assertIn("hs_email_optout_" + r.MARKETING_INFO_SUBSCRIPTION, flow)

    def test_disqualify_fires_on_email_1(self):
        for key in ("N03", "N11"):
            due = r.due_actions(self.rows, {self.email(key): "email_1_sent"}, set())
            self.assertEqual([x["key"] for x in due], [key])

    def test_every_cued_action_is_known(self):
        for row in self.rows:
            if row["action"] not in ("none", "send_twice"):
                self.assertIn(row["action"], r.CUES, row["key"])

    def test_planted_contacts_are_on_the_sync_list_and_carry_fleet_size(self):
        n02 = next(x for x in self.rows if x["key"] == "N02")
        props = r.contact_input(n02)["properties"]
        self.assertTrue(props["form_id"], "Lead form is what puts a contact on the Sync to Salesforce list")
        self.assertEqual(props["fleet_size__c"], "1-19")

    def test_salesforce_stages_are_real_stages(self):
        for row in self.rows:
            self.assertIn(row["expected_salesforce_stage"], ("New", "MQL", "Working", "SQL", "Nurture", "Disqualified"), row["key"])

    def test_enrolled_rows_start_as_nurture_in_salesforce(self):
        for row in self.rows:
            if row["expected_nurture_status"] in ("exited_sunset", "exited_unsubscribed"):
                self.assertEqual(row["expected_salesforce_stage"], "Nurture", row["key"])

    def test_customer_planted_with_stage_and_no_blank_fleet(self):
        n05 = next(x for x in self.rows if x["key"] == "N05")
        self.assertEqual(r.contact_input(n05)["properties"]["lifecyclestage"], "customer")
        n10 = next(x for x in self.rows if x["key"] == "N10")
        self.assertNotIn("fleet_size", r.contact_input(n10)["properties"])


class Properties(unittest.TestCase):
    def test_every_documented_property_is_created(self):
        doc = (Path(__file__).resolve().parents[2] / "docs" / "hubspot-properties.md").read_text(encoding="utf-8")
        custom = doc.split("## Custom: create these", 1)[1].split("\n\n", 2)[1]
        documented = {line.split("|")[1].strip() for line in custom.splitlines()
                      if line.startswith("|") and not line.startswith("|--") and "Internal name" not in line}
        made = {p["name"] for p in create_properties.properties()}
        self.assertEqual(documented - made, set())

    def test_fleet_options_exact(self):
        fleet = next(p for p in create_properties.properties() if p["name"] == "fleet_size")
        self.assertEqual([o["value"] for o in fleet["options"]], create_properties.FLEET_SIZES)


class Env(unittest.TestCase):
    def test_parse_env(self):
        self.assertEqual(parse_env("# x\nA=1\nB='two'\n\n"), {"A": "1", "B": "two"})

    def test_environment_wins(self):
        self.assertEqual(setting("A", {"A": "env"}, []), "env")


if __name__ == "__main__":
    unittest.main()
