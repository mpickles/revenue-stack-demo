"""Builds the proof site: the home page and one write-up page per build.

Each write-up page is made from that build's README, so a write-up is written once.
The tile text for the home page is in builds.json. The diagrams are the SVG files
in diagrams/. The finished pages are plain HTML files and are committed.

    python proof/generator/build.py           writes the pages
    python proof/generator/build.py --check   changes nothing, fails if a page is out of date
"""

import hashlib
import html
import json
import posixpath
import re
import sys
from pathlib import Path
from string import Template

from markdown_it import MarkdownIt

GENERATOR = Path(__file__).resolve().parent
PROOF = GENERATOR.parent
REPO_ROOT = PROOF.parent

# The words a README may use on its "Status:" line, and how each one is shown.
STATUSES = {
    "planned": ("Planned", "is-planned"),
    "in progress": ("In progress", "is-active"),
    "live": ("Live", "is-live"),
}


def load_config():
    return json.loads((GENERATOR / "builds.json").read_text(encoding="utf-8"))


def read_status(readme_text):
    """Returns the status word from the README's 'Status: ...' line."""
    match = re.search(r"^Status:\s*(planned|in progress|live)\b", readme_text, re.MULTILINE | re.IGNORECASE)
    if not match:
        raise ValueError("README has no line starting with 'Status: planned', 'Status: in progress' or 'Status: live'")
    return match.group(1).lower()


def github_url(repo, path):
    """A folder opens as a tree on GitHub and a file as a blob."""
    kind = "tree" if (REPO_ROOT / path).is_dir() else "blob"
    return f"{repo}/{kind}/main/{path}"


def is_relative(href):
    return not re.match(r"^([a-z][a-z0-9+.-]*:|#|/)", href, re.IGNORECASE)


def render_readme(readme_text, readme_path, repo):
    """Turns a README into (title, body HTML).

    Three things change on the way: the first heading becomes the page title,
    mermaid blocks are dropped because the page shows its own diagram, and
    links to other files in the repo are pointed at GitHub.
    """
    md = MarkdownIt("commonmark", {"html": False}).enable("table")
    md.add_render_rule("table_open", lambda *args: '<div class="tw"><table>\n')
    md.add_render_rule("table_close", lambda *args: "</table></div>\n")
    tokens = md.parse(readme_text)

    title = None
    kept = []
    i = 0
    while i < len(tokens):
        token = tokens[i]
        if title is None and token.type == "heading_open" and token.tag == "h1":
            title = tokens[i + 1].content
            i += 3  # heading_open, inline, heading_close
            continue
        if token.type == "fence" and token.info.strip() == "mermaid":
            i += 1
            continue
        kept.append(token)
        i += 1
    if title is None:
        raise ValueError(f"{readme_path} has no '# ' heading to use as the page title")

    readme_dir = posixpath.dirname(readme_path)
    for token in kept:
        for child in token.children or []:
            if child.type == "link_open":
                href = child.attrGet("href")
                if href and is_relative(href):
                    target = posixpath.normpath(posixpath.join(readme_dir, href))
                    child.attrSet("href", github_url(repo, target))

    return title, md.renderer.render(kept, md.options, {})


def case_cards_html(cases):
    """The client work cards on the home page. Each shows, small, the picture its page opens on."""
    # The newest case leads: the one named ahead of its published study, then the published ones, then the unnamed ones.
    order = sorted(cases, key=lambda c: 0 if c.get("pending") else 1 if c.get("published") else 2)
    out = ['<div class="case-cards" data-stagger>']
    for case in order:
        body = (GENERATOR / "templates" / "cases" / case["file"]).read_text(encoding="utf-8")
        start = body.index("<svg", body.index('<figure class="cs-hero"'))
        svg = body[start:body.index("</svg>", start) + 6]
        svg = re.sub(r' role="img" aria-label="[^"]*"', ' aria-hidden="true"', svg, count=1)
        if case.get("card_figures") is False:  # the card shows the picture's shape, never its numbers
            svg = re.sub(r"<text[^>]*>[^<]*\d[^<]*</text>", "", svg)
        # An unnamed client gets no label: the card does not volunteer that a name is missing.
        note = "Published" if case.get("published") else ""
        note = f"<span>{note}</span>" if note else ""
        out.append(f'  <a class="cover-card case-card" href="{case["file"]}"><span class="cs-hero thumb" data-reveal>{svg}</span>'
                   f'<span class="body"><b>{html.escape(case["card"], quote=False)}</b>'
                   f'<span class="meta"><span>{html.escape(case["kind"])}</span>{note}</span></span></a>')
    out.append("</div>")
    return "\n".join(out)


def indent(text, spaces):
    pad = " " * spaces
    return "\n".join(pad + line if line else line for line in text.splitlines())


def template(name):
    return Template((GENERATOR / "templates" / name).read_text(encoding="utf-8"))


