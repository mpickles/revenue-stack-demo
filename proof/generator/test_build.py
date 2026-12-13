import hashlib
"""Tests for the proof site builder.

    python -m unittest discover -s proof/generator -p "test_*.py"
"""

import codecs
import html
import re
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import build  # noqa: E402

REPO = "https://github.com/mpickles/revenue-stack-demo"

SAMPLE = """# A sample build

Status: planned. Nothing here yet.

See [the decisions](../../docs/decisions.md), [the site folder](../../site) and [Google](https://google.com).

```mermaid
flowchart LR
  A --> B
```

| Check | Pass bar |
|---|---|
| One | Two |
"""


class RenderReadme(unittest.TestCase):
    def setUp(self):
        self.title, self.body = build.render_readme(SAMPLE, "agents/tracking_qa/README.md", REPO)

    def test_first_heading_becomes_the_title_and_leaves_the_body(self):
        self.assertEqual(self.title, "A sample build")
        self.assertNotIn("<h1", self.body)

    def test_link_to_a_file_points_at_the_file_on_github(self):
        self.assertIn(f'href="{REPO}/blob/main/docs/decisions.md"', self.body)

    def test_link_to_a_folder_points_at_the_folder_on_github(self):
        self.assertIn(f'href="{REPO}/tree/main/site"', self.body)

    def test_outside_link_is_left_alone(self):
        self.assertIn('href="https://google.com"', self.body)

    def test_mermaid_block_is_dropped(self):
        self.assertNotIn("flowchart", self.body)

    def test_table_is_rendered_and_can_scroll_sideways(self):
        self.assertIn('<div class="tw"><table>', self.body)

    def test_readme_without_a_heading_is_an_error(self):
        with self.assertRaises(ValueError):
            build.render_readme("No heading here.", "x/README.md", REPO)


class ReadStatus(unittest.TestCase):
    def test_reads_each_allowed_status(self):
        self.assertEqual(build.read_status("# T\n\nStatus: planned. More."), "planned")
        self.assertEqual(build.read_status("# T\n\nStatus: in progress. More."), "in progress")
        self.assertEqual(build.read_status("# T\n\nStatus: live."), "live")

    def test_missing_status_is_an_error(self):
        with self.assertRaises(ValueError):
            build.read_status("# T\n\nNo status line.")


