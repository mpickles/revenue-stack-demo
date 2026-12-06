"""Tests for the crawl report and the crawlability check."""

import json
import unittest

from crawlability import check_page, schema_types, visible_text
from report import parse_rows, render, summarise, week_start


def field(bot, company, purpose, verdict, status, page):
    return json.dumps([bot, company, purpose, verdict, status, page])


# Sunday Dec 6 and Monday Dec 7, 2026: two different weeks.
DAY_ONE = [
    field("GPTBot", "OpenAI", "training", "verified", 200, "/"), "3",
    field("GPTBot", "OpenAI", "training", "verified", 200, "/pricing"), "1",
    field("ChatGPT-User", "OpenAI", "user_action", "verified", 200, "/pricing"), "2",
    field("ClaudeBot", "Anthropic", "training", "verified", 404, "/old-page"), "1",
    field("GPTBot", "OpenAI", "training", "unverified", 0, ""), "40",
    field("PerplexityBot", "Perplexity", "search", "unchecked", 0, ""), "2",
    "not json", "9",
]
DAY_TWO = [field("GPTBot", "OpenAI", "training", "verified", 200, "/"), "5"]
ROWS = parse_rows("2026-12-06", DAY_ONE) + parse_rows("2026-12-07", DAY_TWO)
KEY_PAGES = ["/", "/pricing", "/demo"]


class ReportTest(unittest.TestCase):
    def test_week_starts_on_monday(self):
        self.assertEqual(week_start("2026-12-06"), "2026-11-30")
        self.assertEqual(week_start("2026-12-07"), "2026-12-07")

    def test_a_field_that_does_not_parse_is_skipped(self):
        self.assertEqual(len(parse_rows("2026-12-06", DAY_ONE)), 6)

    def test_only_verified_rows_count_as_crawls(self):
        weekly = summarise(ROWS, KEY_PAGES)["weekly"]
        self.assertIn(("2026-11-30", "GPTBot", "training", 4), weekly)
        self.assertIn(("2026-12-07", "GPTBot", "training", 5), weekly)
        self.assertIn(("2026-11-30", "ChatGPT-User", "user_action", 2), weekly)
        self.assertFalse(any(bot == "PerplexityBot" for _, bot, _, _ in weekly))

    def test_unverified_and_unchecked_are_reported_apart(self):
        left_out = summarise(ROWS, KEY_PAGES)["left_out"]
        self.assertEqual(left_out, [("GPTBot", "unverified", 40), ("PerplexityBot", "unchecked", 2)])

    def test_top_pages_per_bot(self):
        top = summarise(ROWS, KEY_PAGES)["top_pages"]
        self.assertEqual(top["GPTBot"], [("/", 8), ("/pricing", 1)])

    def test_key_pages_no_bot_has_read(self):
        self.assertEqual(summarise(ROWS, KEY_PAGES)["unread_key_pages"], ["/demo"])

    def test_a_page_only_a_search_engine_read_is_still_unread_by_ai(self):
        rows = ROWS + parse_rows("2026-12-07", [field("Googlebot", "Google", "search", "verified", 200, "/demo"), "7"])
        summary = summarise(rows, KEY_PAGES)
        self.assertEqual(summary["unread_key_pages"], ["/demo"])
        self.assertIn(("2026-12-07", "Googlebot", "search", 7), summary["weekly"])
        self.assertEqual(summary["top_pages"]["Googlebot"], [("/demo", 7)])

    def test_a_signed_row_counts_as_a_crawl_and_as_a_page_read(self):
        rows = ROWS + parse_rows("2026-12-07", [field("ChatGPT-Agent", "OpenAI", "user_action", "signed", 200, "/demo"), "2"])
        summary = summarise(rows, KEY_PAGES)
        self.assertIn(("2026-12-07", "ChatGPT-Agent", "user_action", 2), summary["weekly"])
        self.assertEqual(summary["unread_key_pages"], [])

    def test_googles_agent_is_an_ai_reader_but_googlebot_is_not(self):
        agent = parse_rows("2026-12-07", [field("Google-Agent", "Google", "user_action", "verified", 200, "/demo"), "1"])
        self.assertEqual(summarise(ROWS + agent, KEY_PAGES)["unread_key_pages"], [])

    def test_the_report_says_its_counts_are_a_floor(self):
        self.assertIn("floor", render(summarise(ROWS, KEY_PAGES)))

    def test_a_404_is_not_a_page_read(self):
        summary = summarise(ROWS, KEY_PAGES + ["/old-page"])
        self.assertIn("/old-page", summary["unread_key_pages"])
        self.assertEqual(summary["not_found"], [("/old-page", 1)])

    def test_crawl_to_refer_ratio(self):
        ratios = summarise(ROWS, KEY_PAGES, {"OpenAI": 4})["crawl_to_refer"]
        self.assertEqual(ratios["OpenAI"], {"crawls": 11, "sessions": 4, "ratio": 2.8})

    def test_no_sessions_gives_no_ratio_not_zero(self):
        ratios = summarise(ROWS, KEY_PAGES, {"OpenAI": 4})["crawl_to_refer"]
        self.assertIsNone(ratios["Anthropic"]["ratio"])
        self.assertIsNone(summarise(ROWS, KEY_PAGES)["crawl_to_refer"])

    def test_render_says_when_there_is_nothing(self):
        text = render(summarise([], KEY_PAGES))
        self.assertIn("none yet", text)
        self.assertIn("not available", text)


GOOD = """<html><head><script type="application/ld+json">
{"@context":"https://schema.org","@graph":[{"@type":"Organization"},
{"@type":"FAQPage","mainEntity":[{"@type":"Question"}]}]}</script>
<style>.x{color:red}</style></head>
<body><h1>Know where every van is</h1><h2>How it works</h2>
<script>var hidden = "only in script";</script><p>Live map &amp; alerts.</p></body></html>"""


class CrawlabilityTest(unittest.TestCase):
    def test_a_good_page_passes(self):
        self.assertEqual(check_page(200, GOOD, ["Organization", "FAQPage"], ["Know where every van is"]), [])

    def test_a_page_that_is_not_200_fails(self):
        self.assertEqual(check_page(404, "", [], []), ["answered 404, not 200"])

    def test_missing_schema_and_text_are_named(self):
        problems = check_page(200, GOOD, ["Product"], ["free trial"])
        self.assertEqual(len(problems), 2)
        self.assertIn("Product", problems[0])
        self.assertIn("free trial", problems[1])

    def test_text_that_only_exists_inside_a_script_does_not_count(self):
        self.assertNotIn("only in script", visible_text(GOOD))
        self.assertEqual(len(check_page(200, GOOD, [], ["only in script"])), 1)

    def test_no_h1_or_two_h1_fails(self):
        self.assertEqual(len(check_page(200, "<p>x</p>", [], [])), 1)
        self.assertEqual(len(check_page(200, "<h1>a</h1><h1>b</h1>", [], [])), 1)

    def test_broken_schema_json_fails(self):
        html = '<h1>a</h1><script type="application/ld+json">{oops</script>'
        self.assertEqual(check_page(200, html, [], []), ["a schema block is not valid JSON"])

    def test_schema_types_are_found_at_any_depth(self):
        self.assertEqual(schema_types({"@graph": [{"@type": ["A", "B"], "x": {"@type": "C"}}]}), {"A", "B", "C"})


if __name__ == "__main__":
    unittest.main()