# Each build diagram can be walked step by step: the box a step is about (the start of its title), and what happens there.
DIAGRAM_STEPS = {
    "takes-gtm": [
        ("A demo request", "Someone fills in a form and sales calls them. Between the two are twelve steps in four groups."),
        ("On the site", "Before a lead exists. Consent is asked first, the ad click waits in memory until the visitor agrees, and the form carries it to both CRMs."),
        ("Routing the lead", "Fleet size sets the stage, the queue and the value. A missing size waits for a person, a known company goes to its owner, and a fleet under 20 goes to nurture."),
        ("When it stalls", "An MQL that nobody took in time is flagged. A routing failure has one named owner."),
        ("Checks", "The click stays on the record when the lead becomes a deal. Every hour a test lead goes through the real form.")],
    "takes-by-hand": [
        ("A client report", "One client's report by hand, the way the quarterly review was built. Eleven steps in four groups."),
        ("Pull", "Three exports: the campaign report from Google Ads, the same from Microsoft Ads, and the leads from HubSpot."),
        ("Combine", "Everything goes into one sheet by month. Then each period is compared: month over month, quarter over quarter, year over year."),
        ("Look back", "The task log and past meeting notes say what the team did and when. Then the numbers before and after each change are compared by eye."),
        ("The deck", "The numbers go into slides. Then the story is written, and the deck goes through rounds of edits until it is right.")],
    "takes-search-terms": [
        ("A search terms review", "Review the search terms and add the bad ones as negatives. That is eight steps in four groups."),
        ("Gather", "Rules, run by code. The window starts where the last review ended, every term comes in with its numbers, and terms already handled are dropped."),
        ("Judge", "The one judgment. The model labels each term that is left: exclude, add, watch, your call or no action."),
        ("Check", "Rules again. A term that converted is never excluded, the labels become a review sheet, and an empty run sends nothing."),
        ("Act", "The lead reads the sheet and adds the negatives in the ad platform.")],
    "takes-audit": [
        ("A tracking audit", "Checking that the tags fire is eleven steps in four groups."),
        ("Read", "Every night code reads each client's ad accounts, tag containers and site."),
        ("Check", "The checks run in a fixed order, from settings to click IDs, then lead counts within 10%. A finding needs proof, and paused tags are skipped."),
        ("Report", "One row per client per rule. A fix arrives as an import file plus written steps."),
        ("Decide", "A person marks each finding, starts any test that touches a live site, and makes every fix. The auditor never publishes.")],
    "tracked-site": [
        ("Landing with", "A visitor lands from an ad. The click ID and the UTM values arrive in the address."),
        ("Consent banner", "Every consent signal starts as denied, before any tag loads. The click ID waits in memory."),
        ("Nothing stored", "On Reject nothing is stored, and requests to Google are marked denied."),
        ("Click ID stored", "On Accept the click ID is written to a first-party cookie."),
        ("Form submit", "On submit the hidden fields are filled. The click ID goes with the form only if the visitor agreed."),
        ("One generate_lead", "One generate_lead event goes to GA4, counted once per form fill."),
        ("Lead API", "The lead API writes the contact to HubSpot, with the click ID on it.")],
    "nurture-sync": [
        ("Form fill", "The form writes a lead to Salesforce and a contact to HubSpot."),
        ("Salesforce sets", "Salesforce Flows set the stage from the fleet size."),
        ("Nurture, for", "A lead in Nurture, a fleet under 20, is the one the emails are for."),
        ("Sync to HubSpot", "The sync carries the stage to HubSpot within minutes. Salesforce wins on every field."),
        ("Email 1", "Five emails go out over 90 days."),
        ("Still in Nurture", "Before every email after the first, the stage is checked again. If the fleet grew, the stage changed or they unsubscribed, the contact leaves and the reason is recorded.")],
    "monitoring": [
        ("Hourly browser", "Every hour a browser fills in the real demo form with a test lead, the way a visitor would."),
        ("Lead read", "A second check reads that lead in Salesforce. If it is missing or stale, that is an alert."),
        ("Daily tracking", "Once a day a watchdog reads the new form leads and flags any that lost a click ID or a consent time."),
        ("Alert in Slack", "Either check posts to Slack, and only when something is wrong. A clean run stays silent.")],
    "brief-bands": [
        ("Fleet size", "The demo form asks one question that decides everything: how many vehicles do you run?"),
        ("Nurture Queue", "Under 20 vehicles: saved, never blocked. No sales call. The lead gets five emails over 90 days instead."),
        ("Small Business Queue", "20 to 49 vehicles: worth at least $4,560 a year, 20 vehicles at $19 a month."),
        ("Mid-market Queue", "50 to 499 vehicles: worth $11,400 to $45,600 a year, on the cheapest plan."),
        ("Enterprise Queue", "500 and up: worth $114,000 a year or more. At 1,000+ the deal is priced by hand.")],
    "brief-stages": [
        ("New", "Saved but not judged yet: no fleet size, or a free email address that needs a person to look."),
        ("MQL", "Asked for a demo, runs 20 or more vehicles and used a business email. The Flow sets it."),
        ("Working", "A rep took it from the queue and replied. The reply has to land within one business day."),
        ("SQL", "A rep confirmed it on a call: the fleet fits, the problem is real, a next step is agreed."),
        ("Opportunity", "Only an SQL can convert, so every deal has passed through Working and SQL."),
        ("Nurture", "Real but too small, or not now. Emails, not calls. If they ask again and fit, they come back as MQL."),
        ("Disqualified", "Will never be a customer: spam, a competitor, a student. A reason is required, and it never leaves.")],
}


NUMBER_WORDS = {4: "four", 5: "five", 6: "six", 7: "seven", 8: "eight"}


def brief_extras(body):
    """The brief's pictures: the live site under the company, and two stepped diagrams for the rules that decide a lead."""
    def fig(name):
        return f'<div class="figure" data-steps="{html.escape(json.dumps(DIAGRAM_STEPS[name]))}">\n' + diagram(name) + "\n</div>\n"
    shot = (
        '<a class="company-shot frame brief-shot" href="https://roadwren-demo.vercel.app" aria-label="Open the Roadwren site">'
        '<span class="frame-bar" aria-hidden="true"><i></i><i></i><i></i><span>roadwren-demo.vercel.app</span></span>'
        '<img class="l" src="img/roadwren-site/home-light.webp" width="1440" height="860" loading="lazy" alt="The Roadwren home page: the headline Know where every van is, a fleet size picker, and a street map with vans on their routes">'
        '<img class="d" src="img/roadwren-site/home-dark.webp" width="1440" height="860" loading="lazy" alt="The Roadwren home page in dark mode, with the same headline, fleet size picker and street map">'
        "</a>\n"
    )
    after = {"<h2>1. The company</h2>\n": shot, "<h2>3. The one qualifying question</h2>\n": fig("brief-bands"), "<h2>4. Lead stages</h2>\n": fig("brief-stages")}
    for heading, extra in after.items():
        assert body.count(heading) == 1, heading
        body = body.replace(heading, heading + extra)
    return body


# The brief page carries the doc's first four sections. The rest go on the rulebook page.
BRIEF_SPLIT = 4


def diagram(name):
    return (GENERATOR / "diagrams" / f"{name}.svg").read_text(encoding="utf-8").strip()


def link_url(link, repo):
    return link["url"] if "url" in link else github_url(repo, link["path"])




# Part pages whose drawing is a Hairline figure, in templates/figures/<name>.js. The read-out under it names what the
# pointer is on (the labels live in hairline-host.js).
HL_MARK = "  <!--hairline-->\n"  # where a page's figure scripts go, filled in once the page is complete
FIGURES = set()  # owner, Dec 5: the 3D figures on page tops and cards were confusing; back to the flat drawings


# Explainer figures: a Hairline figure beside its list. Each row names a part (title, then what happens there); pointing
# at a row or at the part lights both, and the read-out under the drawing says the row again.
FLOWS = {}  # name: [(key, title, what happens there)]; none in use since the owner kept the flat diagrams
FLOW_CAPTIONS = {}
FLOW_LINKS = {}  # rows that link to a page, by figure
# The build pages whose diagram is now one of these.
BUILD_FLOWS = {}  # owner, Dec 5: the build pages keep their flat diagrams, drawn in lean lines


def flow_html(name):
    links = FLOW_LINKS.get(name, {})
    title = lambda k, t: f'<a href="{links[k]}">{html.escape(t)}</a>' if k in links else html.escape(t)
    items = "".join(f'<li data-k="{html.escape(k)}"><b>{title(k, t)}</b><span>{html.escape(d)}</span></li>' for k, t, d in FLOWS[name])
    plain = " plain" if name in FLOW_LINKS else ""  # rows that carry their own numbers lose the counter
    return (f'<figure class="hl-row flow-fig{plain}"><ol class="hl-legend">{items}</ol>'
            f'<div class="hl-side"><div data-hl-stage="{name}" tabindex="0"></div><p class="hl-read" aria-live="polite"></p>'
            + (f'<figcaption>{html.escape(FLOW_CAPTIONS[name])}</figcaption>' if name in FLOW_CAPTIONS else "") + '</div></figure>')


