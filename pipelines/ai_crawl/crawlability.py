"""Crawlability check. Spec: docs/spec-ai-search.md, part 1, acceptance check 2.

AI crawlers rarely run JavaScript. They read the HTML the server sends and
nothing else. So this fetches each key page the same way, with no browser, and
checks that what a crawler needs is already in that HTML:
  - the page answers 200
  - exactly one main heading (h1)
  - the schema types the page should carry (JSON-LD), and each block parses
  - the text the page must say

Pages and what each must hold: key_pages.json.
Run:  python pipelines/ai_crawl/crawlability.py [--site http://localhost:3000]
Exit code 1 when any page fails.
"""

import argparse
import json
import re
import sys
import urllib.error
import urllib.request
from html import unescape
from pathlib import Path

HERE = Path(__file__).parent

JSON_LD = re.compile(r'<script[^>]*type="application/ld\+json"[^>]*>(.*?)</script>', re.S | re.I)
SCRIPT_OR_STYLE = re.compile(r"<(script|style)\b.*?</\1>", re.S | re.I)
TAG = re.compile(r"<[^>]+>")


def schema_types(node):
    """Every @type in a parsed JSON-LD block, at any depth."""
    found = set()
    if isinstance(node, dict):
        kind = node.get("@type")
        found.update(kind if isinstance(kind, list) else [kind] if kind else [])
        for value in node.values():
            found |= schema_types(value)
    elif isinstance(node, list):
        for item in node:
            found |= schema_types(item)
    return found


def visible_text(html):
    """The words a reader sees: scripts, styles and tags removed."""
    text = TAG.sub(" ", SCRIPT_OR_STYLE.sub(" ", html))
    return re.sub(r"\s+", " ", unescape(text)).strip()


def check_page(status, html, want_schema, want_text):
    """The list of problems with one page. Empty means it passes."""
    if status != 200:
        return [f"answered {status}, not 200"]
    problems = []
    h1 = len(re.findall(r"<h1\b", html, re.I))
    if h1 != 1:
        problems.append(f"{h1} main headings (h1), expected 1")
    types = set()
    for block in JSON_LD.findall(html):
        try:
            types |= schema_types(json.loads(block))
        except ValueError:
            problems.append("a schema block is not valid JSON")
    for kind in want_schema:
        if kind not in types:
            problems.append(f"schema type {kind} is not in the HTML")
    text = visible_text(html).lower()
    for phrase in want_text:
        if phrase.lower() not in text:
            problems.append(f'text not in the HTML: "{phrase}"')
    return problems


def fetch(url):
    request = urllib.request.Request(url, headers={"user-agent": "roadwren-crawlability-check"})
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            return response.status, response.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as error:
        return error.code, ""


def main(argv=None):
    config = json.loads((HERE / "key_pages.json").read_text())
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--site", default=config["site"])
    site = parser.parse_args(argv).site.rstrip("/")
    failed = 0
    for page in config["pages"]:
        status, html = fetch(site + page["path"])
        problems = check_page(status, html, page["schema"], page["text"])
        failed += bool(problems)
        print(f"{'FAIL' if problems else 'PASS'}  {page['path']}")
        for problem in problems:
            print(f"      {problem}")
    print(f"\n{len(config['pages']) - failed} of {len(config['pages'])} key pages pass")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
