"""Tests for the warehouse data generator. Each comes from docs/spec-warehouse.md.

    python -m unittest discover -s warehouse/generator -p "test_*.py"
"""

import csv
import gzip
import hashlib
import json
import os
import tempfile
import unittest
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from statistics import correlation

import make_data as m


def digest(tables):
    h = hashlib.sha256()
    for name, rows in tables.items():
        h.update(name.encode())
        for r in rows:
            h.update(json.dumps(r, sort_keys=True, default=str).encode())
    return h.hexdigest()


def norm(email):
    return email.strip().lower()


class Base(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.world = m.World(m.SEED)
        cls.t = cls.world.build()
        cls.leads = cls.t["lead"]
        cls.opps = cls.t["opportunity"]


class TestGenerator(Base):
    def test_same_seed_same_data(self):
        self.assertEqual(digest(self.t), digest(m.World(m.SEED).build()))

    def test_other_seed_other_data(self):
        self.assertNotEqual(digest(self.t), digest(m.World(m.SEED + 1).build()))

    def test_every_table_in_the_spec(self):
        self.assertEqual(sorted(self.t), sorted([
            "campaign_stats", "campaign_performance", "events", "contacts", "form_submissions",
            "lead", "account", "opportunity", "opportunity_history", "campaign_member", "user",
            "campaign", "ai_citations"]))

    def test_sizes(self):
        ad_campaigns = {r["campaign_name"] for r in self.t["campaign_stats"]} | \
            {"ms_" + r["CampaignName"] for r in self.t["campaign_performance"]}
        self.assertEqual(len(ad_campaigns), 8)
        self.assertTrue(270_000 <= len(self.t["events"]) <= 330_000, len(self.t["events"]))
        self.assertTrue(8_000 <= len(self.leads) <= 10_000, len(self.leads))
        self.assertTrue(1_250 <= len(self.opps) <= 1_550, len(self.opps))
        reps = [u for u in self.t["user"] if u["Title"].startswith("Account Executive")]
        self.assertEqual(len(reps), 12)

    def test_dates_inside_the_year(self):
        for r in self.t["campaign_stats"]:
            self.assertTrue("2025-12-01" <= r["segments_date"] <= "2026-11-30")
        for r in self.t["campaign_performance"]:
            self.assertTrue("2025-12-01" <= r["TimePeriod"] <= "2026-11-30")
        for r in self.t["events"]:
            self.assertTrue("20251201" <= r["event_date"] <= "20261130")
        for r in self.leads + self.opps:
            self.assertTrue("2025-12-01" <= r["CreatedDate"][:10] <= "2026-12-01")

    def test_every_value_fits_its_schema_type(self):
        """BigQuery refuses a whole table when one value does not fit its column type."""
        import re
        fits = {"INTEGER": r"-?\d+", "FLOAT": r"-?\d+(\.\d+)?", "BOOLEAN": r"true|false",
                "DATE": r"\d{4}-\d\d-\d\d",
                "TIMESTAMP": r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z"}
        for table, rows in self.t.items():
            if table == "events":
                continue
            for col in m.schema_for(table, rows):
                pattern = fits.get(col["type"])
                if not pattern:
                    continue
                for r in rows:
                    v = m._cell(r[col["name"]])
                    if v == "":
                        continue
                    self.assertTrue(re.fullmatch(pattern, str(v)),
                                    f"{table}.{col['name']} is {col['type']} but holds {v!r}")

    def test_files_and_schemas_match(self):
        with tempfile.TemporaryDirectory() as out:
            written = m.write(self.t, out)
            self.assertEqual(len(written), len(self.t))
            for table, rows in self.t.items():
                name = f"{m.SOURCES[table]}__{table}"
                with open(os.path.join(out, name + ".schema.json")) as fh:
                    schema = json.load(fh)
                if table == "events":
                    with gzip.open(os.path.join(out, name + ".jsonl.gz"), "rt") as fh:
                        first = json.loads(fh.readline())
                    self.assertEqual([f["name"] for f in schema], list(first))
                else:
                    with open(os.path.join(out, name + ".csv"), newline="") as fh:
                        header = next(csv.reader(fh))
                    self.assertEqual([f["name"] for f in schema], header)

    def test_lead_ids_unique_and_keys_resolve(self):
        self.assertEqual(len({r["Id"] for r in self.leads}), len(self.leads))
        lead_ids = {r["Id"] for r in self.leads}
        campaign_ids = {c["Id"] for c in self.t["campaign"]}
        for mem in self.t["campaign_member"]:
            self.assertIn(mem["LeadId"], lead_ids)
            self.assertIn(mem["CampaignId"], campaign_ids)
        opp_ids = {o["Id"] for o in self.opps}
        for h in self.t["opportunity_history"]:
            self.assertIn(h["OpportunityId"], opp_ids)
        user_ids = {u["Id"] for u in self.t["user"]}
        for o in self.opps:
            self.assertIn(o["OwnerId"], user_ids)

    def test_no_opportunity_closes_before_it_was_created(self):
        for o in self.opps:
            if o["IsClosed"]:
                self.assertGreaterEqual(o["CloseDate"], o["CreatedDate"][:10])


class TestBriefRules(Base):
    def test_channel_rule(self):
        cases = [("cpc", "", "Paid Search"), ("PPC", "", "Paid Search"),
                 ("paid_social", "", "Paid Social"), ("email", "", "Email"),
                 ("referral", "", "Referral"), ("banner", "www.google.com", "Other"),
                 ("", "www.google.com", "Organic Search"), ("", "search.brave.com", "Organic Search"),
                 ("", "gemini.google.com", "AI Search"), ("", "chat.chatgpt.com", "AI Search"),
                 ("", "fleetopsforum.example.com", "Referral"), ("", "", "Direct"),
                 ("", "googleish.example.com", "Referral")]
        for medium, ref, want in cases:
            self.assertEqual(m.channel_for(medium, ref), want, (medium, ref))

    def test_segment_and_value_follow_fleet_size(self):
        for r in self.leads:
            if r["Fleet_Size__c"]:
                band = m.BAND[r["Fleet_Size__c"]]
                self.assertEqual(r["Segment__c"], band[3])
                self.assertEqual(r["Expected_Annual_Value__c"], band[4] or "")

    def test_web_lead_source_follows_its_utm(self):
        for r in self.leads:
            if r["Form_Fill_Count__c"]:
                self.assertEqual(r["LeadSource"], m.channel_for(r["UTM_Medium__c"], r["Referring_Domain__c"]))

    def test_conversion_only_from_sql(self):
        for r in self.leads:
            if r["IsConverted"]:
                self.assertEqual(r["Lifecycle_Stage__c"], "SQL")
                self.assertTrue(r["SQL_Date__c"])


class TestPlantedProblems(Base):
    """Each planted problem from the spec is in the data at least a few times."""

    def test_01_duplicate_leads(self):
        by_email = Counter(norm(r["Email"]) for r in self.leads)
        case_dupes = sum(n - 1 for n in by_email.values() if n > 1)
        self.assertGreater(case_dupes, 20)
        exact = Counter(r["Email"] for r in self.leads if r["Form_Fill_Count__c"])
        self.assertEqual(max(exact.values()), 1, "the site merges exact matches")
        people = defaultdict(set)
        for r in self.leads:
            people[(r["FirstName"], r["LastName"], r["Company"])].add(norm(r["Email"]))
        self.assertGreater(sum(1 for e in people.values() if len(e) > 1), 10)
        forms = defaultdict(set)
        for s in self.t["form_submissions"]:
            forms[(s["firstname"], s["lastname"], s["company"])].add(s["form_name"])
        self.assertGreater(sum(1 for f in forms.values() if len(f) > 1), 10)

    def test_02_no_source_and_lost_click_ids(self):
        self.assertGreater(sum(1 for r in self.leads if not r["LeadSource"]), 500)
        paid_sessions = {}
        for e in self.t["events"]:
            if e["collected_traffic_source"] and e["collected_traffic_source"]["gclid"]:
                params = {p["key"]: p["value"] for p in e["event_params"]}
                if "ga_session_id" in params:
                    paid_sessions[(e["user_pseudo_id"], params["ga_session_id"]["int_value"])] = True
        lost = 0
        for e in self.t["events"]:
            if e["event_name"] != "generate_lead" or not e["user_pseudo_id"]:
                continue
            params = {p["key"]: p["value"] for p in e["event_params"]}
            if "ga_session_id" not in params:
                continue
            sid = params["ga_session_id"]["int_value"]
            if (e["user_pseudo_id"], sid) in paid_sessions:
                sub = next(s for s in self.t["form_submissions"]
                           if s["conversion_id"] == params["form_submission_id"]["string_value"])
                if not sub["gclid"]:
                    lost += 1
        self.assertGreater(lost, 5)

    def test_03_one_lead_several_channels(self):
        channel = {c["Id"]: c["Type"] for c in self.t["campaign"]}
        per_lead = defaultdict(set)
        for mem in self.t["campaign_member"]:
            per_lead[mem["LeadId"]].add(channel[mem["CampaignId"]])
        self.assertGreater(sum(1 for s in per_lead.values() if len(s) > 1), 20)
        sessions = defaultdict(set)
        for e in self.t["events"]:
            if e["event_name"] == "session_start" and e["user_pseudo_id"]:
                cts = e["collected_traffic_source"]
                sessions[e["user_pseudo_id"]].add(cts["manual_medium"] if cts else "none")
        self.assertGreater(sum(1 for s in sessions.values() if len(s) > 1), 500)

    def test_04_accounts_with_several_opportunities(self):
        per_acct = Counter(o["AccountId"] for o in self.opps)
        self.assertGreater(sum(1 for n in per_acct.values() if n > 1), 40)

    def test_05_orphans(self):
        from_leads = {r["ConvertedOpportunityId"] for r in self.leads if r["IsConverted"]}
        self.assertGreater(sum(1 for o in self.opps if o["Id"] not in from_leads), 40)
        accounts = {a["Id"] for a in self.t["account"]}
        missing = [r for r in self.leads if r["IsConverted"] and r["ConvertedAccountId"] not in accounts]
        self.assertEqual(len(missing), 24)

    def test_06_stages_move_back_and_lost_then_won(self):
        order = {s: i for i, s in enumerate(m.STAGES)}
        hist = defaultdict(list)
        for h in self.t["opportunity_history"]:
            hist[h["OpportunityId"]].append(h["StageName"])
        back = lost_won = 0
        for stages in hist.values():
            open_stages = [order[s] for s in stages if s in order]
            if any(b < a for a, b in zip(open_stages, open_stages[1:])):
                back += 1
            if "Closed Lost" in stages and stages[-1] == "Closed Won":
                lost_won += 1
        self.assertGreater(back, 30)
        self.assertGreater(lost_won, 2)

    def test_07_three_time_zones(self):
        g = {r["customer_time_zone"] for r in self.t["campaign_stats"]}
        ms = {r["TimeZone"] for r in self.t["campaign_performance"]}
        self.assertEqual(g, {"America/New_York"})
        self.assertEqual(ms, {"PacificTimeUSCanadaTijuana"})
        self.assertTrue(all(r["CreatedDate"].endswith("Z") for r in self.leads))
        late = [e for e in self.t["events"]
                if e["event_date"] != datetime.fromtimestamp(e["event_timestamp"] / 1e6, timezone.utc).strftime("%Y%m%d")]
        self.assertGreater(len(late), 1000)

    def test_08_restated_days(self):
        for table, keys, cost in (("campaign_stats", ("campaign_id", "segments_date"), "metrics_cost_micros"),
                                  ("campaign_performance", ("CampaignId", "TimePeriod"), "Spend")):
            loads = defaultdict(list)
            for r in self.t[table]:
                loads[tuple(r[k] for k in keys)].append(r)
            twice = [v for v in loads.values() if len(v) > 1]
            self.assertGreater(len(twice), 0.9 * len(loads), table)
            changed = [v for v in twice if v[0][cost] != v[-1][cost]]
            self.assertGreater(len(changed), 100, table)

    def test_09_zero_spend_days(self):
        zero = [r for r in self.t["campaign_stats"] if r["metrics_cost_micros"] == 0]
        self.assertGreater(len(zero), 40)
        zero_ms = [r for r in self.t["campaign_performance"] if r["Spend"] == "0.00"]
        self.assertGreater(len(zero_ms), 20)

    def test_10_test_internal_and_free_email(self):
        emails = [norm(r["Email"]) for r in self.leads]
        self.assertGreater(sum(1 for e in emails if e.startswith(("test", "asdf"))), 5)
        self.assertGreater(sum(1 for e in emails if e.endswith("@" + m.INTERNAL_DOMAIN)), 5)
        self.assertGreater(sum(1 for e in emails if e.split("@")[1] in m.FREE_DOMAINS), 100)

    def test_11_events_without_session_and_duplicates(self):
        no_sid = sum(1 for e in self.t["events"]
                     if not any(p["key"] == "ga_session_id" for p in e["event_params"]))
        self.assertGreater(no_sid, 10_000)
        seen = Counter(json.dumps(e, sort_keys=True) for e in self.t["events"])
        self.assertGreater(sum(n - 1 for n in seen.values() if n > 1), 1000)

    def test_12_google_counts_more_than_the_crm(self):
        latest = {}
        for r in self.t["campaign_stats"]:
            key = (r["campaign_id"], r["segments_date"])
            if key not in latest or r["_loaded_at"] > latest[key]["_loaded_at"]:
                latest[key] = r
        conversions = sum(r["metrics_conversions"] for r in latest.values())
        crm = sum(1 for r in self.leads if r["GCLID__c"])
        self.assertGreater(conversions, crm * 1.1)



AI = set(m.AI_DOMAINS)


class TestAISearch(Base):
    """docs/spec-warehouse.md planted 13, and the AI answer check table."""

    def test_13_ai_search_hidden_as_referral_in_hubspot(self):
        hidden = [c for c in self.t["contacts"]
                  if c["hs_analytics_source"] == "REFERRALS" and c["hs_analytics_source_data_1"] in AI]
        self.assertGreater(len(hidden), 50)

    def test_13_ai_search_hidden_as_direct(self):
        direct = [r for r in self.leads if r["LeadSource"] == "Direct" and r["UTM_Source__c"] in AI]
        self.assertGreater(len(direct), 20)
        for r in direct:
            self.assertEqual(r["Referring_Domain__c"], "")
        # Salesforce's own rule still finds the AI visits that kept their referrer.
        self.assertGreater(sum(1 for r in self.leads if r["LeadSource"] == "AI Search"), 100)

    def test_13_ga4_keeps_the_source(self):
        found = 0
        for e in self.t["events"]:
            cts = e["collected_traffic_source"]
            if e["event_name"] == "session_start" and cts and cts["manual_source"] == "chatgpt.com":
                url = next(p["value"]["string_value"] for p in e["event_params"] if p["key"] == "page_location")
                self.assertIn("utm_source=chatgpt.com", url)
                self.assertNotIn("None", url)
                self.assertIsNone(cts["manual_medium"])
                found += 1
        self.assertGreater(found, 300)

    def test_citations_one_row_per_engine_week_question(self):
        rows = self.t["ai_citations"]
        keys = {(r["engine"], r["run_week"], r["question_id"]) for r in rows}
        self.assertEqual(len(keys), len(rows))
        self.assertEqual(len(rows), 3 * 52 * 20)
        self.assertEqual({r["engine"] for r in rows}, {"ChatGPT", "Perplexity", "Gemini"})
        self.assertEqual(len({r["question_id"] for r in rows}), 20)
        types = Counter(q for q, _ in m.AI_QUESTIONS)
        self.assertEqual(types, {"category": 8, "problem": 6, "comparison": 4, "price": 2})

    def test_unreachable_runs_are_logged_not_zero(self):
        down = {(r["engine"], r["run_week"]) for r in self.t["ai_citations"] if r["status"] == "unreachable"}
        self.assertEqual(down, {(e, d.isoformat()) for e, d in m.UNREACHABLE})
        for r in self.t["ai_citations"]:
            if r["status"] == "unreachable":
                self.assertEqual((r["answer_text"], r["brands_named"], r["cited_urls"]), ("", "", ""))

    def test_mentions_recompute_from_the_text(self):
        for r in self.t["ai_citations"]:
            if r["status"] != "ok":
                continue
            brands = r["brands_named"].split(";")
            self.assertEqual(len(brands), len(set(brands)))
            for b in brands:
                self.assertEqual(r["answer_text"].count(b), 1, (b, r["answer_text"]))
            self.assertEqual("Roadwren" in r["answer_text"], "Roadwren" in brands)
            for b in brands:
                self.assertTrue(b == "Roadwren" or b.startswith("Competitor "), b)
            for u in r["cited_urls"].split(";"):
                self.assertTrue(u == "" or ".example" in u, u)

    def test_visibility_grows_and_brings_ai_visits(self):
        named = defaultdict(list)
        for r in self.t["ai_citations"]:
            if r["status"] == "ok":
                named[r["run_week"]].append("Roadwren" in r["brands_named"].split(";"))
        weeks = sorted(named)
        vis = [sum(named[w]) / len(named[w]) for w in weeks]
        self.assertLess(sum(vis[:8]) / 8, sum(vis[-8:]) / 8)
        visits = Counter()
        for e in self.t["events"]:
            if e["event_name"] != "session_start":
                continue
            ref = next((p["value"]["string_value"] for p in e["event_params"] if p["key"] == "page_referrer"), "")
            cts = e["collected_traffic_source"] or {}
            if any(d in (ref or "") for d in AI) or cts.get("manual_source") in AI:
                d = datetime.strptime(e["event_date"], "%Y%m%d").date()
                visits[(d - timedelta(days=d.weekday())).isoformat()] += 1
        self.assertGreater(correlation(vis, [visits[w] for w in weeks]), 0.5)


class TestSelfReportedSource(Base):
    """docs/spec-warehouse.md planted 14: what the buyer says against what tracking recorded."""

    def test_14_only_the_listed_answers(self):
        allowed = set(m.HEARD_FROM) | {""}
        for r in self.t["form_submissions"]:
            self.assertIn(r["heard_from"], allowed)
        for r in self.leads:
            self.assertIn(r["Heard_From__c"], allowed)
        for c in self.t["contacts"]:
            self.assertIn(c["heard_from"], allowed)

    def test_14_only_the_demo_form_asks(self):
        subs = self.t["form_submissions"]
        forms = {r["form_name"] for r in subs if r["heard_from"]}
        self.assertEqual(forms, {"Demo request"})
        demo = [r for r in subs if r["form_name"] == "Demo request"]
        share = sum(1 for r in demo if r["heard_from"]) / len(demo)
        self.assertTrue(0.45 < share < 0.65, share)   # optional: about half leave it blank

    def test_14_more_say_ai_than_tracking_shows(self):
        said = [r for r in self.leads if r["Heard_From__c"] == "ai_assistant"]
        tracked = lambda r: r["LeadSource"] == "AI Search" or r["UTM_Source__c"] in AI
        hidden = [r for r in said if not tracked(r)]
        self.assertGreater(len(said), 150)
        self.assertGreater(len(hidden), len(said) / 2)
        by_source = Counter(r["LeadSource"] for r in hidden)
        for source in ("Direct", "Organic Search", "Paid Search"):
            self.assertGreater(by_source[source], 20, source)
        self.assertEqual(by_source.most_common(1)[0][0], "Direct")

    def test_14_the_answer_is_not_the_truth_either(self):
        # Some leads tracking ties to AI search gave another answer, or none.
        tracked = [r for r in self.leads if r["LeadSource"] == "AI Search" or r["UTM_Source__c"] in AI]
        self.assertGreater(sum(1 for r in tracked if r["Heard_From__c"] not in ("", "ai_assistant")), 0)
        self.assertGreater(sum(1 for r in tracked if r["Heard_From__c"] == ""), 0)

    def test_14_a_blank_answer_never_wipes_a_stored_one(self):
        answered = defaultdict(set)
        for r in self.t["form_submissions"]:
            if r["heard_from"]:
                answered[r["contact_id"]].add(r["heard_from"])
        for c in self.t["contacts"]:
            if c["hs_object_id"] in answered:
                self.assertIn(c["heard_from"], answered[c["hs_object_id"]])
            else:
                self.assertEqual(c["heard_from"], "")

    def test_14_schema_has_the_column(self):
        cols = [f["name"] for f in m.schema_for("lead", self.leads)]
        self.assertIn("Heard_From__c", cols)


if __name__ == "__main__":
    unittest.main()