def figure_html(name):
    """A Hairline figure on top of a part page, with its read-out under it. The drawing carries the tile's name, so the
    tile on the platform page still grows into it."""
    return (f'<figure class="page-fig"><div data-hl-stage="{name}" tabindex="0" style="view-transition-name:cover-{name}"></div>'
            '<figcaption class="hl-read" aria-live="polite"></figcaption></figure>')


def cover(name, grows=False):
    """A card's drawing. Where the part has a Hairline figure, the card shows the same figure, small and still (no tour,
    no run), so the card and the page it opens match and the card grows into the page's figure.
    Otherwise a drawn cover, kept as an SVG file in covers/. With grows, it carries a name the browser uses to
    grow it from a card into the top of the page it opens (same name on both pages)."""
    if name in FIGURES:
        vt = f' style="view-transition-name:cover-{name}"' if grows else ""
        return f'<span class="art hl-card"><span data-hl-stage="{name}" data-hl-still{vt}></span></span>'
    art = (GENERATOR / "covers" / f"{name}.svg").read_text(encoding="utf-8").strip()
    if grows:
        art = art.replace('<svg class="art"', f'<svg class="art" style="view-transition-name:cover-{name}"', 1)
    return art


def card_html(build, status):
    """One part of the project on the home page: its cover, what it does, where it stands and what it is built with."""
    e = html.escape
    text, css = STATUSES[status]
    off = " off" if status == "planned" else ""
    return (
        f'<a class="cover-card{off}" href="builds/{build["slug"]}.html">{cover(build["slug"], grows=True)}'
        f'<span class="body"><b>{e(build["card_title"])}</b>'
        f'<span class="meta"><span class="status {css}">{text}</span><span>{e(build["tools"])}</span></span></span></a>'
    )


def bullets(items):
    return "".join(f"<li>{html.escape(item)}</li>" for item in items)


def summary_html(summary, tools):
    """The short version at the top of a write-up: what I did, then three bullets each for the problem, the build and the choices."""
    e = html.escape
    strip = (
        '    <dl class="cs-strip">\n'
        f'      <div><dt>What I did</dt><dd>{e(summary["did"])}</dd></div>\n'
        f'      <div><dt>Built with</dt><dd>{e(tools)}</dd></div>\n'
        "    </dl>"
    )
    cols = (
        '    <div class="cs-cols" data-stagger>\n'
        f'      <section><h2>The problem</h2><ul>{bullets(summary["problem"])}</ul></section>\n'
        f'      <section><h2>What I built</h2><ul>{bullets(summary["built"])}</ul></section>\n'
        f'      <section><h2>Three choices</h2><ul>{bullets(summary["choices"])}</ul></section>\n'
        "    </div>"
    )
    return strip, cols


def project_facts_html(project, statuses):
    """The facts beside the project on the home page. A result or a recording gets a row only once it exists."""
    e = html.escape
    status = statuses[0] if len(set(statuses)) == 1 else "in progress"
    text, css = STATUSES[status]
    rows = [f'<div><dt>Status</dt><dd><span class="status {css}">{text}</span></dd></div>']
    if project.get("headline"):
        rows.append(f'<div><dt>Result</dt><dd>{e(project["headline"])}</dd></div>')
    rows.append(f'<div><dt>Built with</dt><dd>{e(project["built_with"])}</dd></div>')
    if project.get("recording"):
        rows.append(f'<div><dt>Watch</dt><dd><a href="{e(project["recording"])}">Two-minute walkthrough</a></dd></div>')
    return "\n".join(rows)


def portrait_html():
    """The photo beside the name. Nothing is drawn until proof/img/portrait.webp exists."""
    if not (PROOF / "img" / "portrait.webp").is_file():
        return ""
    return '        <img class="portrait" src="img/portrait.webp" alt="Max Pickard" width="608" height="760">\n'


def notes_html(notes):
    """The Notes section lists only notes that are written (they have an href). With none, there is no section."""
    e = html.escape
    written = [n for n in notes if n.get("href")]
    if not written:
        return ""
    items = "\n".join(f'        <li><a href="{e(n["href"])}"><b>{e(n["title"])}</b></a></li>' for n in written)
    return (
        '    <section class="sec" id="notes"><div class="wrap">\n      <h2>Notes</h2>\n'
        '      <p class="sub">Short write-ups of things I worked out while building.</p>\n'
        f'      <ul class="notes-list" data-stagger>\n{items}\n      </ul>\n    </div></section>\n\n'
    )


def journey_html(project, builds, status_of):
    """The lead's path on the project page: one stop per part, in the order a lead meets them."""
    e = html.escape
    stops, data = [], []
    last = len(project["journey"]) - 1
    for index, step in enumerate(project["journey"]):
        text, css = STATUSES[status_of[step["slug"]]]
        stops.append(
            f'<button type="button" class="stop" data-step="{index}">{cover(step["slug"], grows=True)}'
            f'<span class="stop-cap"><b><i>{index + 1}</i>{e(step["short"])}</b></span></button>'
            + ('<div class="link"><i class="ln"></i></div>' if index < last else "")
        )
        data.append({
            "slug": step["slug"], "name": step["name"], "why": step["why"], "gets": step["gets"],
            "out": step["hands_on"], "status": text, "css": css,
        })
    # "</" must not appear inside a script element, even as data.
    return "\n".join(stops), json.dumps(data).replace("</", "<\\/")


def crumb_html(home, parent_href, parent, here, total):
    """Where this page sits, said once at the very top: the way home, the project it belongs to, and which part it is."""
    e = html.escape
    return (
        '<nav class="crumb" aria-label="Breadcrumb">'
        f'<a href="{home}">Work</a><span aria-hidden="true">/</span>'
        f'<a href="{parent_href}">{e(parent)}</a><span aria-hidden="true">/</span>'
        f'<span aria-current="page">Part {here} of {total}</span></nav>'
    )


def sits_html(project, slug):
    """The breadcrumb on a part's write-up: the project it belongs to and which part it is."""
    order = [step["slug"] for step in project["journey"]]
    return "    " + crumb_html("../index.html#work", "../project.html", "Lead pipeline", order.index(slug) + 1, len(order))


def platform_tiles_html(platform):
    """One tile per part of the platform: same number, name and order as the boxes on its map."""
    e = html.escape
    return "\n".join(
        f'<a class="wf-card cover-card" href="{e(part["file"])}">{cover("pf-" + part["slug"], grows=True)}'
        f'<span class="body"><b><i>{index + 1}</i>{e(part["name"])}</b><span class="line">{e(part["line"])}</span>'
        f'<span class="meta"><span class="status is-live">Live</span><span>{e(part["tools"])}</span></span></span></a>'
        for index, part in enumerate(platform["parts"])
    )