class CommittedPages(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.config = build.load_config()
        cls.files = build.build_pages()   # each page exactly as it is written to disk
        cls.assets = build.build_assets()
        # Owner's call, Dec 7: styles and scripts moved out of each page into shared files the browser caches.
        # The rules below are about what a page ships, wherever it lives, so they read each page together with
        # the shared files it links, put back in the place where the link stands.
        cls.pages = {path: cls.with_shared_files(text) for path, text in cls.files.items()}

    @classmethod
    def with_shared_files(cls, text):
        def css(match):
            return "  <style>\n" + cls.assets["assets/" + match.group(1)] + "  </style>"

        def js(match):
            return "  <script>\n" + cls.assets["assets/" + match.group(1)] + "  </script>"

        text = re.sub(r'  <link rel="stylesheet" href="(?:\.\./)*assets/([\w.-]+)">', css, text)
        return re.sub(r'  <script src="(?:\.\./)*assets/([\w.-]+)"></script>', js, text)

    def test_design_review_rules_hold_on_every_page(self):
        # Owner's call, Dec 8, after a design and accessibility review of the site.
        for path, text in self.files.items():
            # A keyboard user can skip the nav, and the link lands on the page's main region.
            skip = re.search(r'<body[^>]*>\n  <a class="skip" href="#([^"]+)">Skip to the content</a>', text)
            self.assertTrue(skip, f"{path} opens with a skip link")
            self.assertIn(f'<main id="{skip.group(1)}"', text, path)
            self.assertEqual(text.count('name="theme-color"'), 2, f"{path} colours the phone's browser bar in both themes")
        # Every case page pairs its headline with its picture, so the summary and numbers fit the first screen.
        case_pages = [p for p in self.files if p.startswith(("platform", "case-", "builds/")) or p == "project.html"]
        self.assertGreater(len(case_pages), 15)
        for path in case_pages:
            text = self.files[path]
            head = text[text.index("<main"):text.index('<dl class="tldr">')]
            self.assertEqual(head.count('<div class="hero-split'), 1, path)
            split = head[head.index('<div class="hero-split'):]
            self.assertEqual(split.count("<h1"), 1, f"{path}: the headline is inside the pair")
            self.assertTrue('class="page-cover"' in split or 'class="cs-hero"' in split, f"{path}: so is the picture")
        home = self.files["index.html"]
        self.assertIn("<title>Max Pickard | Marketing engineering, Chicago</title>", home)
        # The platform's own headline numbers sit on its card on the first screen. No other work numbers there.
        # Owner's call, Dec 11: no strip of three numbers on the first screen.
        # Owner's call, Dec 12: the first screen is a drawing of how every build works, not the platform's card, so it
        # carries no work numbers at all.
        card = home[home.index('<figure class="hflow-card">'):home.index("</figure>")]
        self.assertNotRegex(card, r">[^<]*\d[^<]*<")
        # Owner's call, Dec 11, late: the strip of three numbers is gone from the platform page too. The one work
        # number on the home page is still one the platform page states, in its by hand and now table.
        self.assertIn("7 min", self.files["platform.html"])
        self.assertNotIn('id="numbers"', self.files["platform.html"])
        self.assertNotIn('class="nums-note"', self.files["platform.html"])
        css = next(body for name, body in self.assets.items() if name.startswith("assets/site-") and name.endswith(".css"))
        self.assertIn("@media (pointer:coarse)", css, "fingers get 44px targets")
        self.assertIn(".nav div a:first-of-type,.nav div a:last-of-type{display:inline}", css, "phones keep two nav links")

    def test_running_text_has_curly_quotes_and_code_is_left_alone(self):
        # Owner's call, Dec 8: the copy showed a mix of straight and curly quote marks. The build now curls them
        # in running text and leaves code, scripts, styles, drawings and attributes exactly as written.
        self.assertEqual(build.curly('<p>It\'s "done", he said.</p>'), "<p>It\u2019s \u201cdone\u201d, he said.</p>")
        self.assertEqual(build.curly('<code>x = "a"</code><a title="it\'s">b</a>'), '<code>x = "a"</code><a title="it\'s">b</a>')
        for path, text in self.files.items():
            body = text[text.index("<main"):text.index("</main>")]
            prose = re.sub(r"<[^>]+>", " ", re.sub(r"<(script|style|code|pre|svg)\b.*?</\1>", " ", body, flags=re.S))
            self.assertNotIn("'", prose, f"{path} has a straight apostrophe in its text")
            self.assertNotIn('"', prose, f"{path} has a straight quote mark in its text")

    def test_committed_pages_match_a_fresh_build(self):
        self.assertEqual(build.out_of_date(self.files), [])

    def test_styles_and_scripts_are_shared_files_every_page_links(self):
        # Owner's call, Dec 7: no page carries its own copy of the stylesheet or the site script.
        self.assertEqual(sorted(name.split("-")[0].split("/")[1] + "." + name.rsplit(".", 1)[1] for name in self.assets),
                         ["app.js", "platform.css", "site.css", "site.js"])
        for name, body in self.assets.items():
            self.assertRegex(name, r"^assets/[a-z]+-[0-9a-f]{10}\.(css|js)$", "the name holds a hash of the contents")
            self.assertTrue((build.PROOF / name).is_file(), name)
        site_css = next(n for n in self.assets if n.startswith("assets/site-") and n.endswith(".css"))
        site_js = next(n for n in self.assets if n.startswith("assets/site-") and n.endswith(".js"))
        for path, text in self.files.items():
            up = "../" * path.count("/")
            self.assertEqual(text.count(f'<link rel="stylesheet" href="{up}{site_css}">'), 1, path)
            self.assertEqual(text.count(f'<script src="{up}{site_js}"></script>'), 1, path)
            self.assertNotIn("<style>", text, f"{path} carries no stylesheet of its own")
            for linked in re.findall(r'(?:href|src)="(?:\.\./)*(assets/[^"]+)"', text):
                self.assertIn(linked, self.assets, f"{path} links a shared file that exists")
            self.assertLess(len(text.encode("utf-8")), 120_000, f"{path} stays light")

    def test_every_build_has_a_page_a_readme_and_a_diagram(self):
        for item in self.config["builds"]:
            self.assertIn(f'builds/{item["slug"]}.html', self.pages)
            self.assertTrue((build.REPO_ROOT / item["readme"]).is_file(), item["readme"])
            self.assertTrue((build.GENERATOR / "diagrams" / f'{item["slug"]}.svg').is_file(), item["slug"])

    def test_every_repo_link_points_at_something_that_exists(self):
        for item in self.config["builds"]:
            for link in item["links"]:
                if "path" in link:
                    self.assertTrue((build.REPO_ROOT / link["path"]).exists(), link["path"])

    def test_every_link_between_pages_resolves(self):
        for path, text in self.pages.items():
            folder = Path(path).parent
            for href in re.findall(r'href="([^"#]+\.html)"', text):
                if href.startswith("http"):
                    continue
                target = (folder / href).as_posix()
                # Path does not fold "builds/../index.html", so do it by hand.
                while "/../" in target:
                    target = re.sub(r"[^/]+/\.\./", "", target, count=1)
                self.assertIn(target, self.pages, f"{path} links to {href}")

    def test_a_build_without_a_result_says_so_on_its_write_up(self):
        """A part that is not built shows no result tiles. It says how it will be tested. A built part says it was tested."""
        for item in self.config["builds"]:
            page = self.pages[f'builds/{item["slug"]}.html']
            written = (build.GENERATOR / "templates" / "builds" / item["page"]).read_text(encoding="utf-8")
            # Owner's call, Dec 12: no strip of big numbers on these pages either. A built part is known by its status.
            self.assertNotIn('class="tiles"', written, item["slug"])
            # Owner's call, Dec 12: no proof section on a built part.
            if build.read_status((build.REPO_ROOT / item["readme"]).read_text(encoding="utf-8")) != "planned":
                self.assertNotIn('id="proof"', page, item["slug"])
            status = build.read_status((build.REPO_ROOT / item["readme"]).read_text(encoding="utf-8"))
            if status == "planned":
                self.assertNotIn('class="tiles"', written, f'{item["slug"]} is planned, so it has no results to count')
                self.assertTrue(written.lstrip().startswith('<p class="eyebrow">Planned. Not built yet.</p>'), item["slug"])

    def test_a_result_or_recording_is_shown_only_once_it_exists(self):
        """Invented results are not allowed. On the home page a row appears exactly when the real thing exists; write-ups still say Not graded yet."""
        home = self.pages["index.html"]
        project = self.config["project"]
        facts = home[home.index('<a class="proj-cover" href="project.html"'):]
        facts = facts[facts.index('<dl class="facts">'):]
        facts = facts[: facts.index("</dl>")]
        self.assertEqual("<dt>Result</dt>" in facts, bool(project.get("headline")))
        self.assertEqual("<dt>Watch</dt>" in facts, bool(project.get("recording")))
        self.assertNotIn('class="slot"', facts)
        for item in self.config["builds"]:
            page = self.pages[f'builds/{item["slug"]}.html']
            self.assertNotIn("walkthrough to come", page, item["slug"])
            self.assertEqual('class="recording"' in page, bool(item.get("recording")), item["slug"])

    def test_the_home_page_does_not_explain_how_a_build_works(self):
        home = self.pages["index.html"]
        self.assertNotIn('<section class="scene"', home)
        self.assertNotIn("How it is graded", home)

    def test_every_build_is_one_click_from_the_project_page_the_home_page_links_to(self):
        self.assertIn('href="project.html"', self.pages["index.html"])
        project = self.pages["project.html"]
        for item in self.config["builds"]:
            self.assertIn(f'href="builds/{item["slug"]}.html"', project)

    def test_nothing_scrolls_sideways_on_a_phone(self):
        # Owner's call, Dec 3: on a phone a table stacks into rows of label and value, a diagram is fitted to its
        # drawing, and the screenshots sit in a grid. Nothing has to be dragged sideways to be read.
        page = self.pages["builds/nurture-sync.html"]
        self.assertIn("table.stack td::before{content:attr(data-label)", page)
        self.assertIn('table.classList.add("stack")', page)
        self.assertIn(".figure .dia{min-width:0}", page)
        self.assertNotIn("overflow-x:auto;scroll-snap-type", page)

    def test_the_cover_is_sized_from_the_screen_height_so_the_title_is_on_the_first_screen(self):
        # Owner's call, Dec 4: on a laptop the cover filled the screen and pushed the title below it.
        page = self.pages["platform.html"]
        self.assertIn(".page-cover:has(.shot-frame){max-width:calc(44svh * 2.5)}", page)
        self.assertIn(".page-cover .art{max-height:30svh}", page)
        # Owner's call, Dec 4: no empty half of the screen beside the platform screenshot. Title and screenshot share a row.
        self.assertIn('<div class="hero-split">', page)
        self.assertIn(".hero-split{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr)", page)
        self.assertIn(".writeup{padding-top:clamp(84px,13svh,132px)}", page)
        self.assertIn(".figure .dia{max-height:72svh", page, "no picture is taller than the screen")
        self.assertIn(".frame img{max-height:72svh", page)

    def test_no_part_is_shown_as_planned(self):
        for item in self.config["builds"]:
            status = build.read_status((build.REPO_ROOT / item["readme"]).read_text(encoding="utf-8"))
            self.assertEqual(status, "live", item["slug"])
        for path, page in self.pages.items():
            self.assertNotIn("Planned. Not built yet.", page, path)

    def test_the_home_page_has_no_one_line_proof_section(self):
        home = self.pages["index.html"]
        # Owner's call, Dec 3: the section is cut. A build's result is on its own page and its project card.
        self.assertNotIn("Proof, in one line each", home)

    def test_gsap_is_loaded_at_one_pinned_version(self):
        for path, text in self.pages.items():
            versions = set(re.findall(r"/ajax/libs/gsap/([0-9.]+)/", text))
            self.assertEqual(versions, {"3.13.0"}, path)

    def test_every_image_on_a_page_exists(self):
        for path, text in self.pages.items():
            folder = Path(path).parent
            for src in re.findall(r'<img src="([^"]+)"', text):
                target = (build.PROOF / folder / src).resolve()
                self.assertTrue(target.is_file(), f"{path} shows {src}")

    def test_every_image_has_alt_text_and_a_size(self):
        for path, text in self.pages.items():
            for tag in re.findall(r"<img [^>]+>", text):
                self.assertRegex(tag, r'alt="[^"]{10,}"', path)
                self.assertRegex(tag, r'width="\d+" height="\d+"', path)

    def test_no_placeholder_text_is_published(self):
        for path, text in self.pages.items():
            self.assertNotIn("placeholder", text.lower(), path)

    def test_no_page_shows_a_recording_that_does_not_exist(self):
        for item in self.config["builds"]:
            if not item.get("recording"):
                self.assertNotIn("<video", self.pages[f'builds/{item["slug"]}.html'])

    def test_contact_shows_what_is_set_and_nothing_else(self):
        home = self.pages["index.html"]
        contact = self.config.get("contact") or {}
        self.assertEqual("mailto:" in home, bool(contact.get("email")))
        self.assertEqual("linkedin.com/in/" in home, bool(contact.get("linkedin")))
        self.assertEqual('href="#contact"' in home, bool(contact.get("email") or contact.get("linkedin")))

    def test_every_page_ends_with_a_way_to_reach_me(self):
        contact = self.config.get("contact") or {}
        wanted = bool(contact.get("email") or contact.get("linkedin"))
        for path, page in self.pages.items():
            if not path.endswith(".html"):
                continue
            self.assertEqual(page.count('id="contact"'), int(wanted), path)
            self.assertEqual('href="#contact"' in page, wanted, path)
            if wanted:  # nothing but scripts comes after it
                after = page[page.index('id="contact"'):]
                after = after[after.index("</section>"):]
                for tag in ("<h2", "<article", "<nav"):
                    self.assertNotIn(tag, after, path)

    def test_the_home_page_shows_two_projects_and_sends_the_reader_to_each_map_for_the_parts(self):
        home = self.pages["index.html"]
        self.assertEqual(home.count('class="wf-card'), 0, "part tiles live on the project pages, not the home page")
        self.assertEqual(home.count('class="cover-card'), len(self.config["cases"]), "the only cards of that kind here are the client work ones")
        self.assertEqual(home.count("See them on the map"), 1, "only the second project keeps the line; the platform card has its own button")
        self.assertNotIn('href="platform.html#hub"', home)
        self.assertIn('href="project.html#map"', home)
        self.assertIn('id="hub"', self.pages["platform.html"])
        self.assertIn('id="map"', self.pages["project.html"])
        self.assertIn(f'{len(self.config["builds"])} parts.', home)
        for item in self.config["builds"]:
            self.assertTrue((build.GENERATOR / "covers" / f'{item["slug"]}.svg').is_file(), item["slug"])

    def test_a_write_up_with_a_summary_leads_with_it_and_keeps_the_full_notes(self):
        for item in self.config["builds"]:
            page = self.pages[f'builds/{item["slug"]}.html']
            if item.get("summary"):
                for key in ("problem", "built", "choices"):
                    self.assertEqual(len(item["summary"][key]), 3, f'{item["slug"]} {key}')
                    for line in item["summary"][key]:
                        self.assertIn(html.escape(line), page)
                self.assertLess(page.index('class="cs-cols"'), page.index('<details class="full">'), item["slug"])
                self.assertIn('<article class="prose">', page[page.index('<details class="full">'):])
            else:
                self.assertNotIn('<details class="full">', page)

    def test_every_build_page_follows_the_same_skeleton(self):
        """One shape for every part: an opening line, results if there are any, the picture, what it is, then the proof."""
        for item in self.config["builds"]:
            self.assertTrue(item.get("page"), f'{item["slug"]} has a page written by hand')
            page = self.pages[f'builds/{item["slug"]}.html']
            self.assertTrue((build.GENERATOR / "templates" / "builds" / item["page"]).is_file(), item["slug"])
            self.assertNotIn("{{", page, "every slot in the page file is filled")
            body = page[page.index('class="eyebrow"'):page.index('class="pager"')]
            # Owner's call, Dec 12: no "it was tested" section. Of course it was tested. The summary says the result.
            self.assertNotIn('id="proof"', page, item["slug"])
            self.assertNotIn("It was tested", page, item["slug"])
            order = ['class="eyebrow"', 'class="lede"', '<div class="prose">', "<h2>What it is</h2>", '<h2 id="why-it-is-built-this-way">']
            marks = [body.index(mark) for mark in order]
            self.assertEqual(marks, sorted(marks), item["slug"])
            prose = body[body.index('<div class="prose">'):]
            self.assertEqual(prose.index("<h2"), prose.index("<h2>What it is</h2>"), f'{item["slug"]}: What it is opens the story')
            if True:
                self.assertIn("this way</h2>", body, f'{item["slug"]}: a built part says why it is built the way it is')
                self.assertIn(html.escape(build.github_url(self.config["repo"], item["readme"])), page, "the full notes are one click away")
            self.assertNotIn("Part ", re.sub(r"<[^>]+>", " ", body), "no build-order letters on the page")
            self.assertNotIn("\u2014", body, "no em dashes")

    def test_every_roadwren_screenshot_is_on_the_nurture_or_routing_page_small_and_uncaptioned(self):
        # Owner's call, Dec 3: the 16 screenshots in proof/img/roadwren/ go on these two pages, small
        # enough that a section fits on one screen, larger on a click, with no captions.
        shots = sorted(f.name for f in (build.PROOF / "img" / "roadwren").glob("*.webp"))
        self.assertEqual(len(shots), 16)
        pages = {slug: self.pages[f"builds/{slug}.html"] for slug in ("nurture-sync", "salesforce-routing")}
        for name in shots:
            slug = "salesforce-routing" if name.startswith("salesforce-") else "nurture-sync"
            self.assertEqual(pages[slug].count(f'<a href="../img/roadwren/{name}"><img src="../img/roadwren/{name}"'), 1, name)
        for slug, page in pages.items():
            for row in re.findall(r'<div class="shots[^"]*">(.*?)</div>', page, re.S):
                self.assertNotIn("<figcaption", row, slug)
        css = self.pages["builds/nurture-sync.html"]
        # Owner's call, Dec 3 (later): a thumbnail shows the whole picture, never a crop, and the large view leaves the page visible around it.
        self.assertIn(".shots img{display:block;width:100%;height:auto}", css)
        self.assertNotIn("object-fit:cover", css[css.index(".shots{"):css.index(".shots{") + 1500])
        self.assertIn("max-height:calc(100svh - 80px)", css)
        self.assertIn('$$(".frame a, .shots a")', css, "a click opens the picture full size")

    def test_the_page_about_how_the_site_was_made_exists_and_is_linked(self):
        self.assertIn("colophon.html", self.pages)
        self.assertNotIn('href="colophon.html"', self.pages["index.html"], "it describes an older version of the site, so the home page does not send people there")

    def test_the_home_page_lists_only_notes_that_are_written(self):
        home = self.pages["index.html"]
        written = [n for n in self.config.get("notes", []) if n.get("href")]
        self.assertEqual('id="notes"' in home, bool(written))
        self.assertEqual('href="#notes"' in home, bool(written))
        for note in self.config.get("notes", []):
            self.assertEqual(html.escape(note["title"]) in home, bool(note.get("href")), note["title"])

    def test_the_photo_is_shown_only_once_there_is_one(self):
        home = self.pages["index.html"]
        self.assertNotIn("Photo to come", home)
        self.assertEqual('class="portrait"' in home, (build.PROOF / "img" / "portrait.webp").is_file())

    def test_the_project_page_walks_every_part_once_in_the_order_a_lead_meets_them(self):
        page = self.pages["project.html"]
        journey = self.config["project"]["journey"]
        self.assertEqual(sorted(step["slug"] for step in journey), sorted(item["slug"] for item in self.config["builds"]))
        self.assertEqual(page.count('class="stop"'), len(journey))
        marks = [page.index(f'data-step="{index}"') for index in range(len(journey))]
        self.assertEqual(marks, sorted(marks))
        for step in journey:
            self.assertIn(html.escape(step["short"]), page)
        self.assertIn('href="project.html"', self.pages["index.html"])

    def test_the_project_page_mirrors_the_platform_page(self):
        page = self.pages["project.html"]
        body = page[page.index("<main"):page.index("</main>")]
        # Owner's call, Dec 4: the four planned parts are cut. Every part shown is live, in one section, in the order a lead moves.
        # Owner's call, Dec 7: most important first, on this page and the platform page alike. What was built and the
        # lead's path come first, then how it splits and why, and the made-up company it runs for comes last.
        # Owner's call, Dec 12: the made-up company comes first, because it is the scenario the rest is read against.
        order = ["The company it runs for</h2>", "The five parts</h2>", "Follow one lead</h2>", "What runs itself, and what people keep</h2>", "Why it is built the way it is</h2>", '<nav class="pager"']
        marks = [body.index(mark) for mark in order]
        self.assertEqual(marks, sorted(marks), "the same sections in the same order as the platform page")
        self.assertNotIn("The rest of the system", body)
        first = body[body.index('<div class="covers ptiles feat" data-stagger>'):body.index("Follow one lead</h2>")]
        rest = ""
        journey = self.config["project"]["journey"]
        featured = self.config["project"]["featured"]
        self.assertEqual(featured, [step["slug"] for step in journey])
        # Dec 8: the warehouse is the fifth part (docs/spec-warehouse.md).
        self.assertEqual(len(featured), 5)
        self.assertEqual(first.count('<a class="cover-card'), 5)
        by_slug = {item["slug"]: item for item in self.config["builds"]}
        for n, step in enumerate(journey, 1):
            where = first if step["slug"] in featured else rest
            self.assertIn(f'<b><i>{n}</i>{html.escape(step["short"])}</b><span class="line">{html.escape(step["name"])}</span>', where)
        for slug in featured:
            status = build.read_status((build.REPO_ROOT / by_slug[slug]["readme"]).read_text(encoding="utf-8"))
            self.assertNotEqual(status, "planned", f"{slug}: a featured part is one that exists")
            self.assertIn(html.escape(by_slug[slug]["proof"]), first, f"{slug}: a featured part shows its result")
        self.assertNotIn('class="proof-line"', rest)
        self.assertNotIn('class="part-links"', body, "the tiles replace the plain list")
        self.assertNotIn('<p class="sub">', body)
        self.assertNotIn("made", html.unescape(self.config["project"]["title"]).lower(), "the title says what the system does")
        self.assertIn("made-up company", body, "and the page still says plainly that the company is made up")

    def test_the_project_page_explains_the_company_it_runs_for(self):
        # Owner's call, Dec 5: Roadwren is the scenario everything revolves around, so the project
        # page explains it, links the live site and shows it in light and dark.
        # Owner's call, Dec 7: it is the last section now. What was built comes first.
        page = self.pages["project.html"]
        body = page[page.index("<main"):page.index("</main>")]
        # Owner's call, Dec 12: it moves back to the top. It sets the scene for everything under it.
        self.assertLess(body.index("The company it runs for</h2>"), body.index("The five parts</h2>"))
        block = body[body.index("The company it runs for</h2>"):body.index("The five parts</h2>")]
        self.assertIn('href="https://roadwren-demo.vercel.app"', block)
        self.assertIn("made-up", block)
        for scheme in ("light", "dark"):
            self.assertEqual(block.count(f'src="img/roadwren-site/home-{scheme}.webp"'), 1, scheme)
        self.assertIn('href="roadwren-brief.html"', block)

    def test_the_company_brief_is_a_page_rendered_from_the_doc(self):
        # Owner's call, Dec 5: the brief is a page on the site, not only a file on GitHub.
        # Owner's call, Dec 7: the doc is one file but two pages, so each page has one job. The brief carries the first
        # sections (who the company is, how a lead is judged) and the rulebook carries the rest. Every heading of the doc
        # is on exactly one of the two, in the doc's order, and each page leads to the other.
        page = self.pages["roadwren-brief.html"]
        rules = self.pages["roadwren-rules.html"]
        doc = (build.REPO_ROOT / "docs" / "roadwren-brief.md").read_text(encoding="utf-8")
        headings = re.findall(r"^## (.+)$", doc, re.M)
        self.assertGreater(len(headings), build.BRIEF_SPLIT)
        for n, heading in enumerate(headings):
            home, other = (page, rules) if n < build.BRIEF_SPLIT else (rules, page)
            self.assertEqual(home.count(f"<h2>{html.escape(heading)}</h2>"), 1, heading)
            self.assertNotIn(f"<h2>{html.escape(heading)}</h2>", other, heading)
        self.assertIn('href="roadwren-rules.html"', page)
        self.assertIn('href="roadwren-brief.html"', rules)
        for text in (page, rules):
            self.assertIn('href="project.html"', text)
            self.assertIn("made-up", text)
        for name in ("brief-bands", "brief-stages"):
            self.assertIn(f"{name}-t", page, f"{name} diagram is on the page")
        self.assertEqual(page.count('src="img/roadwren-site/home-light.webp"'), 1)

    def test_the_parts_are_shown_once_as_tiles_with_no_list_or_record_beside_them(self):
        # Owner's call, Dec 5 (option B of three mockups): a parts list beside one made-up record.
        # Owner's call, Dec 7: the list and the record said what the tiles already say, first on the platform
        # overview and then on the project page. Both pages show the parts once, as tiles.
        for page in ("project.html", "platform.html"):
            text = self.pages[page]
            self.assertNotIn('class="rec"', text, page)
            self.assertNotIn('class="hl-legend"', text, page)
            self.assertNotIn("$$REC", text, page)
            self.assertEqual(text.count('<div class="covers ptiles'), 1, page)
            self.assertNotIn('data-hl-stage="keys"', text)
            self.assertNotIn('data-hl-stage="parts"', text)

    def test_the_project_page_promises_a_result_once_and_shows_no_empty_section(self):
        page = self.pages["project.html"]
        self.assertLessEqual(page.count('class="slot"'), 1)
        self.assertEqual(page.count("<dt>Result</dt>"), 2 if self.config["project"].get("headline") else 1)
        self.assertNotIn("What broke, and what I did about it", page)

    def test_no_page_tells_the_reader_what_the_work_shows(self):
        for path, page in self.pages.items():
            self.assertNotIn("What this shows I can do", page, path)

    def test_a_wrong_address_gets_a_page_that_leads_back_to_the_work(self):
        page = self.pages["404.html"]
        self.assertIn('<base href="/">', page)
        for href in ("index.html", "platform.html", "index.html#work"):
            self.assertIn(f'href="{href}"', page)
        self.assertIn("noindex", page)

    def test_every_page_prints_without_the_site_chrome(self):
        for path, page in self.pages.items():
            if not path.endswith(".html"):
                continue
            self.assertEqual(page.count("@media print{"), 1, path)
            rule = page[page.index("@media print{"):]
            for hidden in (".nav", ".progress", ".cursor", ".contact", ".pager"):
                self.assertIn(hidden, rule[:rule.index("display:none")], path)

    def test_the_project_page_works_before_any_script_runs(self):
        page = self.pages["project.html"]
        first = self.config["project"]["journey"][0]
        self.assertIn(f'href="builds/{first["slug"]}.html"', page)
        self.assertIn(html.escape(first["name"]), page)
        self.assertIn(html.escape(first["hands_on"]), page)

    def test_the_project_page_gives_a_reason_for_each_choice(self):
        page = self.pages["project.html"]
        for because, so, detail, *icon in self.config["project"]["choices"]:
            for line in (because, so, detail):
                self.assertIn(html.escape(line), page)

    def test_every_write_up_opens_with_a_breadcrumb_back_to_the_map(self):
        order = [step["slug"] for step in self.config["project"]["journey"]]
        for item in self.config["builds"]:
            page = self.pages[f'builds/{item["slug"]}.html']
            self.assertEqual(page.count('<nav class="crumb"'), 1, item["slug"])
            crumb = page[page.index('<nav class="crumb"'):]
            crumb = crumb[: crumb.index("</nav>")]
            self.assertIn(f"Part {order.index(item['slug']) + 1} of {len(order)}", crumb)
            self.assertIn('href="../project.html"', crumb)
            self.assertLess(page.index('<nav class="crumb"'), page.index("<h1"), item["slug"])
            self.assertNotIn('<section class="sits"', page)

    def test_the_project_has_its_own_drawing_on_the_home_page_and_it_opens_the_project_page(self):
        home = self.pages["index.html"]
        self.assertTrue((build.GENERATOR / "covers" / "project.svg").is_file())
        self.assertEqual(home.count('<a class="proj-cover" href="project.html"'), 1)
        card = home[home.index('<a class="proj-cover" href="project.html"'):]
        card = card[: card.index("</a>")]
        self.assertIn("view-transition-name:cover-project", card)
        self.assertIn("view-transition-name:cover-project", self.pages["project.html"])

    def test_the_first_screen_has_one_button_into_the_platform(self):
        home = self.pages["index.html"]
        hero = home[home.index('<header class="hero'):home.index("</header>")]
        # Owner's call, Dec 12: the two buttons under the pitch go to Projects and to About, on this page.
        self.assertEqual(hero.count('<a class="see" href="#work">See my projects</a>'), 1)
        self.assertEqual(hero.count('<a class="see alt" href="#about">About me</a>'), 1)
        self.assertNotIn('<a class="see" href="platform.html">', hero)

    def test_every_page_has_the_search_basics(self):
        """One title, one description that fits a search result, one h1, and one canonical address."""
        site = self.config["site"].rstrip("/")
        titles = set()
        for path, page in self.pages.items():
            head = page[: page.index("</head>")]
            title = re.search(r"<title>(.*?)</title>", head, re.S).group(1)
            self.assertTrue(20 <= len(html.unescape(title)) <= 90, f"{path}: title is {len(title)} long")
            titles.add(title)
            self.assertEqual(len(re.findall(r"<h1[ >]", page)), 1, path)
            line = head[head.index('<meta name="description" content="') + 34:]
            line = html.unescape(line[: line.index('"')])
            self.assertTrue(50 <= len(line) <= 160, f"{path}: description is {len(line)} long")
            if path == "404.html":
                continue
            url = site + "/" + ("" if path == "index.html" else path)
            self.assertEqual(head.count(f'<link rel="canonical" href="{url}">'), 1, path)
            for img in re.findall(r"<img [^>]*>", page):
                self.assertRegex(img, r'alt="[^"]+', f"{path}: an image has no description")
        self.assertEqual(len(titles), len(self.pages), "every page has its own title")
        self.assertIn('"@type": "Person"', self.pages["index.html"])

    def test_every_page_has_a_link_preview_and_a_tab_icon(self):
        self.assertTrue((build.PROOF / "favicon.svg").is_file())
        self.assertTrue((build.PROOF / "img" / "og.png").is_file())
        site = self.config["site"]
        seen = set()
        for path, page in self.pages.items():
            head = page[: page.index("</head>")]
            for tag in ('<meta name="description" content="', '<meta property="og:title" content="', '<meta property="og:description" content="'):
                self.assertEqual(head.count(tag), 1, f"{path} {tag}")
            self.assertIn(f'<meta property="og:image" content="{site}/img/og.png">', head, path)
            self.assertIn('<link rel="icon" href="/favicon.svg"', head, path)
            line = head[head.index('<meta name="description" content="') + 34:]
            line = line[: line.index('"')]
            self.assertTrue(20 <= len(html.unescape(line)) <= 200, f"{path}: {len(line)}")
            seen.add(line)
        self.assertGreater(len(seen), len(self.pages) // 2, "pages should not all share one description")

    def test_the_first_screen_is_about_me_and_the_platform_numbers_sit_on_the_platform_card(self):
        home = self.pages["index.html"]
        hero = home[home.index('<header class="hero'):home.index("</header>")]
        # Owner's wording, Nov 27: his title, then what he builds in the words job posts use, then his three years.
        # Owner's call, Dec 7: the first line names the work, marketing engineering. It is the field, not a job title
        # he has held. His real title stays on the same screen.
        # Owner's call, Dec 12 (picked from three rendered options): the headline is what he does, and his name is the
        # first words of the small line above it. One credentials line under it names his real title and employer and
        # says the platform was built with Claude Code. One proof line under the buttons opens the platform.
        self.assertIn('<p class="role-line">Max Pickard<span>Marketing engineering</span><span>Chicago</span></p>', hero)
        self.assertIn('<h1 class="name claim" data-rise>I build the systems marketing teams run on<span class="hd-dot" aria-hidden="true">.</span></h1>', hero)
        self.assertEqual(home.count("<h1"), 1)
        # Owner's call, Dec 12: the strip says his current role with the employer's full name and a link, what his
        # background is in (not his degree), and the stack he works in.
        self.assertIn('<dt>Current role</dt><dd>Marketing Operations Specialist at <a href="https://www.upgrow.io/">Upgrow Digital Marketing</a></dd>', hero)
        self.assertIn("<dt>Background</dt><dd>SEO, paid search and paid social, conversion tracking, data analysis and visualization</dd>", hero)
        self.assertNotIn("<dt>Trained in</dt>", hero)
        self.assertNotIn("<dt>Day job</dt>", hero)
        self.assertNotIn("Marketing Engineer at", home, "no job is given a title he did not hold")
        self.assertIn('<p class="pitch2">Marketing Operations Specialist at Upgrow. Three years in SEO, paid search, paid social and conversion tracking. I designed the operations platform my team works in and built it with Claude Code.</p>', hero)
        # Owner's call, Dec 12, later: no client count on the first screen.
        self.assertNotIn("hero-proof", home)
        self.assertIn('<meta name="description" content="Marketing engineering in Chicago. I build AI workflows, automations and internal tools for marketing and GTM teams. Marketing Operations Specialist at Upgrow.">', home)
        self.assertNotIn("Analytics developer", home)
        self.assertNotIn("in public", home[: home.index("</head>")])
        # Owner's call, Dec 4: the title is an eyebrow above the name, to give the text under the name more room.
        self.assertLess(hero.index('<p class="role-line">'), hero.index("<h1"))
        # Owner's call, Dec 4: the page says what I can do. The "Learning now" item is removed.
        self.assertNotIn("Learning now", home)
        self.assertNotIn('class="stats"', hero)
        self.assertNotIn("15 clients", hero)
        self.assertNotIn("several clients in a day", hero)
        card = home[home.index('<a class="proj-cover shot" href="platform.html"'):home.index('<a class="proj-cover" href="project.html"')]
        for number in ("15 clients", "several clients in a day"):
            self.assertEqual(card.count(number), 1, number)
        # Owner's call, Dec 3: the cost is not the story, so it is not on the card.
        self.assertNotIn("a month", card)

    def test_the_platform_card_and_its_page_banner_are_the_same_real_screen(self):
        home = self.pages["index.html"]
        card = home[home.index('<a class="proj-cover shot" href="platform.html"'):]
        card = card[: card.index("</a>")]
        page = self.pages["platform.html"]
        banner = page[page.index('<div class="page-cover">'):page.index("<h1")]
        for where, block in (("home card", card), ("platform banner", banner)):
            self.assertEqual(block.count("view-transition-name:cover-platform"), 1, where)
            self.assertIn("img/platform/04-client-overview-light.webp", block, where)
            self.assertIn("img/platform/04-client-overview-dark.webp", block, where)
        self.assertIn("Made-up clients and numbers", card)
        self.assertEqual(home.count("view-transition-name:cover-platform"), 1)
        self.assertEqual(page.count("view-transition-name:cover-platform"), 1)

    def test_a_client_case_study_names_no_client_and_follows_the_page_shape(self):
        home = self.pages["index.html"]
        for case in self.config["cases"]:
            page = self.pages[case["file"]]
            self.assertIn(f'href="{case["file"]}"', home)
            if case.get("published") or case.get("pending"):
                continue  # a client my employer has named in public, or is about to: see the tests below
            # Owner's call, Dec 4: the page does not volunteer that the client is unnamed. It simply names nobody.
            self.assertNotIn("not named", page.lower())
            for label in ("<dt>Problem</dt>", "<dt>What I did</dt>", "<dt>Result</dt>"):
                self.assertEqual(page.count(label), 1, f'{case["file"]} {label}')
            self.assertLess(page.index('<nav class="crumb"'), page.index("<h1"))
            self.assertIn("What I chose, and what I turned down</h2>", page)
            self.assertIn("What went wrong, and what I do now</h2>", page)
            self.assertNotIn("<img", page[page.index("<main"):page.index("</main>")], "no real screenshots on a client page")
            self.assertNotRegex(page[page.index("<main"):page.index("</main>")], r"\$\d", "no raw client money figures")

    def test_one_client_is_named_ahead_of_its_published_case_study(self):
        # Owner's call, Dec 4: Revver is named before my employer's case study is live. No other unpublished client is named.
        ahead = [case for case in self.config["cases"] if case.get("pending")]
        self.assertEqual([case.get("client") for case in ahead], ["Revver"])
        for case in self.config["cases"]:
            if not case.get("published") and not case.get("pending"):
                self.assertNotIn("client", case, case["file"])
        page = self.pages["case-revver.html"]
        self.assertIn("<h1>Revver: 5x the qualified leads at 73% lower cost</h1>", page)
        body = page[page.index("<main"):page.index("</main>")]
        self.assertNotIn("<img", body, "no screenshots of a client's account")
        self.assertNotRegex(body, r"\$\d", "no client money figures")
        self.assertNotIn("upgrow.io/case-study", body, "no link until the case study is live")
        # The name appears on its own page and the home page, and nowhere else.
        for path, other in self.pages.items():
            if path not in ("index.html", "case-revver.html"):
                self.assertNotIn("Revver", other, path)

    def test_the_5x_page_keeps_its_numbers_and_tells_the_three_part_story(self):
        page = self.pages["case-revver.html"]
        body = page[page.index("<main"):page.index("</main>")]
        self.assertIn('<div class="nums"><div><b>5x</b><span data-ic="trend">more marketing qualified leads</span></div><div><b>73%</b><span data-ic="bars">lower cost per qualified lead</span></div><div><b>4x</b><span data-ic="layout">higher conversion rate from dedicated landing pages, about</span></div></div>', body, "numbers exactly as before")
        for part in ("<b>Make it measurable</b>", "<b>The January wall</b>", "<b>Rebuild and test</b>"):
            self.assertEqual(body.count(part), 1, part)
        self.assertIn("My part: the analysis, the diagnosis, the ad copy, the landing pages and the tests were mine.", body)
        # Owner's call, Dec 4: the opening picture is a growth graphic. No month names, no caption, just the bars and "5x".
        hero = body[body.index('<figure class="cs-hero"'):body.index("</figure>")]
        self.assertIn('text-anchor="middle">5x</text>', hero)
        for word in ("Jan", "Aug", "not to scale"):
            self.assertNotIn(word, hero)
        # Owner's call, Dec 4: the form swap case study is removed from the site. Nothing links to it.
        self.assertNotIn("case-form-swap.html", body)
        self.assertNotIn("case-form-swap.html", self.pages)

    def test_the_two_new_case_cards_carry_no_figures(self):
        home = self.pages["index.html"]
        for case in self.config["cases"]:
            if case["file"] not in ("case-conversion-stopped.html", "case-three-bugs.html"):
                continue
            self.assertIs(case.get("card_figures"), False)
            self.assertNotRegex(case["card"], r"\d", case["file"])
            card = home[home.index(f'<a class="cover-card case-card" href="{case["file"]}"'):]
            card = card[:card.index("</a>")]
            self.assertNotRegex(re.sub(r"<[^>]+>", " ", card), r"\d", case["file"])

    def test_the_two_new_tracking_pages_say_only_what_the_record_supports(self):
        conv = self.pages["case-conversion-stopped.html"]
        conv = conv[conv.index("<main"):conv.index("</main>")]
        self.assertIn("About 50 conversions a week went to none for 9 days while ad clicks held level. After the rebuild they came back.", conv)
        self.assertIn("9 days", conv[conv.index('<figure class="cs-hero"'):conv.index("</figure>")], "the diagram marks the nine empty days")
        self.assertNotRegex(conv, r"\d+ (lost|missed) conversions", "no count of lost conversions")
        bugs = self.pages["case-three-bugs.html"]
        bugs = bugs[bugs.index("<main"):bugs.index("</main>")]
        self.assertIn("It was fixed before version B received a single visitor", bugs)
        hero = bugs[bugs.index('<figure class="cs-hero"'):bugs.index("</figure>")]
        self.assertEqual(hero.count('class="h-ring"'), 3, "three broken spots marked")
        self.assertNotRegex(bugs, r"(more|fewer|\d+%?) calls", "no claim about calls")

    def test_a_published_case_study_names_the_client_links_the_source_and_says_my_part(self):
        named = [case for case in self.config["cases"] if case.get("published")]
        self.assertEqual(len(named), 2)
        every_named = [case for case in self.config["cases"] if case.get("client")]
        for case in named:
            page = self.pages[case["file"]]
            body = page[page.index("<main"):page.index("</main>")]
            self.assertTrue(case["published"].startswith("https://www.upgrow.io/case-study/"), "only a page my employer published")
            self.assertEqual(body.count(f'href="{case["published"]}"'), 2, f'{case["file"]}: the source is linked at the top and at the end')
            self.assertLess(body.index(f'href="{case["published"]}"'), body.index("<dt>Problem</dt>"))
            self.assertEqual(body.count('<figure class="resbars" data-reveal>'), 1, "the published result is drawn")
            # Owner's call, Dec 4: the chain diagram is replaced by a row of steps with icons, and "My part" by story cards under "What I did".
            self.assertEqual(body.count('<ol data-reveal class="wk'), 1, "how the work ran is drawn")
            self.assertIn("published by Upgrow", body)
            self.assertIn(build.curly(case["client"]), body)  # Dec 8: running text shows curly apostrophes
            self.assertIn("Published by Upgrow", body)
            for label in ("<dt>Problem</dt>", "<dt>What I did</dt>", "<dt>Result</dt>"):
                self.assertEqual(body.count(label), 1, f'{case["file"]} {label}')
            self.assertEqual(body.count('What I did</h2><div class="grp">'), 1)
            self.assertGreaterEqual(body.count("<article><h3 data-ic="), 6, "at least six things I did, each with an icon")
            self.assertNotIn("<img", body, "no screenshots of a client's account")
            self.assertNotRegex(body, r"\$\d", "no client money figures")
        # A client is named on these pages and on the home page, and nowhere else.
        for path, page in self.pages.items():
            if path in ("index.html",) or path in [case["file"] for case in every_named]:
                continue
            for case in every_named:
                self.assertNotIn(case["client"], page, f'{path} names {case["client"]}')

    def test_every_client_work_page_opens_on_a_drawn_picture(self):
        for case in self.config["cases"]:
            page = self.pages[case["file"]]
            body = page[page.index("<main"):page.index("</main>")]
            self.assertEqual(body.count('<figure class="cs-hero" data-reveal>'), 1, case["file"])
            hero = body[body.index('<figure class="cs-hero"'):]
            hero = hero[:hero.index("</figure>")]
            self.assertLess(body.index("<h1"), body.index('<figure class="cs-hero"'), "the picture sits under the title")
            self.assertLess(body.index('<figure class="cs-hero"'), body.index("<dt>Problem</dt>"), "and above the summary")
            self.assertRegex(hero, r'<svg viewBox="[^"]+" role="img" aria-label="[^"]{40,}">', "drawn, and described for a screen reader")
            self.assertNotIn("<figcaption", hero, "the picture carries no caption")
            self.assertNotIn("<img", hero)
            self.assertNotRegex(hero, r"\$\d")
        self.assertIn(".cs-hero svg{display:block;width:100%;height:auto;max-height:min(46svh,19rem)}", self.pages["case-three-bugs.html"], "never taller than the screen")

    def test_each_job_lists_what_i_did_with_an_icon_per_line(self):
        home = self.pages["index.html"]
        self.assertNotIn('id="daily"', home)
        xp = home[home.index('<section class="sec" id="experience"'):home.index('<section class="sec" id="skills"')]
        entries = xp.split('<span class="when">')[1:]
        self.assertEqual(len(entries), 5)
        for entry in entries:
            self.assertEqual(entry.count('<ul class="did">'), 1)
            self.assertEqual(entry.count('<svg viewBox="0 0 24 24" aria-hidden="true">'), entry.count("<strong>"), "one icon per line")
        self.assertEqual([entry.count("<strong>") for entry in entries], [5, 4, 4, 2, 1])
        job = entries[0]
        for said in ("offline conversions", "Zapier", "MCP servers and connectors", "Looker Studio", "HubSpot", 'href="platform.html"'):
            self.assertIn(said, job)
        for case in self.config["cases"]:
            self.assertIn(f'href="{case["file"]}"', entries[1], "the client pages hang off the job they were done in")
        # Only figures my employer has published appear here.
        self.assertEqual(sorted(re.findall(r"\d+(?:%|x)", xp)), ["20x", "80%"])

    def test_the_home_page_shows_each_client_page_as_a_card_with_its_picture(self):
        home = self.pages["index.html"]
        block = home[home.index('<section class="sec" id="client-work"'):home.index('<section class="sec" id="experience"')]
        self.assertEqual(block.count('<a class="cover-card case-card"'), len(self.config["cases"]))
        for case in self.config["cases"]:
            card = block[block.index(f'<a class="cover-card case-card" href="{case["file"]}"'):]
            card = card[:card.index("</a>")]
            self.assertEqual(card.count('<span class="cs-hero thumb" data-reveal><svg viewBox="0 0 720 250" aria-hidden="true">'), 1, "the page's own picture, drawn in as it comes on screen")
            label = "Published" if case.get("published") else ""
            self.assertIn(f'<span class="meta"><span>{case["kind"]}</span>{f"<span>{label}</span>" if label else ""}</span>', card)
            self.assertNotIn("Not named", card)
            self.assertNotIn("<img", card)
        self.assertNotIn('<p class="sub">', block, "no subheading: the cards speak for themselves")
        self.assertIn("@media (min-width:1100px){.case-cards{grid-template-columns:repeat(3,minmax(0,1fr))", home, "three across on a wide screen: six cards make two full rows")
        self.assertIn('card.addEventListener("pointerenter"', home, "the picture plays again on hover")

    def test_the_first_screen_is_the_name_the_pitch_and_the_real_platform_screen(self):
        # Owner's call, Dec 11 (replaces Dec 5): the desk drawing is gone from the first screen. In its place is the
        # real platform screen with the platform's three headline numbers, as one link to the platform page.
        home = self.pages["index.html"]
        hero = home[home.index('<header class="hero'):home.index("</header>")]
        split = hero[hero.index('<div class="hero-split">'):hero.index('<div class="hero-work')]
        # Owner's call, Dec 12 ("not sure I like the hero being the operations platform", then "an animated system for
        # the hero"): the first screen's picture is a drawing of how every build works. It is in the page's own HTML,
        # fully drawn, so it reads without the script; the script plays it once. The real platform screen is the first
        # tile of the work strip under it.
        # Later that day (owner: the drawing "is representative of my platform", make it "more general and fun"): it
        # is a general picture of how he works. Dots of raw data run through three steps and stack up as finished work.
        self.assertNotIn('class="hero-shot"', home)
        self.assertNotIn("hsys", home)
        self.assertEqual(split.count('<figure class="hflow-card">'), 1)
        drawing = split[split.index('<svg class="hflow"'):split.index("</svg>")]
        for said in ("Draft", "Check", "Approve"):
            self.assertIn(f">{said}</text>", drawing)
        for gone in ("warehouse", "Quarterly", "Budget pacing", "Tag manager"):
            self.assertNotIn(gone, drawing, "nothing that names the platform")
        self.assertEqual(drawing.count('class="hf-raw"'), drawing.count('class="hf-done"'), "every dot that comes in comes out")
        self.assertIn('document.querySelector("svg.hflow")', home[home.index("<script"):])
        strip = hero[hero.index('<div class="hero-work'):]
        self.assertIn('src="img/platform/04-client-overview-light.webp"', strip)
        self.assertIn('src="img/platform/04-client-overview-dark.webp"', strip)
        self.assertNotIn("hero-shot-n", home, "no strip of three numbers under the picture")
        self.assertNotIn("<div data-hl-stage", home, "no drawing on the home page")
        self.assertNotIn("Point at something on my desk", home)
        self.assertFalse((build.GENERATOR / "templates" / "figures" / "desk.js").exists())
        # The Hairline kernel stays vendored, unchanged and pinned, for the one figure left (the 404 page).
        kernel = (build.GENERATOR / "vendor" / "hairline" / "kernel.js").read_text(encoding="utf-8")
        self.assertEqual(hashlib.sha256(kernel.encode("utf-8")).hexdigest(), "47ebec7647174e04e4f59c0305277c2a1dab83a763676946b17fa1694e7952fe", "the kernel is never edited")
        self.assertTrue((build.GENERATOR / "vendor" / "hairline" / "LICENSE").is_file())
        for page, name in (("404.html", "empty"),):
            other = self.pages[page]
            self.assertEqual(other.count(f'<div data-hl-stage="{name}" tabindex="0"></div>'), 1, page)
            self.assertLess(other.index("var HL = (() =>"), other.index(f'name: "{name}"'), page)
        for page in ("index.html", "case-revver.html", "colophon.html"):
            self.assertNotIn("var HL = (() =>", self.pages[page], "pages with no figure carry no kernel")
        for target in ("work", "experience", "contact", "about"):
            self.assertIn(f'id="{target}"', home, target)
        self.assertNotIn('class="hw', split, "the work cards are under the first screen, not in it")
        # Owner's call, Dec 5: the sketch of his face is gone from the site.
        self.assertNotIn('class="hero-me"', home)
        self.assertNotIn("self-portrait", home)

    def test_the_site_is_dark_first_with_one_lime_accent(self):
        # Owner's call, Dec 5 (last word that day, after a few hours of light first): dark unless the visitor picks light.
        for name, page in self.pages.items():
            if "<html" not in page or 'class="nav"' not in page:
                continue
            self.assertNotIn("pairs = [", page, name)
            self.assertNotIn("IBM Plex", page, name)
        home = self.pages["index.html"]
        for name, page in self.pages.items():
            if "el.dataset.theme" in page:
                self.assertIn('el.dataset.theme = theme || "dark";', page, name)
                self.assertNotIn('theme || "light"', page, name)
        self.assertIn('function isDark() { return root.dataset.theme ? root.dataset.theme === "dark" : true; }', home)
        self.assertIn("--a-l:#41690C;--a-d:#C6F24E;", home)
        self.assertIn('--sans:"Inter Tight"', home)
        self.assertIn('--mono:"JetBrains Mono"', home)

    def test_the_resume_link_shows_only_when_the_file_is_there(self):
        # Owner's call, Nov 27: a download link on the first screen, and never a dead one.
        home = self.pages["index.html"]
        hero = home[home.index('<header class="hero'):home.index("</header>")]
        there = (build.PROOF / "resume.pdf").is_file()
        self.assertEqual(hero.count('<a href="resume.pdf" download="Max-Pickard-resume.pdf">Résumé</a>'), 1 if there else 0)
        self.assertNotIn("$resume_link", home)

    def test_the_hero_shows_the_work_as_links(self):
        home = self.pages["index.html"]
        hero = home[home.index('<header class="hero'):home.index("</header>")]
        work = hero[hero.index('<div class="hero-work'):]
        # Owner's call, Dec 12: the platform is the first tile of the strip, not the large picture.
        self.assertEqual(work.count('<a class="hw" href="platform.html"'), 1)
        self.assertEqual(work.count('<a class="hw" href="project.html"'), 1)
        self.assertLess(work.index('<a class="hw" href="platform.html"'), work.index('<a class="hw" href="project.html"'), "the live platform comes first")
        for case in self.config["cases"]:
            self.assertIn(f'href="{case["file"]}"', work)
        # A card on the first screen and the card in Projects open the same page. Only one may carry the
        # shared name in the HTML; the script hands it to whichever is clicked.
        self.assertEqual(home.count("view-transition-name:cover-platform"), 1)
        self.assertEqual(home.count("view-transition-name:cover-project"), 1)
        self.assertEqual(hero.count('data-vt-name="cover-platform"'), 1)
        self.assertEqual(work.count('data-vt-name="cover-project"'), 1)
        self.assertIn("data-vt-name", home[home.index("<script"):])

    def test_a_first_screen_card_hands_its_picture_and_its_title_to_the_page_it_opens(self):
        home = self.pages["index.html"]
        hero = home[home.index('<header class="hero'):home.index("</header>")]
        for name, page in (("platform", "platform.html"), ("project", "project.html")):
            self.assertEqual(hero.count(f'data-vt-name="cover-{name}"'), 1, name)
            self.assertEqual(hero.count(f'data-vt-name="title-{name}"'), 1, name)
            target = self.pages[page]
            title = target[target.index("<h1"):target.index("</h1>")]
            self.assertIn(f"view-transition-name:title-{name}", title, page)
            self.assertEqual(target.count(f"view-transition-name:title-{name}"), 1, page)
            # On the home page the title's name is only ever given by the click, never written into the HTML.
            self.assertNotIn(f"view-transition-name:title-{name}", home[: home.index("<script")])

    def test_motion_speaks_one_language_and_the_first_screen_has_no_loader(self):
        home = self.pages["index.html"]
        script = home[home.rindex("<script"):]
        self.assertIn('var EASE = "power3.out", FAST = 0.2, MED = 0.35, SLOW = 0.5;', script)
        self.assertIn("--t-fast:.2s;--t-med:.35s;--t-slow:.5s", home)
        for word in ("preloader", "loader", "splash"):
            self.assertNotIn(f'class="{word}', home)
        # Owner's call, Dec 12: more motion, in the same curve and speeds. Titles rise, rows and cards arrive in turn,
        # a line runs down the roles, and the first screen's screenshot leans to the pointer. All of it is switched on
        # by the script, so a reader who asked for less motion, or whose script did not load, gets the page at rest.
        for piece in ('$$("main h2")', "ScrollTrigger.batch(rows", 'xp.classList.add("xp-rail")', 'lean.classList.add("lean")'):
            self.assertIn(piece, script)
        # A title is only split while it moves, then put back, so a resize can never leave one hidden (Dec 12 fix).
        self.assertIn("onComplete: function () { sp.revert(); }", script)
        self.assertNotIn("autoSplit", script)
        # Every page closes exactly the boxes it opens. One stray closing tag on Dec 12 pushed half a page out of its column.
        for path, page in self.pages.items():
            body = re.sub(r"<script.*?</script>", "", page, flags=re.S)
            self.assertEqual(len(re.findall(r"<div\b", body)), body.count("</div>"), path)
        self.assertNotIn('class="xp xp-rail"', home)
        self.assertNotIn("duration: 1", script[script.index("Motion pass, Dec 12"):script.index("A picture that loads late")])
        # The cards are grey only where there is a pointer to bring the colour, and never when motion is unwelcome.
        self.assertIn("@media (hover:hover) and (pointer:fine){", home)
        self.assertIn(".hw:hover .hw-pic > *,.hw:focus-visible .hw-pic > *{filter:none;opacity:1}", home)

    def test_a_status_has_its_own_colour_and_never_the_accent(self):
        for path, page in self.pages.items():
            self.assertNotRegex(page, r'class="status is-active">\s*Live', f"{path}: Live must be green, not the in-progress colour")
        style = self.pages["index.html"]
        self.assertIn(".status.is-live,.rows .status.is-live{color:var(--ok)}", style)
        self.assertIn(".status.is-active,.rows .status.is-active{color:var(--warn)}", style)
        # Owner's call, Dec 12 ("for status we just say Live"): a live status is the one word. The client count moved
        # to its own row beside it.
        self.assertIn('<span class="status is-live">Live</span>', self.pages["index.html"])
        for path, page in self.pages.items():
            for said in re.findall(r'class="status is-live"[^>]*>([^<]*)<', page):
                self.assertEqual(said.strip(), "Live", path)
        self.assertIn("<dt>Runs for</dt><dd>Up to 15 clients at Upgrow</dd>", self.pages["platform.html"])

    def test_projects_is_the_one_dark_band_and_the_two_projects_alternate(self):
        home = self.pages["index.html"]
        self.assertEqual(home.count('<section class="sec band"'), 1)
        self.assertIn('<section class="sec band" id="work">', home)
        band = home[home.index('<section class="sec band" id="work">'):]
        band = band[: band.index("</section>")]
        self.assertEqual(band.count('<article class="sys'), 2)
        self.assertIn(".band .sys.second .proj-cover{order:2}", home)
        platform = band[: band.index('<article class="sys second')]
        self.assertEqual(platform.count("<dt>"), 3, "three facts, not a table")

    def test_skills_are_plain_lines_and_about_leads_with_the_line_people_remember(self):
        home = self.pages["index.html"]
        # Owner's call, Dec 12 ("why About at the bottom?"): About sits right under the work. Then experience,
        # education, skills, and what I am doing now.
        order = re.findall(r'<section class="sec[^"]*" id="([a-z-]+)"', home)
        self.assertEqual(order, ["work", "client-work", "about", "experience", "education", "skills", "now"])
        skills = home[home.index('<section class="sec" id="skills"'):home.index('<section class="sec" id="now"')]
        self.assertNotIn("<table", skills)
        self.assertEqual(skills.count("<dt>"), 6)
        self.assertEqual(skills.count('<dt><svg viewBox="0 0 24 24" aria-hidden="true">'), 6, "an icon on each")
        self.assertEqual(skills.count('<ul class="tags">'), 6)
        # Owner's call, Dec 4: the "Learning:" lines under the skills are removed.
        self.assertNotIn("Learning: ", skills)
        about = home[home.index('<section class="sec" id="about"'):]
        about = about[: about.index("</section>")]
        # Owner's call, Dec 11: work only in About, and no slogan. The large line is his degree and its focus.
        self.assertIn('<p class="big">Applied mathematics at UC San Diego: data science, optimization and machine learning.</p>', about)
        self.assertNotIn("I can build, and I can lead", about)
        self.assertNotIn("alpaca", about)
        self.assertIn("Applied mathematics", about)

    def test_the_home_page_leads_with_the_live_platform(self):
        home = self.pages["index.html"]
        self.assertLess(home.index('<a class="proj-cover shot" href="platform.html"'), home.index('<a class="proj-cover" href="project.html"'))

    def test_a_drawing_grows_from_its_card_into_the_page_it_opens(self):
        for item in self.config["builds"]:
            name = f'view-transition-name:cover-{item["slug"]}'
            self.assertEqual(self.pages["project.html"].count(name), 1, item["slug"])
            page = self.pages[f'builds/{item["slug"]}.html']
            self.assertEqual(page.count("view-transition-name:"), 1, item["slug"])
            self.assertIn(name, page[page.index('<div class="page-cover">'):page.index('<header class="writeup-head">')])

    def test_pages_only_slide_into_each_other_when_motion_is_welcome(self):
        for path, text in self.pages.items():
            self.assertIn("@media (prefers-reduced-motion:no-preference){@view-transition{navigation:auto}}", text, path)
            self.assertEqual(text.count("@view-transition"), 1, path)

    def test_the_platform_has_its_own_drawing_on_the_home_page_and_it_opens_the_platform_page(self):
        home = self.pages["index.html"]
        self.assertIn('href="platform.html"', home)
        self.assertEqual(home.count("view-transition-name:cover-platform"), 1)
        self.assertEqual(self.pages["platform.html"].count("view-transition-name:cover-platform"), 1)

    def test_every_platform_tile_grows_into_the_drawing_on_top_of_its_page(self):
        for part in self.config["platform"]["parts"]:
            name = f'view-transition-name:cover-pf-{part["slug"]}'
            self.assertEqual(self.pages["platform.html"].count(name), 1, part["slug"])
            page = self.pages[part["file"]]
            self.assertEqual(page.count("view-transition-name:"), 1, part["file"])
            self.assertLess(page.index(name), page.index("<h1"), part["file"])
            self.assertIn('<div class="page-cover">', page[:page.index("<h1")], part["file"])

    def test_every_platform_page_says_what_went_wrong_and_what_i_do_now(self):
        for item in self.config["platform"]["pages"]:
            page = self.pages[item["file"]]
            if item["file"] == "platform.html":
                continue  # the overview page ends on what I learned; each of the six part pages says what went wrong
            self.assertEqual(page.count("What went wrong, and what I do now</h2>"), 1, item["file"])
            block = page[page.index("What went wrong, and what I do now</h2>"):]
            block = block[:block.index("</dl>")]
            self.assertGreaterEqual(block.count("<dt>"), 3, item["file"])
            answers = sum(block.count(f"<i>{label}</i>") for label in ("Fix", "Next time", "Still open"))
            self.assertEqual(block.count("<dt>"), answers, item["file"])

    def test_a_part_page_has_three_story_sections_and_no_more(self):
        gone = ("Why it is built the way it is", "What broke, and what I did about it", "What I learned")
        for part in self.config["platform"]["parts"]:
            page = self.pages[part["file"]]
            for heading in gone:
                self.assertNotIn(f'<h2 class="cs-h">{heading}', page, f'{part["file"]} {heading}')
            self.assertLess(page.index("What I chose, and what I turned down</h2>"), page.index("What went wrong, and what I do now</h2>"), part["file"])

    def test_the_platform_page_names_the_three_things_i_learned_and_how_my_process_changed(self):
        page = self.pages["platform.html"]
        self.assertEqual(page.count("What I learned</h2>"), 1)
        block = page[page.index("What I learned</h2>"):page.index("</main>")]
        for theme in ("Moving data cheaply", "Designing for the person using it", "Directing an AI, strictly"):
            self.assertEqual(block.count(f"<h3>{theme}</h3>"), 1, theme)
        # Owner's call, Dec 12: the version story moved up the page, to just before the seven parts.
        self.assertNotIn('<ol class="flow n5 dated">', block)
        self.assertLess(page.index("By hand, and now</h2>"), page.index("From a spreadsheet to the platform</h2>"))
        self.assertLess(page.index("From a spreadsheet to the platform</h2>"), page.index("The six parts</h2>"))
        story = page[page.index("From a spreadsheet to the platform</h2>"):page.index("The six parts</h2>")]
        steps = story[story.index('<ol class="flow n5 dated">'):story.index("</ol>")]
        self.assertEqual(steps.count("<li>"), 5)
        self.assertEqual(steps.count("<svg "), 5)

    def test_every_part_page_says_what_i_chose_and_what_i_turned_down(self):
        for part in self.config["platform"]["parts"]:
            page = self.pages[part["file"]]
            self.assertEqual(page.count("What I chose, and what I turned down</h2>"), 1, part["file"])
            block = page[page.index('<div class="chose">'):page.index("What went wrong, and what I do now</h2>")]
            self.assertGreaterEqual(block.count("<small>Chose</small>"), 3, part["file"])
            self.assertEqual(block.count("<small>Chose</small>"), block.count("<small>Turned down</small>"), part["file"])
            self.assertEqual(block.count("<small>Chose</small>"), block.count("<small>Why</small>"), part["file"])

    def test_a_claim_that_something_was_done_says_how_as_drawn_steps(self):
        for file, label in (
            ("platform-data-in.html", "How it stays that cheap"),
            ("platform-data-in.html", "How the capture works"),
            ("platform-web-app.html", "How the database decides"),
            ("platform-reports.html", "How one report gets made"),
            ("platform-spend.html", "How pacing decides"),
            ("platform-search-terms.html", "How the review runs"),
        ):
            page = self.pages[file]
            self.assertIn(label, page, file)
            steps = page[page.index(label):]
            steps = steps[steps.index('<ol class="flow'):steps.index("</ol>")]
            self.assertGreaterEqual(steps.count("<li>"), 3, f"{file} {label}")
            self.assertEqual(steps.count("<li>"), steps.count("<svg "), f"{file} {label}: every step has a drawing")
            self.assertEqual(steps.count("<li>"), steps.count("<b>"), f"{file} {label}: every step has a short name")

    def test_every_platform_link_lands_on_a_page_that_exists(self):
        for item in self.config["platform"]["pages"]:
            page = self.pages[item["file"]]
            for href in re.findall(r'href="([^"#:]+\.html)(?:#[^"]*)?"', page):
                self.assertIn(href, self.pages, f'{item["file"]} links to {href}')

    def test_a_platform_demo_says_its_clients_and_numbers_are_made_up(self):
        for item in self.config["platform"]["pages"]:
            page = self.pages[item["file"]]
            if 'class="pick"' in page or 'id="app"' in page:
                self.assertRegex(page, r"made[- ]up", item["file"])

    def test_the_platform_map_comes_before_the_reasons_and_the_failures(self):
        page = self.pages["platform.html"]
        # Owner's call, Dec 7: the map and the seven tiles come first. Where a model makes the call and the reasons sit under the tiles.
        # then: the tiles are their own section near the top, and where a model makes the call comes before the map,
        # because the people this page is for grade that judgment hardest.
        # Owner's call, Dec 11, late (the page felt cluttered): the page follows the story. The problem and the by hand
        # and now table come before the seven tiles. The empty video frame and the index in the middle of the page are gone.
        self.assertLess(page.index("The request, and the real problem</h2>"), page.index("By hand, and now</h2>"))
        self.assertLess(page.index("By hand, and now</h2>"), page.index('<div class="covers ptiles'))
        # Owner's call, Dec 12: the section on where a model makes the call also names the pattern each workflow
        # uses, and says plainly that no model plans its own steps.
        self.assertLess(page.index("Where a model makes the call</h2>"), page.index('id="patterns"'))
        self.assertLess(page.index('id="patterns"'), page.index("How it is put together</h2>"))
        # The card says what happens in plain words. The pattern's usual name is the small label above it.
        for pattern in ("Prompt chaining", "Evaluator and optimizer loop", "Routing"):
            self.assertIn(f"<small>{pattern}</small><h3>", page)
        # Each pattern is drawn, not only named.
        patterns = page[page.index('id="patterns"'):page.index("How it is put together</h2>")]
        # Owner's call, Dec 12: the whole section is one piece. Each kind has its count and its own drawing:
        # three pattern cards under Agents, then one card each for the AI tools and the automations.
        self.assertEqual(patterns.count('<svg class="dia"'), 5)
        # Owner's call, Dec 12 ("do what actually exists"): the automations count is the five that run. Four of
        # the nine in the Dec 6 count are switched off, simulated or blocked on every run, so they are not counted.
        # Later that day (owner: "no explanations?"): each automation is a row with a line on what it does.
        tags = page[page.index("<h3>Automations</h3>"):]
        tags = tags[tags.index('<dl class="krows">'):]
        tags = tags[:tags.index("</dl>")]
        # Later again (owner, reviewing the lines: remove the daily digest and the scheduled checks): three remain,
        # alerts, the tracking audit and budget pacing.
        self.assertEqual(tags.count("<dt>"), 3)
        self.assertEqual(tags.count("<dd>"), 3)
        for gone in ("Daily digest", "Scheduled checks"):
            self.assertNotIn(gone, page)
        self.assertNotIn('<ul class="ktags">', page)
        self.assertIn("run on three scheduled automations", self.pages["index.html"])
        for count, kind in (("3", "Agents"), ("8", "AI tools"), ("3", "Automations")):
            self.assertIn(f"<b>{count}</b><h3>{kind}</h3>", patterns)
        self.assertNotIn('<div class="ba kinds">', page)
        self.assertNotIn("Not used: a model that plans its own steps", page)
        self.assertNotIn('id="walkthrough"', page)
        # Owner's call, Dec 12: the same on the part pages. No strip of highlight numbers on any of the seven, and no
        # empty video frame on the reports page. The walkthrough is recorded once, on demo data, with the handover videos.
        for part in self.config["platform"]["parts"]:
            self.assertNotIn('<div class="nums"', self.pages[part["file"]], part["file"])
        self.assertNotIn('id="walkthrough"', self.pages["platform-reports.html"])
        self.assertNotIn('<div class="walk-frame"', self.pages["platform-reports.html"])
        # Owner's call, Dec 12: the reports page reads in five parts, result first: the result, what I built, how
        # it works, what I learned, the next build. One numbered line opens each part.
        reports = self.pages["platform-reports.html"]
        marks = [reports.index(f'<p class="part" id="part-{n}">') for n in range(1, 6)]
        self.assertEqual(marks, sorted(marks))
        self.assertEqual(reports.count('<p class="part"'), 5)
        self.assertLess(marks[0], reports.index("What changed</h2>"))
        self.assertLess(reports.index("What changed</h2>"), reports.index("The real screen</h2>"))
        # Later on Dec 12 (owner: why a next build part, and the redesign belongs higher): part 3 is the version
        # story, from a script on a sheet to the app, with the editor redesign under it. There is no next build part.
        self.assertLess(marks[2], reports.index("From a script on a sheet to the app</h2>"))
        self.assertLess(reports.index("From a script on a sheet to the app</h2>"), reports.index("The editor, redesigned</h2>"))
        self.assertLess(reports.index("The editor, redesigned</h2>"), marks[3])
        self.assertLess(marks[3], reports.index("How one report gets made</h2>"))
        self.assertNotIn("What I carry into the next build", reports)
        self.assertIn('<nav class="toc" data-n="5"', reports)
        # Dec 7: the index in the middle of the page went. Owner's go, Dec 12: an index at the top of the content, for
        # phones and narrower screens. A wide screen shows the side column and hides this one.
        self.assertEqual(page.count('<nav class="toc"'), 1)
        self.assertLess(page.index('<nav class="toc" data-n="8"'), page.index('<p class="part" id="part-1">'))
        self.assertLess(page.index('<div class="covers ptiles'), page.index("Where a model makes the call</h2>"), "the agent counts sit under the tiles")
        self.assertLess(page.index("Where a model makes the call</h2>"), page.index('id="hub"'))
        self.assertLess(page.index('id="hub"'), page.index("Why it is built the way it is</h2>"))
        self.assertLess(page.index("Why it is built the way it is</h2>"), page.index("What I learned</h2>"))
        # Nov 27: the platform page ends on what I learned. The failures and the next steps live on the six part pages.
        self.assertNotIn("What went wrong, and what I do now</h2>", page)
        self.assertNotIn("What is next</h2>", page)
        closing = page[page.index("What I learned</h2>"):page.index("</main>")]
        way_on = closing[closing.index('<nav class="pager"'):]
        for href in ("index.html#work", "case-conversion-stopped.html", "platform-data-in.html"):
            self.assertEqual(way_on.count(f'href="{href}"'), 1, href)
        self.assertIn('id="contact"', page[page.index("</main>"):])

    def test_the_platform_map_its_tiles_and_its_pages_are_the_same_six_things_in_the_same_order(self):
        parts = self.config["platform"]["parts"]
        page = self.pages["platform.html"]
        boxes = re.findall(r'<a class="rg" href="([^"]+)" aria-label="(\d)\. ([^"]+)"', page)
        self.assertEqual([(href, name) for href, _, name in boxes], [(part["file"], html.escape(part["name"])) for part in parts])
        self.assertEqual([number for _, number, _ in boxes], [str(i + 1) for i in range(len(parts))])
        for where in ("platform.html",):
            tiles = re.findall(r'<a class="wf-card cover-card" href="([^"]+)">.*?<b><i>(\d)</i>([^<]+)</b>', self.pages[where], re.S)
            self.assertEqual(tiles, [(part["file"], str(i + 1), html.escape(part["name"])) for i, part in enumerate(parts)], where)
        for part in parts:
            self.assertIn(part["file"], self.pages)
            self.assertTrue((build.GENERATOR / "covers" / f'pf-{part["slug"]}.svg').is_file(), part["slug"])

    def test_every_platform_part_page_has_a_breadcrumb_on_top_and_its_neighbours_at_the_bottom(self):
        parts = self.config["platform"]["parts"]
        for index, part in enumerate(parts):
            page = self.pages[part["file"]]
            self.assertEqual(page.count('<nav class="crumb"'), 1, part["file"])
            crumb = page[page.index('<nav class="crumb"'):]
            crumb = crumb[: crumb.index("</nav>")]
            self.assertIn(f"Part {index + 1} of {len(parts)}", crumb)
            self.assertIn('href="platform.html#hub"', crumb)
            self.assertLess(page.index('<nav class="crumb"'), page.index("<h1"), part["file"])
            self.assertNotIn('<section class="sits"', page)
            pager = page[page.index('<nav class="pager"'):]
            pager = pager[: pager.index("</nav>")]
            self.assertGreater(page.index('<nav class="pager"'), page.index("What went wrong, and what I do now"))
            self.assertIn('href="platform.html#hub"', pager)
            self.assertEqual('class="prev"' in pager, index > 0, part["file"])
            self.assertEqual('class="next"' in pager, index < len(parts) - 1, part["file"])
            if index > 0:
                self.assertIn(f'class="prev" href="{parts[index - 1]["file"]}"', pager)
            if index < len(parts) - 1:
                self.assertIn(f'class="next" href="{parts[index + 1]["file"]}"', pager)

    def test_no_page_is_left_over_from_an_earlier_layout(self):
        on_disk = {
            str(path.relative_to(build.PROOF)).replace("\\", "/")
            for path in build.PROOF.rglob("*.html")
            if "generator" not in path.relative_to(build.PROOF).parts
        }
        self.assertEqual(on_disk, set(self.pages))

    def test_real_screenshots_carry_the_platform_and_no_page_has_a_rebuilt_replica(self):
        page = self.pages["platform.html"]
        # Owner's call, Dec 7: most important first. The real screens come right after the numbers, before the story of the build.
        # Owner's call, Dec 7 (later): the three numbers are a strip under the summary, as on the part pages, then the seven tiles.
        # Owner's call, Dec 11, late: no number strip on this page. The seven tiles follow the summary directly.
        self.assertNotIn('<div class="nums" id="numbers"', page)
        self.assertLess(page.index('<dl class="tldr">'), page.index('<div class="covers ptiles'))
        self.assertLess(page.index('<div class="covers ptiles'), page.index('id="shots"'))
        # Dec 7, after reading how case studies get read: the hero screenshot shows the end result, so the gallery
        # follows the problem and the before and after, and comes before how it is put together.
        # then (same night, after the deeper research): the gallery goes near the end. The hero screenshot is the
        # proof up top, and the judgment sections come first.
        self.assertLess(page.index("Why it is built the way it is</h2>"), page.index('id="shots"'))
        self.assertLess(page.index('id="shots"'), page.index("What I learned</h2>"))
        self.assertIn("data-shot", page)
        self.assertIn('getElementById("shots")', page)
        self.assertNotIn('id="app"', page)
        for part in self.config["platform"]["parts"]:
            self.assertNotIn('id="app"', self.pages[part["file"]], part["file"])
            self.assertIn('class="rshot-frame"', self.pages[part["file"]]) if part["slug"] in ("web-app", "reports", "audit", "spend") else None
        for item in self.config["platform"]["pages"]:
            for token in ("$$APP", "$$TILES", "$$COVER", "$$START", "$$ONLY"):
                self.assertFalse(token in self.pages[item["file"]], f'{token} left in {item["file"]}')

    def test_every_project_and_platform_page_opens_with_problem_built_result(self):
        files = ["project.html"] + [item["file"] for item in self.config["platform"]["pages"]]
        for file in files:
            page = self.pages[file]
            top = page[page.index("<h1"):]
            top = top[: top.index("</dl>")]
            for label in ("<dt>Problem</dt>", "<dt>What I built</dt>", "<dt>Result</dt>"):
                self.assertEqual(top.count(label), 1, f"{file} {label}")

    def test_the_report_page_states_the_real_rule(self):
        page = self.pages["platform-reports.html"]
        self.assertIn("Code checks the numbers when the deck builds.", page)
        self.assertNotIn("build anyway", page.lower())

    def test_the_platform_screenshots_sit_in_the_dark_band(self):
        page = self.pages["platform.html"]
        block = page[:page.index('id="shots"')]
        self.assertTrue(block.rstrip().endswith('<div class="rshot"'))
        self.assertIn('<div class="cs-block band bleed">', block[block.rindex('<div class="cs-block'):])

    def test_the_platform_shows_real_screenshots_in_light_and_dark(self):
        page = self.pages["platform.html"]
        shots = re.findall(r'<img src="(img/platform/[^"]+)-light\.webp" class="l"', page)
        self.assertEqual(len(shots), 10)
        for shot in shots:
            self.assertIn(f'<img src="{shot}-dark.webp" class="d"', page)
            self.assertTrue((build.PROOF / f"{shot}-dark.webp").is_file(), shot)
        self.assertIn("made-up", page[page.index('id="shots"'):page.index("What I learned</h2>")])
        for file in ("platform-spend.html", "platform-web-app.html", "platform-reports.html"):
            self.assertIn('class="rshot-frame"', self.pages[file], file)

    def test_the_platform_shows_the_team_screens_in_the_one_gallery(self):
        # Owner, Dec 7 2026: the team gallery and the main gallery became one, and the separate system map section was cut.
        page = self.pages["platform.html"]
        self.assertNotIn('id="shots2"', page)
        self.assertNotIn("The whole system on one page", page)
        self.assertNotIn("img/platform/00-architecture.webp", page)
        block = page[page.index('id="shots"'):page.index("What I learned</h2>")]
        shots = re.findall(r'<img src="(img/platform/[^"]+\.webp)" class="[ld]" alt="[^"]+"', block)
        self.assertEqual(len(shots), 20, "ten screens, each in light and dark")
        self.assertEqual(sum(1 for shot in shots if shot.endswith("-dark.webp")), 10)
        self.assertEqual(block.count("data-shot="), 10)
        self.assertEqual(block.count("data-pane="), 10)
        self.assertEqual(block.count("data-pane=") - block.count(" hidden>"), 1, "one screen shows at a time")
        self.assertEqual(block.count("(demo data)"), 4)
        for name in ("Portfolio", "Timeline", "Alerts", "Workflows"):
            self.assertEqual(block.count(f'aria-pressed="false">{name}</button>'), 1, name)
        self.assertIn("made-up", block)
        for shot in shots:
            self.assertTrue((build.PROOF / shot).is_file(), shot)
        self.assertIn('getElementById("shots")', page)

    def test_the_projects_sit_in_a_carousel_with_named_tabs_and_arrows(self):
        home = self.pages["index.html"]
        work = home[home.index('<section class="sec band" id="work"'):home.index('<section class="sec" id="client-work"')]
        self.assertEqual(work.count('<div class="pcar" id="pcar">'), 1)
        track = work[work.index('<div class="pcar-track">'):]
        self.assertEqual(track.count("<article class=\"sys"), 2, "both projects are slides")
        self.assertLess(track.index('href="platform.html"'), track.index('href="project.html"'), "the live platform comes first")
        self.assertIn('<div class="pcar-nav" hidden>', work, "the controls show only when the script finds two projects")
        self.assertEqual(work.count('aria-label="Previous project"'), 1)
        self.assertEqual(work.count('aria-label="Next project"'), 1)
        self.assertIn(">Operations platform</button>", work)
        self.assertIn("scroll-snap-type:x mandatory", home)
        self.assertNotIn('class="pin"', work, "nothing here holds the screen still")

    def test_the_second_project_shows_on_the_home_page_only_when_it_is_switched_on(self):
        home = self.pages["index.html"]
        off = bool(self.config["project"].get("hidden"))
        for opening in ('<a class="hw" href="project.html"', '<article class="sys second lead-in"'):
            tag = home[home.index(opening):]
            tag = tag[: tag.index(">") + 1]
            self.assertEqual(tag.endswith(" hidden>"), off, opening)
        line = home[: home.index('href="project.html#map"')]
        line = line[line.rindex("<p"):]
        self.assertEqual('<p class="parts-h" hidden>' in line, off)
        self.assertIn(".hw[hidden],.sys[hidden],.parts-h[hidden]{display:none!important}", home)
        self.assertIn("project.html", self.pages)

    def test_the_part_pages_carry_the_counts_checked_on_nov_27(self):
        clean = self.pages["platform-clean.html"]
        self.assertIn("236 models and about 950 tests", clean)
        self.assertIn("78 staging, 72 marts, 73 audit, 9 watch, 4 ops", clean)
        self.assertEqual(69 + 61 + 73 + 9 + 3, 215)
        loads = self.pages["platform-data-in.html"]
        loads = loads[loads.index("What loads today</h2>"):loads.index("What I chose, and what I turned down</h2>")]
        self.assertEqual(loads.count("<dt>"), 5)
        # Owner's call, Dec 4: the page lists what loads and stops there. It does not list what is switched off.
        self.assertNotIn("paused", loads.lower())
        app = self.pages["platform-web-app.html"]
        door = app[app.index("A custom MCP server for the team"):app.index("It also tracks its own use</h2>")]
        self.assertIn("<dt>59 tools</dt><dd>37 read, 21 write and 1 starts a run.</dd>", door)
        self.assertEqual(37 + 21 + 1, 59)
        # Owner's call, Dec 12 ("why not just show the extra choice?"): no choice is folded away on a part page.
        for file in ("platform-clean.html", "platform-web-app.html", "platform-spend.html", "platform-search-terms.html", "platform-data-in.html", "platform-reports.html"):
            self.assertNotIn('class="more-rows"', self.pages[file], file)
            self.assertNotIn("more choice", self.pages[file], file)

    def test_the_home_page_has_no_scroll_through_tour_of_the_six_parts(self):
        home = self.pages["index.html"]
        self.assertNotIn('id="tour"', home)
        self.assertNotIn("tour-pin", home, "nothing on the home page holds the screen still while it scrolls")
        self.assertNotIn("See the six on the map</a></p>\n      <article", home)
        self.assertNotIn("parts, all live.", home, "the platform card's own button is the way in")

    def test_smooth_scrolling_is_one_pinned_version_on_every_page_that_animates(self):
        for path, page in self.pages.items():
            if "gsap.min.js" in page:
                self.assertEqual(page.count('<script src="https://unpkg.com/lenis@1.3.29/dist/lenis.min.js"></script>'), 1, path)
                self.assertEqual(len(re.findall(r"unpkg\.com/lenis@", page)), 1, path)

    def test_the_form_swap_case_study_is_gone(self):
        """Owner's call, Dec 4: the case study and its demo are removed. No page and no link to it anywhere."""
        for path, page in self.pages.items():
            self.assertNotIn("case-form-swap.html", page, path)
        self.assertNotIn("form swap", self.pages["index.html"].lower())

    def test_the_animated_diagrams_have_their_controls_and_agree_with_the_pages(self):
        # Owner's call, Dec 7: the one night walk-through belongs on the page about getting the data in, not the overview.
        page = self.pages["platform-data-in.html"]
        self.assertEqual(page.count('<div class="flowfig" data-flow="route">'), 1)
        self.assertNotIn('<div class="flowfig" data-flow="route">', self.pages["platform.html"])
        fig = page[page.index('<div class="flowfig" data-flow="route">'):page.index("Change history, before the API was open to me</h2>")]
        for part in ('class="flow-prev"', 'class="flow-play"', 'class="flow-next"', 'class="flow-dots"', 'aria-live="polite"', 'role="img" aria-label="'):
            self.assertEqual(fig.count(part), 1, part)
        app = self.pages["platform-web-app.html"]
        self.assertEqual(app.count('<div class="flowfig" data-flow="paths">'), 1)
        self.assertEqual(len(re.findall(r'<button type="button" data-r="(?:claude|app|deck)"', app)), 3)
        self.assertIn("About 950 tests guard 236 models", page, "the diagram quotes the same counts as the warehouse page")
        self.assertIn("236 models and about 950 tests", self.pages["platform-clean.html"])
        self.assertIn('matchMedia("(prefers-reduced-motion: reduce)")', page)

    def test_the_job_history_matches_the_dates_on_my_profile(self):
        home = self.pages["index.html"]
        jobs = home[home.index('id="experience"'):home.index('id="skills"')]
        rows = re.findall(r'<span class="when">([^<]+)</span>\s*<div><b>([^<]+)</b>', jobs)
        self.assertEqual(rows[:4], [
            ("Jul 2026 to now", "Marketing Operations Specialist"),
            ("Nov 2024 to Jun 2026", "PPC and SEO Specialist"),
            ("May 2024 to Oct 2024", "SEO Intern"),
            ("Jun 2023 to May 2024", "Webmaster"),
        ])
        about = home[home.index('id="about"'):]
        self.assertIn("data science, optimization and machine learning", about)

    def test_a_recording_on_a_page_is_a_file_that_exists(self):
        for path, text in self.pages.items():
            for src in re.findall(r'<source src="([^"]+)"', text):
                self.assertTrue((build.PROOF / Path(path).parent / src).resolve().is_file(), f"{path} plays {src}")

    def test_second_project_is_named_lead_pipeline(self):
        # Owner's call, Dec 12: "Marketing operations system" read as the same thing as the operations platform,
        # so the second project is "Lead pipeline" everywhere it is named.
        for path, text in self.pages.items():
            self.assertNotIn("arketing operations system", text, path)
            self.assertNotIn("arketing ops system", text, path)
        self.assertIn("Lead pipeline: every lead tracked, owned, nurtured and counted", self.pages["project.html"])
        self.assertIn(">Lead pipeline</b>", self.pages["index.html"])

    def test_every_nav_links_to_about(self):
        # Owner's call, Dec 12: About is in the nav on every page, and it lands on the home page's About section.
        self.assertIn('id="about"', self.pages["index.html"])
        for path, text in self.pages.items():
            if '<nav class="nav"' not in text:
                continue
            nav = text[text.index('<nav class="nav"'):]
            nav = nav[:nav.index("</nav>")]
            self.assertRegex(nav, r'<a href="(?:(?:\.\./)?index\.html)?#about">About</a>', path)

    def test_ai_tools_card_shows_as_many_tools_as_it_counts(self):
        # Owner's call, Dec 12: the card said 9 and showed six. The rows match the count.
        page = self.pages["platform.html"]
        rows = page[page.index('<dl class="krows">'):]
        rows = rows[:rows.index("</dl>")]
        # Later that day (owner, reviewing the lines: remove the morning brief): eight.
        self.assertEqual(rows.count("<dt>"), 8)
        self.assertIn("<b>8</b><h3>AI tools</h3>", page)
        self.assertNotIn("Morning brief", page)
        self.assertIn("Three agents and eight AI tools", self.pages["index.html"])

    def test_search_terms_page_reads_in_four_parts(self):
        # Owner's call, Dec 12: the search terms page gets the reports page's treatment, result first. Four parts,
        # not five: there is no version story on this page until the owner gives its dates.
        page = self.pages["platform-search-terms.html"]
        marks = [page.index(f'<p class="part" id="part-{n}">') for n in range(1, 5)]
        self.assertEqual(marks, sorted(marks))
        self.assertEqual(page.count('<p class="part"'), 4)
        order = ["What changed</h2>", "The eight steps in one search terms review</h2>", "What it may do, and what it may not</h2>",
                 "How the review runs</h2>", "What the review is told</h2>", "What I chose, and what I turned down</h2>",
                 "What went wrong, and what I do now</h2>"]
        at = [page.index(h) for h in order]
        self.assertEqual(at, sorted(at))
        self.assertLess(marks[0], at[0]); self.assertLess(at[0], marks[1]); self.assertLess(marks[1], at[1])
        self.assertLess(at[2], marks[2]); self.assertLess(marks[2], at[3]); self.assertLess(at[4], marks[3])
        self.assertLess(marks[3], at[5])
        self.assertIn("About 8 hours a client each month", page)
        self.assertIn("8 hours a client each month", self.pages["platform.html"], "the hours are the platform page's own")

    def test_every_platform_part_page_reads_in_numbered_parts(self):
        # Owner's call, Dec 12 ("did you update all the subpages too"): every part page is grouped the way the
        # reports page is, result first where the page has one, and ends on what I learned.
        want = {"platform-data-in.html": 4, "platform-clean.html": 5, "platform-web-app.html": 4,
                "platform-spend.html": 3, "platform-search-terms.html": 4, "platform-reports.html": 5}
        for file, n in want.items():
            page = self.pages[file]
            self.assertEqual(page.count('<p class="part"'), n, file)
            marks = [page.index(f'<p class="part" id="part-{k}">') for k in range(1, n + 1)]
            self.assertEqual(marks, sorted(marks), file)
            self.assertIn(f'<nav class="toc" data-n="{n}"', page, file)
            self.assertIn(f'<p class="part" id="part-{n}"><b>{n}</b>What I learned</p>', page, file)
            self.assertLess(marks[-1], page.index("What I chose, and what I turned down</h2>"), file)
            if n > 2:
                self.assertIn('<p class="part" id="part-1"><b>1</b>The result</p>', page, file)

    def test_cleaning_page_shows_the_models_and_tests_not_a_toy(self):
        # Owner's call, Dec 12 ("undersells, and the interactive is not great"): the page shows what changed, the
        # five model groups with their counts, what the tests catch and how a change ships. The toy build is gone.
        page = self.pages["platform-clean.html"]
        self.assertNotIn("Try it: break a load", page)
        self.assertNotIn('id="dag"', page)
        groups = dict(re.findall(r'<li><b>(\w+)</b><span class="mb-n">(\d+)</span>', page))
        self.assertEqual(groups, {"Staging": "78", "Marts": "72", "Audit": "73", "Watch": "9", "Ops": "4"})
        self.assertEqual(sum(int(n) for n in groups.values()), 236)
        # Later that day (owner: "who cares about the tests", the point is how it was built, the thinking, how it
        # works and what the business gets): no table of test counts. The page leads with what the team gained,
        # then where the tables are used, the design decisions, how it runs.
        self.assertNotIn("What the tests catch", page)
        order = ["What changed</h2>", "One set of tables, five uses</h2>", "Six design decisions</h2>", "The models, in five groups</h2>",
                 "The morning build</h2>", "How a change ships</h2>", "What I chose, and what I turned down</h2>"]
        at = [page.index(h) for h in order]
        self.assertEqual(at, sorted(at))

    def test_every_part_page_says_what_it_is_built_with(self):
        # Owner's call, Dec 12: the tech stack is on every part page, under the title.
        for file in ("platform-data-in.html", "platform-clean.html", "platform-web-app.html", "platform-reports.html",
                     "platform-search-terms.html", "platform-spend.html"):
            page = self.pages[file]
            self.assertEqual(page.count('<ul class="ktags stack" aria-label="Built with">'), 1, file)
        app = self.pages["platform-web-app.html"]
        runs = app[app.index("What it runs on</h2>"):app.index("How the database decides</h2>")]
        for piece in ("Next.js on Cloud Run", "Google sign-in", "Postgres", "BigQuery and dbt", "Claude API"):
            self.assertIn(piece, runs)

    def test_the_tracking_audit_has_no_page_of_its_own(self):
        # Owner's call, Dec 12: the tracking audit is weak as a page, so for now it is named on the platform page
        # (the automations card) and has no page. The platform has six parts, numbered 1 to 6 on the map.
        self.assertNotIn("platform-audit.html", self.pages)
        for path, text in self.pages.items():
            self.assertNotIn("platform-audit.html", text, path)
        page = self.pages["platform.html"]
        self.assertIn("<dt>Tracking audit</dt>", page)
        self.assertEqual(re.findall(r'<a class="rg" href="[^"]+" aria-label="(\d)\.', page), ["1", "2", "3", "4", "5", "6"])
        self.assertNotIn("seven parts", page)

    def test_data_and_app_pages_lead_with_what_changed_and_the_design(self):
        # Owner's call, Dec 12 ("go"): the data and web app pages get the cleaning page's treatment. Each opens
        # on a before and now table, and names its design decisions with what each does for the team.
        for file in ("platform-reports.html", "platform-search-terms.html", "platform-spend.html"):
            page = self.pages[file]  # every part page opens on what changed
            self.assertLess(page.index('<p class="part" id="part-1">'), page.index("What changed</h2>"), file)
            self.assertLess(page.index("What changed</h2>"), page.index('<p class="part" id="part-2">'), file)
        for file in ("platform-data-in.html", "platform-web-app.html", "platform-clean.html"):
            page = self.pages[file]
            self.assertLess(page.index('<p class="part" id="part-1">'), page.index("What changed</h2>"), file)
            self.assertLess(page.index("What changed</h2>"), page.index('<p class="part" id="part-2">'), file)
            self.assertIn("<span>The decision</span><span>What it does for the team</span>", page, file)
            self.assertLess(page.index("design decisions</h2>"), page.index("What I chose, and what I turned down</h2>"), file)

    def test_part_pages_do_not_compare_the_platform_with_its_own_earlier_versions(self):
        # Owner's call, Dec 12: a reader has no reference for an earlier version, so "it reads less data than it
        # used to" means nothing to them. Cost is stated as what it costs, next to what the usual route costs.
        for file in ("platform-data-in.html", "platform-clean.html", "platform-web-app.html"):
            page = self.pages[file]
            head = page[:page.index("What I chose, and what I turned down</h2>")]
            self.assertIsNone(re.search(r"\d+(?:\.\d+)? GB", head), file)
            self.assertNotIn("% less", head, file)
        data = self.pages["platform-data-in.html"]
        self.assertIn("It runs for under $20 a month</h2>", data)
        self.assertIn("Under $20 a month for everything.", data)
        self.assertNotIn("My first version read", data)

    def test_pages_have_a_side_menu_and_nothing_folds(self):
        # Owner's call, Dec 12 (the part pages "are a bit long"): the numbered parts folded in the browser.
        # Later that day (owner: "I just don't like the collapsible", a side menu with links to the sections, on
        # all pages): nothing folds. The script builds a menu of the page's sections and marks the one on screen.
        # Later again (owner sent a docs page as the model): on a wide screen the menu is a column down the left of
        # the page, with the headings inside each section, and it scrolls by itself.
        script = (build.GENERATOR / "templates" / "script.js").read_text(encoding="utf-8")
        css = (build.GENERATOR / "templates" / "style.css").read_text(encoding="utf-8")
        self.assertIn('nav.className = "pmenu"', script)
        self.assertIn('main.querySelectorAll("p.part")', script)
        self.assertIn('main.querySelectorAll("h2")', script)
        for gone in ("part-body", "part-t", "toc-all"):
            self.assertNotIn(gone, script, gone)
            self.assertNotIn(gone, css, gone)
        self.assertIn(".pmenu{display:none!important}.has-pmenu body{padding-left:0!important}", css, "not in print")
        # Later again (research on how the pattern is usually set up, owner's go): the column sits right beside the
        # content, starts level with the first section, and shows only on a wide screen. There is no floating button.
        # Below that width the index at the top of the page shows; on a wide screen it is hidden, so it is not said twice.
        wide = css[css.index("@media (min-width:1360px){\n  :root{--pm:280px}"):]
        self.assertIn(".has-pmenu body{padding-left:var(--pm)}", wide)
        self.assertIn(".has-pmenu main .toc{display:none}", wide)
        self.assertIn("left:max(0px,calc((100vw - var(--pm) - 78rem)/2))", wide)
        self.assertIn("overflow-y:auto", wide)
        self.assertIn("marks[0].getBoundingClientRect().top", script)
        self.assertNotIn("pmenu-btn", script + css)
        # Owner, Dec 12: the footer band was pushed right by the column. It runs the full width again.
        self.assertIn(".has-pmenu .contact{position:relative;z-index:16;margin-left:calc(-1 * var(--pm));padding-left:var(--pm)}", wide)
        # Owner's go, Dec 12: a page with no index of its own (the Roadwren brief and rules, the colophon) gets one at
        # the top of its content from the same script, so phones have it on every long page.
        self.assertIn('if (!main.querySelector(".toc")) {', script)
        for file in ("platform.html", "platform-data-in.html", "platform-clean.html", "platform-web-app.html", "platform-reports.html",
                     "platform-search-terms.html", "platform-spend.html"):
            page = self.pages[file]
            self.assertNotIn(' hidden', page[page.index('<p class="part" id="part-1">'):page.index('<p class="part" id="part-2">')], file)

    def test_lead_pipeline_part_pages_read_in_three_numbered_parts(self):
        # Owner's call, Dec 12: after the platform pages, the lead pipeline pages get the same shape. Three numbered
        # parts that fold in the browser: overview, how I designed it, how it works. (A fourth, the proof, was cut.)
        for item in self.config["builds"]:
            page = self.pages[f'builds/{item["slug"]}.html']
            marks = [page.index(f'<p class="part" id="part-{n}">') for n in range(1, 4)]
            self.assertEqual(marks, sorted(marks), item["slug"])
            self.assertEqual(page.count('<p class="part"'), 3, item["slug"])
            self.assertLess(marks[0], page.index("<h2>What it is</h2>"), item["slug"])
            # The review of Dec 12: a one-row "what runs itself" table said nothing on a part page. The overview keeps the full one.
            self.assertNotIn('id="split"', page, item["slug"])
            self.assertNotIn("answer key", page, item["slug"] + ": nothing reads like graded coursework")
            self.assertLess(marks[1], page.index('<h2 id="why-it-is-built-this-way">'), item["slug"])
            self.assertLess(page.index('<h2 id="why-it-is-built-this-way">'), marks[2], item["slug"] + ": the design comes before how it works")
            self.assertIn('<p class="part" id="part-3"><b>3</b>How it works</p>', page, item["slug"])
            self.assertEqual(page.count('<ul class="ktags stack" aria-label="Built with">'), 1, item["slug"])
            self.assertIn('<nav class="toc" data-n="3"', page, item["slug"])
            self.assertIn('<div class="prose wide">', page, item["slug"] + ": the design cards use the full width")

    def test_lead_pipeline_overview_names_the_skill_each_part_shows(self):
        # The review of Dec 12, for a recruiter: each of the five tiles names the skill it shows, and the page
        # does not talk about answer keys or grading.
        page = self.pages["project.html"]
        for skill in ("Conversion tracking and consent", "CRM routing and attribution", "Marketing automation", "Monitoring and alerts", "Revenue reporting in SQL"):
            self.assertEqual(page.count(f'<span class="skill">{skill}</span>'), 1, skill)
        self.assertNotIn("answer key", page)
        self.assertNotIn("graded", page)
        self.assertIn('id="split"', page, "the overview keeps the what runs itself table")

    def test_every_lead_pipeline_part_says_what_changes_at_a_real_company(self):
        # Owner's call, Dec 12: "if this was a real company, here is the different setup". Every part page has the
        # table the routing page already had: here, at a real company, why.
        for item in self.config["builds"]:
            page = self.pages[f'builds/{item["slug"]}.html']
            self.assertEqual(page.count("What I would do differently at a real company</h2>"), 1, item["slug"])
            block = page[page.index("What I would do differently at a real company</h2>"):page.index('<p class="part" id="part-3">')]
            self.assertIn("<th>Here</th><th>At a real company</th><th>Why</th>", block, item["slug"])
            self.assertGreaterEqual(block.count("<tr><td>"), 2, item["slug"])

    def test_client_pages_show_numbers_only_where_my_employer_has_a_case_study(self):
        # Owner's call, Dec 12: the three client pages that rest on an Upgrow case study keep their strip of headline
        # numbers ("we can post the numbers"). The two unnamed client pages have none. Every client page has a row
        # of tags under its title.
        for case in self.config["cases"]:
            page = self.pages[case["file"]]
            self.assertEqual(page.count('<ul class="ktags stack" aria-label="Tools and work">'), 1, case["file"])
            named = case["file"] in ("case-revver.html", "case-eventmobi.html", "case-huddle.html")
            self.assertEqual('<div class="nums">' in page, named, case["file"])
        revver = self.pages["case-revver.html"]
        self.assertEqual(revver.count("“book a demo” to “try it”"), 1, "the ad rewrite is told once")

    def test_platform_overview_reads_in_eight_numbered_parts(self):
        # Owner's call, Dec 12 ("yeah shorten it"): the platform overview reads in numbered parts like its sub-pages.
        # The by-hand step list is cut here (the reports page has it).
        # Later that day: the problem and the result are separate parts, the third problem card says how the first
        # job was picked (it was about the report deck, and this page is about the whole platform), the result names
        # the time and the one warehouse, the ownership line says it was built with Claude Code, and the three agents
        # sit in a card like the AI tools and the automations.
        page = self.pages["platform.html"]
        names = ["The problem", "The result", "Version by version", "What I built", "How it works", "How I designed it", "The screens", "What I learned"]
        marks = [page.index(f'<p class="part" id="part-{n}"><b>{n}</b>{name}</p>') for n, name in enumerate(names, 1)]
        self.assertEqual(marks, sorted(marks))
        self.assertEqual(page.count('<p class="part"'), 8)
        heads = ["The request, and the real problem</h2>", "By hand, and now</h2>", "From a spreadsheet to the platform</h2>", "The six parts</h2>",
                 "Where a model makes the call</h2>", "How it is put together</h2>", "Why it is built the way it is</h2>", "What it looks like</h2>", "What I learned</h2>"]
        at = [page.index(h) for h in heads]
        self.assertEqual(at, sorted(at), "the sections keep their order")
        self.assertLess(at[0], marks[1]); self.assertLess(marks[1], at[1])
        self.assertNotIn("Pull three months from every ad platform and the CRM", page)
        # Quarterly reviews lead the before and after table, as on the reports page.
        table = page[page.index("By hand, and now</h2>"):page.index('<p class="part" id="part-3">')]
        self.assertLess(table.index("Quarterly reviews</b>"), table.index("Monthly reports</b>"))
        self.assertIn("The deck takes about 15 minutes.", table)
        self.assertIn("The deck takes about 15 minutes.", self.pages["platform-reports.html"])
        problem = page[at[0]:marks[1]]
        self.assertIn("Which job is worth building first?", problem)
        self.assertNotIn("What does the finished client slide need?", page)
        tldr = page[page.index('<dl class="tldr">'):page.index('<div class="own-row">')]
        self.assertIn("about 13 hours a client each month", tldr)
        self.assertIn("one warehouse", tldr)
        self.assertIn("built it with Claude Code", page)
        self.assertNotIn("every part of it myself", page)
        self.assertIn('<div class="kg boxed" id="patterns">', page)

    def test_the_site_has_the_three_files_ai_search_and_crawlers_read(self):
        # Owner's go, Dec 12 ("just add everything now"): a robots file that lets the AI crawlers in and names the
        # sitemap, a sitemap of every page, a short summary file for a language model, and structured data on every
        # page. The pages still say noindex until the owner lifts it; that is one line and his call.
        files = build.site_files(self.pages)
        site = self.config["site"].rstrip("/")
        for name, text in files.items():
            self.assertEqual((build.PROOF / name).read_text(encoding="utf-8"), text, name)
        self.assertIn("User-agent: *\nAllow: /", files["robots.txt"])
        for bot in ("GPTBot", "OAI-SearchBot", "ClaudeBot", "PerplexityBot", "Google-Extended"):
            self.assertIn(f"User-agent: {bot}\nAllow: /", files["robots.txt"])
        self.assertIn(f"Sitemap: {site}/sitemap.xml", files["robots.txt"])
        listed = re.findall(r"<loc>(.*?)</loc>", files["sitemap.xml"])
        self.assertEqual(len(listed), len(self.pages) - 1, "every page but the 404")
        self.assertEqual(listed[0], site + "/")
        self.assertTrue(files["llms.txt"].startswith("# Max Pickard\n\n> "))
        for path in self.pages:
            if path not in ("404.html", "index.html"):
                self.assertIn(f"]({site}/{path}): ", files["llms.txt"], path)
        self.assertLess(files["llms.txt"].index("/platform.html)"), files["llms.txt"].index("/platform-clean.html)"))
        for path, page in self.pages.items():
            self.assertEqual(page.count('<script type="application/ld+json">'), 0 if path == "404.html" else 1, path)
            self.assertIn("noindex", page, path)

    def test_no_em_dashes(self):
        for path, text in self.pages.items():
            self.assertNotIn(chr(0x2014), text, path)


if __name__ == "__main__":
    unittest.main()