def proof_html(builds):
    """Real results only. The section is left out until at least one build has a headline."""
    items = [f'<li>{html.escape(b["tile"])}: {html.escape(b["headline"])}</li>' for b in builds if b.get("headline")]
    if not items:
        return ""
    return (
        '\n    <section class="sec"><div class="wrap">\n      <h2>Proof, in one line each</h2>\n      <ul class="proof">\n        '
        + "\n        ".join(items) + "\n      </ul>\n    </div></section>\n"
    )


def contact_html(contact, slim=False):
    """Shown only once an email or a LinkedIn address is set in builds.json. Inner pages get the slim one."""
    e = html.escape
    if not (contact.get("email") or contact.get("linkedin")):
        return ""
    lines = ['', f'    <section class="contact{" slim" if slim else ""}" id="contact"><div class="wrap">', "      <h2>Say hello</h2>"]
    if contact.get("email"):
        lines.append(f'      <a class="mail" href="mailto:{e(contact["email"])}">{e(contact["email"])}</a>')
        lines.append(f'      <small><button type="button" class="copy" data-copy="{e(contact["email"])}">Copy email</button> <span id="copied" aria-live="polite"></span></small>')
    foot = []
    if contact.get("linkedin"):
        foot.append(f'<a href="{e(contact["linkedin"])}">LinkedIn</a>')
    foot.append("<span>Chicago</span>")
    lines.append('      <div class="foot">' + "".join(foot) + "</div>")
    lines.append("    </div></section>")
    return "\n".join(lines)


def resume_link_html():
    """The résumé link shows on the first screen only once proof/resume.pdf exists, so it is never a dead link."""
    if (PROOF / "resume.pdf").is_file():
        return '<a href="resume.pdf" download="Max-Pickard-resume.pdf">Résumé</a>'
    return ""


def contact_links_html(contact):
    """The short links under the name."""
    e = html.escape
    parts = []
    if contact.get("email"):
        parts.append(f'<button type="button" class="copy" data-copy="{e(contact["email"])}">Copy email</button>')
    if contact.get("linkedin"):
        parts.append(f'<a href="{e(contact["linkedin"])}">LinkedIn</a>')
    return "".join(parts)


# The platform's banner is the same real screen as its card on the home page, so the card grows into it.
PLATFORM_SHOT = (
    '<span class="shot-frame" style="view-transition-name:cover-platform">'
    '<img class="l" src="img/platform/04-client-overview-light.webp" alt="The platform\'s client overview screen, shown with made-up clients" width="1600" height="1000" loading="lazy" fetchpriority="high" decoding="async">'
    '<img class="d" src="img/platform/04-client-overview-dark.webp" alt="The platform\'s client overview screen in dark mode, shown with made-up clients" width="1600" height="1000" loading="lazy" fetchpriority="high" decoding="async">'
    "</span>"
)


def with_preview(path, text, config):
    """What a link to this page shows when it is pasted somewhere: a line of description, a picture and a tab icon."""
    e = html.escape
    title = re.search(r"<title>(.*?)</title>", text, re.S).group(1)
    parts = {p["file"]: p for p in config["platform"]["parts"]}
    builds = {f'builds/{b["slug"]}.html': b for b in config["builds"]}
    if path in parts:
        line = f'{parts[path]["name"]}. {parts[path]["line"]}. Part of the operations platform I built at work.'
    elif path == "platform.html":
        line = config["platform"]["description"]
    elif path == "project.html":
        line = " ".join(config["project"]["tldr"][1].split(". ")[:2]).rstrip(".") + "."  # what was built, short enough for a search result
    elif path in builds:
        line = (builds[path].get("card_title") or builds[path]["tile"]).rstrip(".") + ". Part of a lead pipeline I built end to end, from ad click to nurtured lead."
    elif path == "roadwren-brief.html":
        line = "Roadwren, the made-up fleet software company my lead pipeline runs for: who it sells to and how a lead is judged."
    elif path == "roadwren-rules.html":
        line = "The detailed rules every part of my lead pipeline follows for Roadwren, a made-up company: odd cases, channels, consent and who may write what."
    elif path == "colophon.html":
        line = "How this site was made: the type, the colour, the drawings and the build."
    elif path in {c["file"]: c for c in config.get("cases", [])}:
        line = next(c["description"] for c in config["cases"] if c["file"] == path)
    else:
        line = config["description"]
    site = config["site"].rstrip("/")
    url = site + "/" + ("" if path == "index.html" else path)
    tags = "\n".join([
        f'  <meta name="description" content="{e(line)}">',
        f'  <meta property="og:title" content="{title}">',
        f'  <meta property="og:description" content="{e(line)}">',
        '  <meta property="og:type" content="website">',
        f'  <meta property="og:url" content="{e(url)}">',
        f'  <meta property="og:image" content="{site}/img/og.png">',
        '  <meta property="og:image:width" content="1200">',
        '  <meta property="og:image:height" content="630">',
        '  <meta name="twitter:card" content="summary_large_image">',
        '  <link rel="icon" href="/favicon.svg" type="image/svg+xml">',
    ])
    if path != "404.html":  # one address per page, so search engines do not split a page across two
        tags += f'\n  <link rel="canonical" href="{e(url)}">'
    if path == "index.html":  # who this site is about, in the form search engines read
        person = {"@context": "https://schema.org", "@type": "Person", "name": "Max Pickard", "jobTitle": "Marketing Operations Specialist",
                  "url": site + "/", "address": {"@type": "PostalAddress", "addressLocality": "Chicago", "addressRegion": "IL"},
                  "sameAs": ["https://www.linkedin.com/in/maxwellapickard/"],
                  "description": line, "email": "mailto:" + config["contact"]["email"],
                  "worksFor": {"@type": "Organization", "name": "Upgrow"},
                  "alumniOf": {"@type": "CollegeOrUniversity", "name": "University of California San Diego"},
                  "knowsAbout": ["Marketing engineering", "Marketing operations", "AI workflows and agents", "Answer engine optimization (AEO)", "SEO", "Paid search", "Paid social",
                                 "Conversion tracking", "BigQuery", "HubSpot", "Salesforce", "Claude Code"]}
        tags += '\n  <script type="application/ld+json">' + json.dumps(person) + "</script>"
    elif path != "404.html":  # every other page says what it is and who wrote it, in the same form
        about = {"@context": "https://schema.org", "@type": "WebPage", "name": html.unescape(title), "description": line, "url": url,
                 "author": {"@type": "Person", "name": "Max Pickard", "url": site + "/"},
                 "isPartOf": {"@type": "WebSite", "name": "Max Pickard", "url": site + "/"}}
        tags += '\n  <script type="application/ld+json">' + json.dumps(about) + "</script>"
    head, sep, rest = text.partition("</title>\n")
    assert sep, path
    return head + sep + tags + "\n" + rest



# Shared files. Every page links the same stylesheet and script instead of carrying its own copy, so a browser
# downloads them once and reuses them on every other page. The name holds a hash of the contents, so a changed
# file gets a new address and the old one can be cached for good.
ASSET_SOURCES = {"site.css": "style.css", "platform.css": "platform.css", "site.js": "script.js", "app.js": "platform-app.js"}
ASSET_MARK = "@@assets@@/"  # swapped for the right relative path once the page's own path is known


def build_assets():
    """Returns the shared files as {path inside proof/: text}. Writes nothing."""
    out = {}
    for name, source in ASSET_SOURCES.items():
        text = (GENERATOR / "templates" / source).read_text(encoding="utf-8").strip() + "\n"
        stem, ext = name.rsplit(".", 1)
        out[f"assets/{stem}-{hashlib.sha256(text.encode('utf-8')).hexdigest()[:10]}.{ext}"] = text
    return out


def asset_tag(name):
    """The link or script tag for one shared file."""
    stem, ext = name.rsplit(".", 1)
    path = next(p for p in build_assets() if p.startswith(f"assets/{stem}-") and p.endswith("." + ext))
    href = ASSET_MARK + path.split("/", 1)[1]
    return f'  <link rel="stylesheet" href="{href}">' if ext == "css" else f'  <script src="{href}"></script>'



# One first screen for every case page: the headline on the left and the picture on the right, the way the
# platform overview has it. The headline, the summary and the numbers then fit the first screen.
ART_COVER = re.compile(r'(<div class="page-cover"><svg.*?</svg></div>)\s*(<header class="writeup-head">.*?</header>)', re.S)
CLIENT_HEAD = re.compile(r'(<h1>.*?</h1>\s*<p class="status[^"]*">.*?</p>(?:\s*<ul class="ktags stack"[^>]*>.*?</ul>)?(?:\s*<p class="src-link">.*?</p>)?)\s*(<figure class="cs-hero".*?</figure>)', re.S)


def first_screen(path, text):
    """Pairs each page's headline with its picture, adds a skip link and names the main region."""
    if '<div class="hero-split">' not in text.split("</header>")[0]:
        text = ART_COVER.sub(lambda m: f'<div class="hero-split">\n    {m.group(1)}\n    {m.group(2)}\n    </div>', text, count=1)
    if path.startswith("case-"):
        text = CLIENT_HEAD.sub(lambda m: f'<div class="hero-split case-split">\n<header class="writeup-head">{m.group(1)}</header>\n{m.group(2)}\n</div>', text, count=1)
    main = re.search(r"<main([^>]*)>", text)
    target = re.search(r'id="([^"]+)"', main.group(1))
    if not target:
        text = text.replace(main.group(0), f'<main id="main"{main.group(1)}>', 1)
    skip = f'  <a class="skip" href="#{target.group(1) if target else "main"}">Skip to the content</a>\n'
    return re.sub(r"(<body[^>]*>\n)", lambda m: m.group(1) + skip, text, count=1)



# Typography: the copy is typed with straight quotes and apostrophes; the pages show curly ones.
# Only text between tags is touched. Code, scripts, styles and drawings are left exactly as written.
KEEP_RAW = re.compile(r"(<(script|style|code|pre|svg|title)\b.*?</\2>|<[^>]+>)", re.S)


def curly(text):
    """Returns the page with curly quotes and apostrophes in its running text."""
    def fix(chunk):
        chunk = chunk.replace("&#x27;", "'").replace("&#39;", "'").replace("&quot;", '"')
        chunk = re.sub(r"(?<=\w)'(?=\w)", "\u2019", chunk)            # don't, Men's
        chunk = re.sub(r'(^|[\s(\[\u2014-])"', "\\1\u201c", chunk)       # opening double
        chunk = chunk.replace('"', "\u201d")                              # the rest close
        chunk = re.sub(r"(^|[\s(\[])'", "\\1\u2018", chunk)               # opening single
        return chunk.replace("'", "\u2019")
    parts = KEEP_RAW.split(text)
    out = []
    i = 0
    while i < len(parts):
        out.append(fix(parts[i]))
        if i + 1 < len(parts):
            out.append(parts[i + 1])
        i += 3
    return "".join(out)


def build_pages():
    """Returns every page as {path inside proof/: HTML text}. Writes nothing."""
    config = load_config()
    repo = config["repo"]
    builds = config["builds"]
    style = asset_tag("site.css")
    script = asset_tag("site.js")
    # Hairline figures: the kernel (vendored, unchanged), the host that mounts them, then the figures a page uses.
    def hairline(*figures):
        if not figures:
            return ""
        files = ["vendor/hairline/kernel.js", "templates/hairline-host.js"] + [f"templates/figures/{n}.js" for n in figures]
        return "  <script>\n" + indent("\n".join((GENERATOR / f).read_text(encoding="utf-8").strip() for f in files), 4) + "\n  </script>\n"
    e = html.escape

    rendered = []
    for build in builds:
        readme_text = (REPO_ROOT / build["readme"]).read_text(encoding="utf-8")
        title, body = render_readme(readme_text, build["readme"], repo)
        rendered.append({"title": title, "body": body, "status": read_status(readme_text)})

    pages = {}
    contact_config = config.get("contact") or {}
    contact = contact_html(contact_config)
    inner_contact = contact_html(contact_config, slim=True)
    inner_nav = '<a href="#contact">Contact</a>' if inner_contact else ""
    status_of = {b["slug"]: r["status"] for b, r in zip(builds, rendered)}
    project = config["project"]
    cards = [card_html(b, status_of[b["slug"]]) for b in builds]
    started = sum(1 for r in rendered if r["status"] != "planned")
    pages["index.html"] = template("home.html").substitute(
        style=style,
        script=script,
        hairline=HL_MARK,
        repo=repo,
        demo=config["demo"],
        proof="",  # owner's call, Dec 3: no one-line proof section on the home page. Results live on their own pages.
        project_title=e(project["title"]),
        project_sentence=e(project["sentence"]),
        project_facts=indent(project_facts_html(project, [r["status"] for r in rendered]), 10),
        parts=str(len(builds)),
        started=str(started),
        covers=indent("\n".join(cards), 8),
        platform_cover=cover("platform", grows=True),
        platform_tiles=indent(platform_tiles_html(config["platform"]), 8),
        platform_count=str(len(config["platform"]["parts"])),
        case_cards=indent(case_cards_html(config.get("cases", [])), 6),
        project_cover=cover("project", grows=True),
        project_cover_plain=cover("project"),
        project_hidden=" hidden" if project.get("hidden") else "",
        contact=contact,
        portrait=portrait_html(),
        notes=notes_html(config.get("notes", [])),
        notes_nav='<a href="#notes">Notes</a>' if notes_html(config.get("notes", [])) else "",
        contact_nav='<a href="#contact">Contact</a>' if contact else "",
        contact_links=contact_links_html(contact_config),
        resume_link=resume_link_html(),
    )

    for index, (build, page) in enumerate(zip(builds, rendered)):
        status_text, status_class = STATUSES[page["status"]]

        if build.get("headline"):
            label, value = "Result", build["headline"]
        else:
            label, value = "Not graded yet. It will be graded on", build["graded_on"]
        headline = (
            f'    <div class="headline">\n      <p class="headline-label">{e(label)}</p>\n'
            f'      <p class="headline-value">{e(value)}</p>\n    </div>'
        )

        recording = ""  # nothing is shown until a recording exists
        if build.get("recording"):
            recording = (
                f'    <div class="recording">\n      <video controls preload="metadata" src="{e(build["recording"])}"></video>\n    </div>'
            )

        # A build can swap its static diagram for a scroll-drawn scene kept in templates/.
        if build.get("scene"):
            figure = indent((GENERATOR / "templates" / build["scene"]).read_text(encoding="utf-8").strip(), 4)
        else:
            figure = ("    " + flow_html(BUILD_FLOWS[build["slug"]])) if build["slug"] in BUILD_FLOWS else '    <div class="figure"' + (f' data-steps="{html.escape(json.dumps(DIAGRAM_STEPS[build["slug"]]))}"' if build["slug"] in DIAGRAM_STEPS else "") + '>\n' + indent(diagram(build["slug"]), 6) + "\n    </div>"

        image = ""
        if build.get("image"):
            shot = build["image"]
            image = (
                f'    <figure class="frame">\n      <img src="../{e(shot["src"])}" width="{shot["width"]}" height="{shot["height"]}" loading="lazy" alt="{e(shot["alt"])}">\n'
                f'      <figcaption>{e(shot["caption"])}</figcaption>\n    </figure>'
            )

        links = [f'<li><a href="{e(link_url(link, repo))}">{e(link["label"])}</a></li>' for link in build["links"]]

        pager = []
        if index > 0:
            before = builds[index - 1]
            pager.append(f'<a class="prev" href="{before["slug"]}.html"><span>Before</span>{e(before["tile"])}</a>')
        if index < len(builds) - 1:
            after = builds[index + 1]
            pager.append(f'<a class="next" href="{after["slug"]}.html"><span>Next</span>{e(after["tile"])}</a>')

        article = (
            '    <article class="prose">\n' + indent(page["body"].strip(), 6) + '\n      <h2>In the repo</h2>\n'
            '      <ul class="repo-links">\n' + indent("\n".join(links), 8) + "\n      </ul>\n    </article>"
        )
        title = page["title"]
        if build.get("page"):
            # A page written by hand in templates/builds/. The README stays in the repo and the page links to it.
            written = (GENERATOR / "templates" / "builds" / build["page"]).read_text(encoding="utf-8").rstrip()
            written = written.replace("{{scene}}", figure).replace("{{readme_url}}", e(github_url(repo, build["readme"])))
            title = build["card_title"]
            sections = [written, recording]
        elif build.get("summary"):
            # Short version first. The README is still there, folded under "Full notes".
            strip, cols = summary_html(build["summary"], build["tools"])
            title = build["card_title"]
            notes = '    <details class="full">\n      <summary>Full notes from the repo</summary>\n' + article + "\n    </details>"
            sections = [strip, headline, image, cols, figure, recording, notes]
        else:
            sections = [headline, recording, figure, image, article]
        top = figure_html(build["slug"]) if build["slug"] in FIGURES else f'<div class="page-cover">{cover(build["slug"], grows=True)}</div>'
        banner = sits_html(project, build["slug"]) + "\n    " + top

        pages[f'builds/{build["slug"]}.html'] = template("build.html").substitute(
            style=style,
            script=script,
            title=e(title),
            readme=build["readme"],
            folder_url=github_url(repo, posixpath.dirname(build["readme"])),
            status_class=status_class,
            status_text=status_text,
            stack='<ul class="ktags stack" aria-label="Built with">' + "".join(f"<li>{e(t.strip())}</li>" for t in build["tools"].split(",")) + "</ul>",
            banner=banner,
            sections="\n".join(s for s in sections if s),
            hairline=HL_MARK,
            pager=indent("\n".join(pager), 6),
            contact=inner_contact,
            contact_nav=inner_nav,
        )

    # The platform pages are written by hand in templates/platform/ and wrapped in the shared shell.
    platform_style = asset_tag("platform.css")
    app_demo = (GENERATOR / "templates" / "platform" / "_app.html").read_text(encoding="utf-8").rstrip()
    app_script = asset_tag("app.js")
    for item in config["platform"]["pages"]:
        body = (GENERATOR / "templates" / "platform" / item["file"]).read_text(encoding="utf-8").rstrip()
        body = body.replace("$$COVER$$", PLATFORM_SHOT)
        part = next((p for p in config["platform"]["parts"] if p["file"] == item["file"]), None)
        if part:  # a part page opens with its own drawing, the one its tile grows into
            head = '<main class="writeup"><div class="wrap">\n'
            assert body.startswith(head), item["file"]
            parts = config["platform"]["parts"]
            at = parts.index(part)
            crumb = crumb_html("index.html#work", "platform.html#hub", "Upgrow operations platform", at + 1, len(parts))
            fig = "pf-" + part["slug"]
            top = figure_html(fig) if fig in FIGURES else f'<div class="page-cover">{cover(fig, grows=True)}</div>'
            body = head + crumb + "\n" + top + "\n" + body[len(head):]
            links = []
            if at > 0:
                links.append(f'<a class="prev" href="{e(parts[at - 1]["file"])}"><span>Previous</span>{at}. {e(parts[at - 1]["name"])}</a>')
            links.append(f'<a class="all" href="platform.html#hub"><span>Map</span>All {NUMBER_WORDS[len(parts)]} parts</a>')
            if at < len(parts) - 1:
                links.append(f'<a class="next" href="{e(parts[at + 1]["file"])}"><span>Next</span>{at + 2}. {e(parts[at + 1]["name"])}</a>')
            tail = "</div></main>"
            assert body.count(tail) == 1, item["file"]
            body = body.replace(tail, '<nav class="pager" aria-label="Other parts">' + "".join(links) + "</nav>\n" + tail)
        body = body.replace("$$TILES$$", indent(platform_tiles_html(config["platform"]), 10))
        body = re.sub(
            r"\$\$APP(?::(\w+))?\$\$",
            lambda m: app_demo.replace("$$START$$", m.group(1) or "pacing").replace("$$ONLY$$", m.group(1) or ""),
            body,
        )
        pages[item["file"]] = template("platform-shell.html").substitute(
            style=style, platform_style=platform_style, script=script, title=e(item["title"]), file=item["file"], body=body, contact=inner_contact, contact_nav=inner_nav,
            app_script=app_script if 'id="app"' in body or 'id="shots"' in body else "",
            hairline=HL_MARK,
        )

    for case in config.get("cases", []):  # client work, with no client named
        body = (GENERATOR / "templates" / "cases" / case["file"]).read_text(encoding="utf-8")
        pages[case["file"]] = template("platform-shell.html").substitute(
            style=style, platform_style=platform_style, script=script, title=e(case["title"]), file="cases/" + case["file"], body=body, app_script="", contact=inner_contact, contact_nav=inner_nav, hairline=HL_MARK,
        )

    # The company brief and its rulebook: one doc, two pages, so each page has one job. Sections up to BRIEF_SPLIT
    # say who the company is and how a lead is judged; the rest are the detailed rules. Rendered from the doc, so they never drift.
    brief_title, brief_body = render_readme((REPO_ROOT / "docs/roadwren-brief.md").read_text(encoding="utf-8"), "docs/roadwren-brief.md", repo)
    brief_parts = re.split(r"(?=<h2>)", brief_extras(brief_body))
    brief_intro, brief_sections = brief_parts[0], brief_parts[1:]
    doc_link = f'<a class="see" href="{e(github_url(repo, "docs/roadwren-brief.md"))}">See it in the repo</a>'
    crumb_start = ('<nav class="crumb" aria-label="Breadcrumb"><a href="index.html#work">Work</a><span aria-hidden="true">/</span>'
                   '<a href="project.html">Lead pipeline</a><span aria-hidden="true">/</span>')
    rule_names = ", ".join(re.sub(r"^\d+\. ", "", h).lower() for h in re.findall(r"<h2>(.*?)</h2>", "".join(brief_sections[BRIEF_SPLIT:])))
    brief = (
        '<main class="writeup"><div class="wrap">\n'
        + crumb_start + '<span aria-current="page">Company brief</span></nav>\n'
        f'    <h1>{e(brief_title)}</h1>\n'
        '    <p class="status">The made-up company the lead pipeline runs for: who it is, who it sells to and how a lead is judged.</p>\n'
        '    <p class="acts" style="margin-top:24px"><a class="see" href="https://roadwren-demo.vercel.app">Open the Roadwren site</a> '
        f'{doc_link}</p>\n'
        '    <div class="prose brief">\n' + indent((brief_intro + "".join(brief_sections[:BRIEF_SPLIT])).strip(), 6) + '\n    </div>\n'
        '    <nav class="pager" aria-label="Where next"><a class="prev" href="project.html"><span>Back</span>Lead pipeline</a>'
        f'<a class="next" href="roadwren-rules.html"><span>The detailed rules</span>Roadwren rulebook</a></nav>\n'
        '  </div></main>'
    )
    rules = (
        '<main class="writeup"><div class="wrap">\n'
        + crumb_start + '<a href="roadwren-brief.html">Company brief</a><span aria-hidden="true">/</span><span aria-current="page">Rulebook</span></nav>\n'
        '    <h1>Roadwren rulebook</h1>\n'
        f'    <p class="status">The detailed rules every part follows for the made-up company: {rule_names}.</p>\n'
        f'    <p class="acts" style="margin-top:24px"><a class="see" href="roadwren-brief.html">Read the company brief first</a> {doc_link}</p>\n'
        '    <div class="prose brief">\n' + indent("".join(brief_sections[BRIEF_SPLIT:]).strip(), 6) + '\n    </div>\n'
        '    <nav class="pager" aria-label="Where next"><a class="prev" href="roadwren-brief.html"><span>Back</span>Company brief</a>'
        f'<a class="next" href="builds/{e(builds[0]["slug"])}.html"><span>Start with part 1</span>1. {e(builds[0]["tile"])}</a></nav>\n'
        '  </div></main>'
    )
    for file, title, body in (("roadwren-brief.html", brief_title, brief), ("roadwren-rules.html", "Roadwren rulebook", rules)):
        pages[file] = template("platform-shell.html").substitute(
            style=style, platform_style=platform_style, script=script, title=e(title), file=file, body=body,
            app_script="", contact=inner_contact, contact_nav=inner_nav, hairline=HL_MARK,
        )

    stops, journey = journey_html(project, builds, status_of)
    by_slug = {b["slug"]: b for b in builds}
    def tile(n, step, big):
        slug = step["slug"]
        proof = by_slug[slug].get("proof") if big else None
        return (
            f'<a class="cover-card{" off" if status_of[slug] == "planned" else ""}" href="builds/{e(slug)}.html">{cover(slug)}'
            f'<span class="body"><span class="skill">{e(step["skill"])}</span><b><i>{n}</i>{e(step["short"])}</b><span class="line">{e(step["name"])}</span>'
            + (f'<span class="proof-line">{e(proof)}</span>' if proof else "")
            + f'<span class="meta"><span class="status {STATUSES[status_of[slug]][1]}">{STATUSES[status_of[slug]][0]}</span><span>{e(by_slug[slug]["tools"])}</span></span></span></a>'
        )

    # The parts worth opening first get a large card and their result. The rest sit in one smaller row.
    featured = project.get("featured", [])
    numbered = list(enumerate(project["journey"], 1))
    tiles = "\n".join(tile(n, step, True) for n, step in sorted(numbered, key=lambda x: featured.index(x[1]["slug"]) if x[1]["slug"] in featured else 99) if step["slug"] in featured)
    rest = "\n".join(tile(n, step, False) for n, step in numbered if step["slug"] not in featured)
    first = project["journey"][0]
    first_text, first_class = STATUSES[status_of[first["slug"]]]
    pages["project.html"] = template("project.html").substitute(
        hairline=HL_MARK,
        tiles=indent(tiles, 8),
        rest=indent(rest, 8),
        contact=inner_contact,
        contact_nav=inner_nav,
        style=style,
        script=script,
        repo=repo,
        title=e(project["title"]),
        banner=cover("project", grows=True),
        parts=str(len(builds)),
        started=str(started),
        own=e(project["own"]),
        tldr_problem=e(project["tldr"][0]),
        tldr_built=e(project["tldr"][1]),
        tldr_result=e(project["tldr"][2]) if project["tldr"][2] else '<span class="slot">To come once graded</span>',
        facts=indent("\n".join([
            f'<div><dt>Built with</dt><dd>{e(project["built_with"])}</dd></div>',
            "<div><dt>Team</dt><dd>One. Me</dd></div>",
            *([f'<div><dt>Result</dt><dd>{e(project["headline"])}</dd></div>'] if project.get("headline") else []),
        ]), 6),
        stops=indent(stops, 8),
        journey=journey,
        first_class=first_class,
        first_status=first_text,
        first_name=e(first["name"]),
        first_why=e(first["why"]),
        first_slug=first["slug"],
        first_tile=e(builds[0]["tile"]),
        first_gets=e(first["gets"]),
        first_out=e(first["hands_on"]),
        choices=indent("\n".join(
            f'<article><div class="c"><small>Because</small><b>{e(ch[0])}</b></div><div class="d"><small>So</small><b{f' data-ic="{e(ch[3])}"' if len(ch) > 3 else ""}>{e(ch[1])}</b><p>{e(ch[2])}</p></div></article>'
            for ch in project["choices"]
        ), 8),
    )

    pages["colophon.html"] = template("colophon.html").substitute(style=style, script=script, contact=inner_contact, contact_nav=inner_nav)

    # Vercel serves 404.html for any address that does not exist. It can be reached at any depth, so its links start from the root.
    missing = template("platform-shell.html").substitute(
        style=style, platform_style=platform_style, script=script, title="Page not found", file="notfound.html",
        body=(GENERATOR / "templates" / "notfound.html").read_text(encoding="utf-8").rstrip(),
        app_script="", contact=inner_contact, contact_nav=inner_nav, hairline=HL_MARK,
    )
    pages["404.html"] = missing.replace("<head>", '<head>\n  <base href="/">', 1)

    for path, text in pages.items():  # a stepped diagram placed by hand in a template: $$FIG:name$$
        pages[path] = re.sub(r"\$\$?FIG:([\w-]+)\$\$?", lambda m: f'<div class="figure" data-steps="{html.escape(json.dumps(DIAGRAM_STEPS[m.group(1)]))}">\n' + diagram(m.group(1)) + "\n</div>", pages[path])
    for path, text in pages.items():  # an explainer placed by hand in a template: $$FLOW:name$$
        pages[path] = re.sub(r"\$\$FLOW:([\w-]+)\$\$", lambda m: flow_html(m.group(1)), text)
    # Each page gets the Hairline kernel and host, and the figure files for the stages it holds, once each.
    for path, text in pages.items():
        pages[path] = text.replace(HL_MARK, hairline(*dict.fromkeys(re.findall(r'data-hl-stage="([\w-]+)"', text))))
    # Shared files sit in proof/assets. A page one folder down reaches them with "../"; 404.html has a base of "/".
    for path, text in pages.items():
        pages[path] = curly(first_screen(path, text)).replace(ASSET_MARK, "../" * path.count("/") + "assets/")
    return {path: with_preview(path, text, config).rstrip() + "\n" for path, text in pages.items()}


def out_of_date(pages):
    """Lists pages whose committed copy differs from a fresh build, plus stray pages."""
    problems = []
    for path, text in pages.items():
        file = PROOF / path
        if not file.exists():
            problems.append(f"missing: proof/{path}")
        elif file.read_text(encoding="utf-8") != text:
            problems.append(f"out of date: proof/{path}")
    for file in sorted((PROOF / "builds").glob("*.html")):
        if f"builds/{file.name}" not in pages:
            problems.append(f"not in builds.json: proof/builds/{file.name}")
    assets = build_assets()
    for path, text in assets.items():
        file = PROOF / path
        if not file.exists():
            problems.append(f"missing: proof/{path}")
        elif file.read_text(encoding="utf-8") != text:
            problems.append(f"out of date: proof/{path}")
    for file in sorted((PROOF / "assets").glob("*")):
        if f"assets/{file.name}" not in assets:
            problems.append(f"stale shared file: proof/assets/{file.name}")
    return problems


AI_CRAWLERS = ("GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User", "Google-Extended")


def site_files(pages):
    """The three plain files at the root of the site: who may crawl it, the list of its pages, and a summary for a
    language model. Made from the built pages, so they cannot fall out of step with them."""
    site = load_config()["site"].rstrip("/")
    listed = [p for p in pages if p != "404.html"]
    order = lambda p: (0 if p == "index.html" else 1 if p.startswith("platform") else 2 if p == "project.html" or p.startswith(("builds/", "roadwren")) else 3 if p.startswith("case-") else 4, 0 if p in ("platform.html", "project.html") else 1, p)
    listed.sort(key=order)
    address = lambda p: site + "/" + ("" if p == "index.html" else p)
    robots = "User-agent: *\nAllow: /\n\n" + "".join(f"User-agent: {bot}\nAllow: /\n\n" for bot in AI_CRAWLERS) + f"Sitemap: {site}/sitemap.xml\n"
    sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(f"  <url><loc>{address(p)}</loc></url>\n" for p in listed) + "</urlset>\n"
    def said(p):
        text = pages[p]
        title = html.unescape(re.search(r"<title>(.*?)</title>", text, re.S).group(1)).split(" | ")[0].strip()
        line = html.unescape(re.search(r'<meta name="description" content="(.*?)">', text, re.S).group(1))
        return f"- [{title}]({address(p)}): {line}\n"
    groups = (("Operations platform", lambda p: p.startswith("platform")), ("Lead pipeline", lambda p: p == "project.html" or p.startswith(("builds/", "roadwren"))),
              ("Client work", lambda p: p.startswith("case-")), ("About this site", lambda p: p == "colophon.html"))
    home = html.unescape(re.search(r'<meta name="description" content="(.*?)">', pages["index.html"], re.S).group(1))
    contact = load_config()["contact"]
    llms = (f"# Max Pickard\n\n> {home}\n\nHome: {site}/\n\n## Who I am\n\n"
            "- Role: Marketing Operations Specialist at Upgrow, a marketing agency for B2B software companies. I started there in 2024 as an SEO intern and became a specialist the same year.\n"
            "- Based in Chicago.\n"
            "- Education: B.S. in Applied Mathematics, UC San Diego (data science, optimization, machine learning).\n"
            "- What I do: marketing engineering and marketing operations. AI workflows and agents, SEO and AEO (AI search), paid search and paid social, conversion tracking, and the data behind them.\n"
            "- What I built: the operations platform my team works in. One warehouse, a web app, and agents, AI tools and scheduled automations on top. It runs up to 15 clients. I designed it and built it with Claude Code.\n"
            "- How I work: a model makes the judgment, code checks every number, and a person approves every change.\n"
            f"- Contact: {contact['email']}\n")
    for name, belongs in groups:
        rows = [said(p) for p in listed if belongs(p)]
        if rows:
            llms += f"\n## {name}\n\n" + "".join(rows)
    return {"robots.txt": robots, "sitemap.xml": sitemap, "llms.txt": llms}


def main(argv):
    pages = build_pages()
    if "--check" in argv:
        problems = out_of_date(pages)
        for path, text in site_files(pages).items():
            file = PROOF / path
            if not file.exists() or file.read_text(encoding="utf-8") != text:
                problems.append(f"out of date: proof/{path}")
        for problem in problems:
            print(problem)
        if problems:
            print("Run: python proof/generator/build.py")
            return 1
        print(f"{len(pages)} pages are up to date")
        return 0
    assets = build_assets()
    for path, text in {**pages, **assets, **site_files(pages)}.items():
        file = PROOF / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(text, encoding="utf-8", newline="\n")
        print(f"wrote proof/{path}")
    for file in sorted((PROOF / "assets").glob("*")):  # a changed file has a new name, so its old copy goes
        if f"assets/{file.name}" not in assets:
            file.unlink()
            print(f"removed proof/assets/{file.name}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
