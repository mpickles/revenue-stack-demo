"""Make Roadwren's raw warehouse data: Dec 1 2025 to Nov 30 2026.

Plain Python, standard library only. Same seed, same files.

Each table copies the layout of the real export it stands in for:
Google Ads, Microsoft Ads, GA4, HubSpot and Salesforce, plus a weekly check of
what AI engines answer to 20 buyer questions. Fourteen problems are planted on
purpose (docs/spec-warehouse.md). Everything is made up.

    python warehouse/generator/make_data.py --out warehouse/data

Writes one file per table (CSV, or gzipped JSON lines for GA4 events) and one
BigQuery schema file per table into the output folder.
"""

import argparse
import csv
import gzip
import json
import math
import os
import random
from datetime import date, datetime, time, timedelta

SEED = 20261201
START = date(2025, 12, 1)
END = date(2026, 11, 30)
# The moment the exports were taken: just after the year ends in every zone.
EXPORT_AT = datetime(2026, 12, 1, 9, 0)

SITE = "https://roadwren.example"
INTERNAL_DOMAIN = "roadwren.example"
FREE_DOMAINS = ["gmail.com", "yahoo.com", "hotmail.com", "outlook.com"]

GOOGLE_TZ = "America/New_York"
MICROSOFT_TZ = "America/Los_Angeles"
GA4_TZ = "America/Chicago"
# Salesforce and HubSpot timestamps are UTC.

# ---------------------------------------------------------------- time zones

_STANDARD_OFFSET = {"America/New_York": -5, "America/Chicago": -6,
                    "America/Los_Angeles": -8}


def _nth_sunday(year, month, n):
    d = date(year, month, 1)
    d += timedelta(days=(6 - d.weekday()) % 7)
    return d + timedelta(days=7 * (n - 1))


def utc_offset(tz, utc):
    """Hours to add to a naive UTC time to get local time in a US zone."""
    std = _STANDARD_OFFSET[tz]
    y = utc.year
    dst_start = datetime.combine(_nth_sunday(y, 3, 2), time(2)) - timedelta(hours=std)
    dst_end = datetime.combine(_nth_sunday(y, 11, 1), time(2)) - timedelta(hours=std + 1)
    return std + 1 if dst_start <= utc < dst_end else std


def to_local(utc, tz):
    return utc + timedelta(hours=utc_offset(tz, utc))


def from_local(local, tz):
    guess = local - timedelta(hours=_STANDARD_OFFSET[tz])
    return local - timedelta(hours=utc_offset(tz, guess))


def iso_utc(dt):
    return dt.strftime("%Y-%m-%dT%H:%M:%S.000Z") if dt else ""


def iso_date(d):
    return d.isoformat() if d else ""


# ---------------------------------------------------------------- made-up names

FIRST_NAMES = """Ava Marcus Priya Tomas Mei Amara Jonah Lucia Dev Hana Omar Greta Kofi
Ines Rafael Sana Theo Wren Bianca Caleb Dara Emil Farah Gideon Hollis Ira Juno Kenji
Lena Mateo Nadia Oskar Paloma Quinn Rosa Silas Tamsin Uma Viktor Willa Xavi Yara Zane
Abel Bea Cyrus Delia Ezra Fern Gus Hattie Idris Jada Knox Lior Mabel Nico Odette Pax
Reza Sloane Tobias Vera Wade""".split()
LAST_NAMES = """Lindqvist Oyelaran Raman Vrabel Tanaka Bello Ashby Moreau Kapoor Sato
Haddad Brandt Mensah Duarte Alvarez Qureshi Fenwick Calder Rossi Okafor Ng Varga Holm
Pereira Iyer Kowalski Dunmore Achebe Lund Marsh Novak Ortega Pruitt Quint Rourke Strand
Thorne Ueda Vance Whitlow Yilmaz Zeller Abbott Bishop Crane Dalton Ellery Ford Garner
Hale Ingram Joyce Keane Lowell Mercer Nash Orr Pike Reyes Sutter Tate Upton Voss Wynn""".split()
NAME_PARTS = """Northpost Brightline Harbor Cedar Summit Ironwood Bluewater Redfern Granite
Copperleaf Silverline Oakmont Pinecrest Riverbend Stonegate Westfield Eastgate Highland
Lakeshore Maplewood Foxglove Juniper Larkspur Ridgeway Saddleback Timberline Wildrose
Kestrel Bramble Hawthorn Clearwater Driftwood Evergreen Fairhaven Goldfinch Hollowbrook
Kingfisher Meadowlark Northwind Old Mill Prairie Quarry Rockport Sandhill Thistle
Union Valleyview Willowbrook Yellowstone Zephyr""".split()
NAME_MIDDLES = """Valley Metro Coastal Prairie County Tri-State Lakeside Summit Mountain
Gulf Bay River Capital Heartland Desert Canyon Harbor Pine Central Midway""".split()
INDUSTRIES = [
    ("Couriers", "Last-mile delivery"), ("Delivery", "Last-mile delivery"),
    ("Distribution", "Distribution"), ("Supply", "Distribution"),
    ("HVAC", "HVAC"), ("Heating and Air", "HVAC"),
    ("Plumbing", "Plumbing"), ("Electric", "Electrical"),
    ("Landscaping", "Landscaping"), ("Pest Control", "Pest control"),
    ("Field Services", "Field service"), ("Linen Service", "Field service"),
]
STATES = """IL TX CA FL OH GA NC MI PA AZ WA CO TN MO MN WI IN NY NJ VA""".split()
TITLES = ["Fleet Manager", "Operations Manager", "Owner", "Director of Operations",
          "VP Operations", "Operations Lead", "General Manager", "Dispatch Manager",
          "Office Manager", "Service Manager"]

# ---------------------------------------------------------------- the brief

# docs/roadwren-brief.md section 3: band, segment, expected annual value.
BANDS = [
    ("1-19", 1, 19, "Below Threshold", None),
    ("20-49", 20, 49, "Small Business", 4560),
    ("50-199", 50, 199, "Mid-Market", 11400),
    ("200-499", 200, 499, "Mid-Market", 45600),
    ("500-999", 500, 999, "Enterprise", 114000),
    ("1000+", 1000, 2000, "Enterprise", 228000),
]
BAND = {b[0]: b for b in BANDS}
WEB_BAND_WEIGHTS = [0.22, 0.31, 0.28, 0.11, 0.055, 0.025]

AI_DOMAINS = ["chatgpt.com", "perplexity.ai", "gemini.google.com",
              "copilot.microsoft.com", "claude.ai"]
SEARCH_WORDS = ["google", "bing", "duckduckgo", "yahoo", "ecosia", "brave"]
# Planted 13: ChatGPT adds utm_source=chatgpt.com to the links it shows, and
# many of those visits (the app, a copied link) carry no referrer. The site's
# rule reads the medium, then the referrer, so they land as Direct.
DARK_AI_SHARE = 0.4

# Bump when the data changes, so a saved answer key is rebuilt.
DATA_VERSION = 3
VERSION_FILE = "data_version.txt"

# ---------------------------------------------------------------- AI answer check

# docs/spec-ai-search.md: 20 fixed buyer questions, asked every week.
# (engine, base log-odds of naming Roadwren, gain over the year, chance a
# named Roadwren is also linked)
AI_ENGINES = [("ChatGPT", -1.9, 1.5, 0.45), ("Perplexity", -1.3, 1.6, 0.85),
              ("Gemini", -2.3, 1.4, 0.55)]
AI_QUESTIONS = [
    ("category", "best fleet tracking software for a 30 van delivery company"),
    ("category", "best GPS tracking for a small HVAC fleet"),
    ("category", "fleet management software for plumbing companies"),
    ("category", "best telematics for a mid-size distribution fleet"),
    ("category", "top fleet tracking apps for field service businesses"),
    ("category", "what fleet software do landscaping companies use"),
    ("category", "best fleet tracking for 200 vehicles"),
    ("category", "easiest fleet tracking software to set up"),
    ("problem", "how do I stop drivers idling"),
    ("problem", "how to cut fuel costs for a delivery fleet"),
    ("problem", "how do I know where my vans are in real time"),
    ("problem", "how to schedule fleet maintenance before breakdowns"),
    ("problem", "how to improve driver safety in a service fleet"),
    ("problem", "how to prove arrival times to customers"),
    ("comparison", "Roadwren vs Competitor A for a 40 van fleet"),
    ("comparison", "Competitor B alternatives for small fleets"),
    ("comparison", "Competitor C vs Competitor D fleet tracking"),
    ("comparison", "which fleet tracker has the best driver app"),
    ("price", "how much does fleet tracking cost per vehicle"),
    ("price", "cheapest fleet tracking software with maintenance alerts"),
]
# How much easier (+) or harder (-) each question type is for Roadwren.
QUESTION_EASE = {"category": 0.0, "problem": 0.5, "comparison": -0.3, "price": 0.2}
COMPETITORS = ["Competitor A", "Competitor B", "Competitor C", "Competitor D",
               "Competitor E", "Competitor F"]
COMPETITOR_WEIGHTS = [0.30, 0.24, 0.16, 0.12, 0.10, 0.08]
ROADWREN_PAGES = ["/", "/pricing", "/features/live-location", "/features/safety-scores",
                  "/features/maintenance", "/blog/fleet-fuel-costs", "/faq"]
OTHER_SITES = ["fleetopsforum.example.com", "lastmilejournal.example.com",
               "www.fieldtechreview.example.com", "softwareratings.example.com",
               "www.reddit.example.com", "fleetbuyersguide.example.com"]
# A week an engine could not be reached: the run is logged, not counted as 0.
UNREACHABLE = [("Gemini", date(2026, 4, 13)), ("Perplexity", date(2026, 9, 7))]


# "How did you hear about us?" on the demo form (site/lib/heardFrom.ts).
# Planted 14: what the buyer says and what tracking recorded disagree. Tracking
# only sees the visit that carried a label. A buyer who first met Roadwren in an
# AI answer often comes back later by typing the name (Direct) or by searching
# for it (Organic or Paid Search). So more leads say "AI assistant" than
# tracking files under AI Search. The field is optional, so many leave it blank.
HEARD_FROM = ["search_engine", "ai_assistant", "word_of_mouth", "social_media",
              "review_site", "event_webinar", "podcast_newsletter", "other"]
HEARD_ANSWER_RATE = 0.55
# Weights in HEARD_FROM order, by the channel of the visitor's first visit.
HEARD_WEIGHTS = {
    "paid_search": [0.62, 0.10, 0.10, 0.03, 0.06, 0.02, 0.02, 0.05],
    "organic":     [0.58, 0.14, 0.12, 0.02, 0.07, 0.01, 0.03, 0.03],
    "ai":          [0.08, 0.78, 0.06, 0.01, 0.02, 0.00, 0.01, 0.04],
    "direct":      [0.12, 0.22, 0.34, 0.04, 0.06, 0.08, 0.08, 0.06],
    "referral":    [0.10, 0.06, 0.18, 0.02, 0.40, 0.14, 0.05, 0.05],
    "paid_social": [0.08, 0.05, 0.10, 0.66, 0.02, 0.02, 0.03, 0.04],
    "email":       [0.08, 0.04, 0.22, 0.04, 0.02, 0.20, 0.12, 0.28],
    "other":       [0.10, 0.05, 0.15, 0.40, 0.02, 0.03, 0.05, 0.20],
}


def heard_from_for(fill_id, form, first_channel, day):
    """The buyer's own answer for one form fill, or "" when left blank.

    Uses its own random stream, seeded from the fill ID, so adding this column
    changes no other value in the data.
    """
    if form != "demo_request":
        return ""   # only the demo form asks
    rng = random.Random(hash_str("heard:" + fill_id))
    if rng.random() >= HEARD_ANSWER_RATE:
        return ""
    weights = list(HEARD_WEIGHTS[first_channel])
    # AI assistants are named more often as the year goes on.
    progress = clamp((day - START).days / (END - START).days, 0, 1)
    weights[1] *= 0.6 + 0.9 * progress
    return pick(rng, HEARD_FROM, weights)


def channel_for(utm_medium, referring_domain):
    """Brief section 6: the channel a lead belongs to."""
    medium = (utm_medium or "").strip().lower()
    if medium:
        if medium in ("cpc", "ppc"):
            return "Paid Search"
        if medium == "paid_social":
            return "Paid Social"
        if medium == "email":
            return "Email"
        if medium == "referral":
            return "Referral"
        return "Other"
    ref = (referring_domain or "").strip().lower()
    if not ref:
        return "Direct"
    for ai in AI_DOMAINS:
        if ref == ai or ref.endswith("." + ai):
            return "AI Search"
    if any(part in SEARCH_WORDS for part in ref.split(".")):
        return "Organic Search"
    return "Referral"


# Salesforce campaigns: brief section 6 and crm/salesforce/README.md.
CHANNELS = ["Paid Search", "Paid Social", "Email", "Referral", "Organic Search",
            "AI Search", "Direct", "Other"]
CHILD_CAMPAIGNS = {
    "Paid Search": ["brand_search", "fleet_tracking", "competitor",
                    "maintenance_alerts", "enterprise"],
    "Paid Social": ["ops_leaders", "safety_scores"],
    "Email": ["october_issue"],
    "Referral": ["fleet_summit"],
}

# Ad campaigns. (platform, utm_campaign, cost per click, click-through rate,
# share of the platform's paid traffic, first day, paused days)
AD_CAMPAIGNS = [
    ("google", "brand_search", 2.10, 0.19, 0.30, START, []),
    ("google", "fleet_tracking", 9.40, 0.052, 0.30, START, []),
    ("google", "competitor", 13.80, 0.031, 0.14, START, []),
    ("google", "maintenance_alerts", 7.60, 0.044, 0.14, date(2026, 3, 2), []),
    ("google", "enterprise", 18.20, 0.036, 0.12, START,
     [(date(2026, 6, 1), date(2026, 7, 15))]),
    ("microsoft", "brand_search", 1.40, 0.15, 0.40, START, []),
    ("microsoft", "fleet_tracking", 6.30, 0.047, 0.40, START, []),
    ("microsoft", "competitor", 9.10, 0.028, 0.20, START,
     [(date(2026, 8, 3), date(2026, 8, 30))]),
]

STAGES = ["Qualification", "Discovery", "Demo", "Proposal", "Negotiation"]
STAGE_PROB = {"Qualification": 10, "Discovery": 20, "Demo": 40, "Proposal": 60,
              "Negotiation": 80, "Closed Won": 100, "Closed Lost": 0}
FORECAST = {"Qualification": "Pipeline", "Discovery": "Pipeline", "Demo": "Pipeline",
            "Proposal": "Best Case", "Negotiation": "Commit",
            "Closed Won": "Closed", "Closed Lost": "Omitted"}

# Reps: (first, last, team, skill, response speed in hours, hired, left)
REPS = [
    ("Jordan", "Pike", "Small Business", 1.00, 1.5, None, None),
    ("Rosa", "Calder", "Small Business", 1.15, 3.0, None, None),
    ("Kenji", "Strand", "Small Business", 0.90, 6.0, None, None),
    ("Bianca", "Okafor", "Small Business", 1.05, 2.0, None, date(2026, 8, 14)),
    ("Theo", "Marsh", "Small Business", 0.95, 4.0, date(2026, 8, 3), None),
    ("Nadia", "Haddad", "Mid-Market", 1.20, 2.5, None, None),
    ("Silas", "Brandt", "Mid-Market", 0.85, 9.0, None, None),
    ("Paloma", "Reyes", "Mid-Market", 1.00, 3.5, None, None),
    ("Idris", "Novak", "Mid-Market", 1.05, 5.0, None, None),
    ("Greta", "Lund", "Enterprise", 1.10, 4.0, None, None),
    ("Omar", "Thorne", "Enterprise", 0.90, 7.0, None, None),
    ("Willa", "Achebe", "Enterprise", 1.00, 3.0, None, None),
]


# ---------------------------------------------------------------- helpers

class Ids:
    """Salesforce style 18 character ids, counted per object prefix."""

    def __init__(self):
        self.n = {}

    def next(self, prefix):
        self.n[prefix] = self.n.get(prefix, 0) + 1
        return f"{prefix}5g0000{self.n[prefix]:06d}AAA"


def clamp(x, lo, hi):
    return max(lo, min(hi, x))


def uuid_from(rng):
    h = f"{rng.getrandbits(128):032x}"
    return f"{h[:8]}-{h[8:12]}-4{h[13:16]}-a{h[17:20]}-{h[20:]}"


def money(x):
    return round(x + 1e-9, 2)


def pick(rng, items, weights):
    return rng.choices(items, weights=weights, k=1)[0]


# ---------------------------------------------------------------- the build

class World:
    def __init__(self, seed=SEED):
        self.rng = random.Random(seed)
        self.ids = Ids()
        self.tables = {}
        self.ai_factor = {}

    # ------------------------------------------------------------ people

    def new_company(self):
        rng = self.rng
        while True:
            suffix, industry = rng.choice(INDUSTRIES)
            name = f"{rng.choice(NAME_PARTS)} {rng.choice(NAME_MIDDLES)} {suffix}"
            if name not in self.companies:
                break
        domain = name.lower().replace(" and ", "").replace(" ", "").replace("-", "")
        company = {"name": name, "domain": f"{domain}.example.com", "industry": industry,
                   "state": rng.choice(STATES)}
        self.companies[name] = company
        self.company_list.append(company)
        return company

    def new_person(self, company=None, band=None):
        rng = self.rng
        if company is None:
            if self.company_list and rng.random() < 0.06:
                company = rng.choice(self.company_list)  # a colleague
            else:
                company = self.new_company()
        first, last = rng.choice(FIRST_NAMES), rng.choice(LAST_NAMES)
        if band is None:
            band = pick(rng, [b[0] for b in BANDS], WEB_BAND_WEIGHTS)
        kind = "normal"
        r = rng.random()
        if r < 0.008:
            kind = "test"
        elif r < 0.014:
            kind = "internal"
        if kind == "test":
            first, last = "Test", rng.choice(["Test", "Lead", "Form", "Asdf"])
            email = rng.choice([f"test{rng.randint(1, 999)}@{INTERNAL_DOMAIN}",
                                f"asdf{rng.randint(1, 99)}@test.example.com",
                                f"test.lead{rng.randint(1, 999)}@gmail.com"])
            company = {"name": rng.choice(["Test", "Test Co", "asdf", "Roadwren QA"]),
                       "domain": "test.example.com", "industry": "Other", "state": "IL"}
        elif kind == "internal":
            email = f"{first.lower()}.{last.lower()}@{INTERNAL_DOMAIN}"
            company = {"name": "Roadwren", "domain": INTERNAL_DOMAIN,
                       "industry": "Other", "state": "IL"}
        elif rng.random() < 0.09:
            email = f"{first.lower()}{last.lower()}{rng.randint(1, 99)}@{rng.choice(FREE_DOMAINS)}"
        else:
            email = f"{first.lower()}.{last.lower()}@{company['domain']}"
        lo, hi = BAND[band][1], BAND[band][2]
        vehicles = int(round(math.exp(rng.uniform(math.log(lo), math.log(hi + 1))))) if lo > 1 \
            else rng.randint(1, 19)
        return {"first": first, "last": last, "email": email, "company": company,
                "band": band, "vehicles": clamp(vehicles, lo, hi), "kind": kind,
                "title": rng.choice(TITLES)}

    # ------------------------------------------------------------ AI answer check

    def build_citations(self):
        """One row per engine, week and buyer question (docs/spec-ai-search.md).

        Uses its own random stream. Every number in a row can be recomputed from
        the row's text: brands_named lists the brands in the order the answer
        names them, and cited_urls lists every link the answer gives.
        """
        rng = random.Random(self.rng.getrandbits(32))
        rows, weekly = [], {}
        weeks = [START + timedelta(days=7 * i) for i in range(((END - START).days + 1) // 7)]
        for engine, base, gain, link_p in AI_ENGINES:
            for wi, week in enumerate(weeks):
                drift = rng.gauss(0, 0.25)   # some weeks an engine favours Roadwren more
                down = (engine, week) in UNREACHABLE
                named = ok = 0
                for qi, (qtype, question) in enumerate(AI_QUESTIONS):
                    checked = datetime.combine(week, time(14)) + timedelta(
                        minutes=3 * qi + rng.randint(0, 2), seconds=rng.randint(0, 59))
                    row = {"run_week": iso_date(week), "checked_at": iso_utc(checked),
                           "engine": engine, "question_id": f"aq{qi + 1:02d}",
                           "question_type": qtype, "question": question}
                    if down:
                        rows.append(dict(row, status="unreachable", answer_text="",
                                         brands_named="", cited_urls=""))
                        continue
                    logit = base + gain * wi / (len(weeks) - 1) + QUESTION_EASE[qtype] + drift
                    has_rw = rng.random() < 1 / (1 + math.exp(-logit))
                    k = pick(rng, [2, 3, 4, 5], [0.25, 0.35, 0.28, 0.12])
                    brands = []
                    while len(brands) < k - (1 if has_rw else 0):
                        c = pick(rng, COMPETITORS, COMPETITOR_WEIGHTS)
                        if c not in brands:
                            brands.append(c)
                    if has_rw:
                        brands.insert(rng.randint(0, len(brands)), "Roadwren")
                    urls = []
                    for b in brands:
                        if b != "Roadwren" and rng.random() < 0.5:
                            urls.append(f"https://{b.lower().replace(' ', '-')}.example/")
                    if has_rw and rng.random() < link_p:
                        urls.append(SITE + rng.choice(ROADWREN_PAGES))
                    for _ in range(pick(rng, [0, 1, 2, 3], [0.15, 0.35, 0.3, 0.2])):
                        urls.append(f"https://{rng.choice(OTHER_SITES)}/{rng.randint(100, 999)}")
                    rng.shuffle(urls)
                    text = (f"The tools most often recommended here are "
                            f"{', '.join(brands[:-1])} and {brands[-1]}. "
                            + rng.choice(["Pick by fleet size and the features you need.",
                                          "Most offer a free trial, so test two before you buy.",
                                          "Check what each charges per vehicle before you sign."]))
                    rows.append(dict(row, status="ok", answer_text=text,
                                     brands_named=";".join(brands), cited_urls=";".join(urls)))
                    ok += 1
                    named += has_rw
                if ok:
                    weekly.setdefault(week, []).append(named / ok)
        rows.sort(key=lambda r: (r["run_week"], r["engine"], r["question_id"]))
        self.tables["ai_citations"] = rows
        # Share of answers naming Roadwren each week, averaged over the engines
        # that answered, scaled so the year averages 1.
        vis = {w: sum(v) / len(v) for w, v in weekly.items()}
        mean = sum(vis.values()) / len(vis)
        self.ai_factor = {w: v / mean for w, v in vis.items()}
        # Nov 30 starts a week with no run; it keeps the last run's level.
        last = max(vis)
        self.ai_factor[last + timedelta(days=7)] = self.ai_factor[last]

    # ------------------------------------------------------------ web traffic

    def build_traffic(self):
        """Visitors, sessions and form fills. GA4 events are written from these."""
        rng = self.rng
        self.companies, self.company_list = {}, []
        self.sessions, self.fills = [], []
        days = (END - START).days + 1
        for i in range(days):
            day = START + timedelta(days=i)
            growth = 1 + 0.35 * i / days
            weekday = [1.15, 1.18, 1.15, 1.1, 1.0, 0.6, 0.55][day.weekday()]
            holiday = 0.6 if (day.month == 12 and day.day >= 22) or (day.month == 1 and day.day <= 2) \
                or (day.month == 11 and 26 <= day.day <= 27) or (day.month == 7 and day.day == 4) else 1.0
            n = int(rng.gauss(100, 10) * growth * weekday * holiday)
            for _ in range(max(n, 0)):
                self.new_visitor(day)
        self.sessions.sort(key=lambda s: s["start"])
        self.fills.sort(key=lambda f: f["at"])

    def pick_channel(self, day, returning):
        rng = self.rng
        if returning:
            weights = [0.14, 0.03, 0.05, 0.06, 0.24, 0.05, 0.40, 0.03]
        else:
            weights = [0.28, 0.10, 0.04, 0.07, 0.29, 0.05, 0.14, 0.03]
        # More AI answers naming Roadwren that week, more AI search visits.
        weights = list(weights)
        weights[5] *= self.ai_factor.get(day - timedelta(days=day.weekday()), 1.0)
        ch = pick(rng, ["paid_search", "paid_social", "email", "referral", "organic",
                        "ai", "direct", "other"], weights)
        s = {"channel": ch, "source": None, "medium": None, "campaign": None,
             "referrer": None, "gclid": None, "msclkid": None, "platform": None}
        if ch == "paid_search":
            platform = "google" if rng.random() < 0.78 else "microsoft"
            live = [c for c in AD_CAMPAIGNS if c[0] == platform and c[5] <= day
                    and not any(a <= day <= b for a, b in c[6])]
            camp = pick(rng, live, [c[4] for c in live])
            s.update(platform=platform, source=platform if platform == "google" else "bing",
                     medium="cpc", campaign=camp[1],
                     referrer="www.google.com" if platform == "google" else "www.bing.com")
            if platform == "google":
                s["gclid"] = "Cj0KCQ" + "".join(rng.choices("ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz0123456789", k=34))
            else:
                s["msclkid"] = f"{rng.getrandbits(128):032x}"
        elif ch == "paid_social":
            s.update(source="linkedin", medium="paid_social",
                     campaign=rng.choice(["ops_leaders", "safety_scores"]),
                     referrer="www.linkedin.com")
        elif ch == "email":
            s.update(source="hubspot", medium="email",
                     campaign=pick(rng, ["october_issue", "monthly_update", "webinar_invite"],
                                   [0.3, 0.5, 0.2]) if day >= date(2026, 10, 1)
                     else pick(rng, ["monthly_update", "webinar_invite"], [0.7, 0.3]))
        elif ch == "referral":
            s["referrer"] = rng.choice(["fleetopsforum.example.com", "hvacpros.example.com",
                                        "lastmilejournal.example.com", "partners.example.com",
                                        "www.fieldtechreview.example.com"])
            if rng.random() < 0.25:
                s.update(source="fleet_summit", medium="referral", campaign="fleet_summit")
        elif ch == "organic":
            s["referrer"] = pick(rng, ["www.google.com", "www.bing.com", "duckduckgo.com",
                                       "search.brave.com", "search.yahoo.com"],
                                 [0.82, 0.08, 0.05, 0.03, 0.02])
        elif ch == "ai":
            s["referrer"] = pick(rng, AI_DOMAINS, [0.55, 0.18, 0.12, 0.08, 0.07])
            if s["referrer"] == "chatgpt.com" and rng.random() < DARK_AI_SHARE:
                s.update(source="chatgpt.com", referrer=None)   # planted 13
        elif ch == "other":
            s.update(source=rng.choice(["facebook", "newsletter", "partner"]),
                     medium=rng.choice(["social", "banner", "paid-social", "Social"]),
                     campaign=rng.choice(["spring_promo", "fleet_week", ""]))
        return s

    def new_visitor(self, day):
        rng = self.rng
        consent = rng.random() >= 0.12
        first_local = datetime.combine(day, time(0)) + timedelta(
            minutes=int(clamp(rng.gauss(13.5, 3.2), 6, 22.9) * 60))
        start = from_local(first_local, GA4_TZ)
        uid = f"{rng.randint(10 ** 8, 2 * 10 ** 9)}.{int((start - datetime(1970, 1, 1)).total_seconds())}"
        visitor = {"uid": uid if consent else None, "consent": consent,
                   "device": pick(rng, ["desktop", "mobile", "tablet"], [0.7, 0.27, 0.03]),
                   "first_start": start, "person": None, "first_touch": None}
        n = pick(rng, [1, 2, 3, 4, 5, 6], [0.64, 0.2, 0.09, 0.04, 0.02, 0.01])
        intent = rng.random()
        t = start
        for k in range(n):
            if k:
                t = t + timedelta(days=rng.expovariate(1 / 6.0), minutes=rng.randint(0, 600))
                if t.date() > END + timedelta(days=0) or to_local(t, GA4_TZ).date() > END:
                    break
            s = self.pick_channel(day if k == 0 else to_local(t, GA4_TZ).date(), returning=k > 0)
            s.update(visitor=visitor, start=t, number=k + 1, sid=int((t - datetime(1970, 1, 1)).total_seconds()),
                     lost_click_id=bool(s["gclid"] or s["msclkid"]) and rng.random() < 0.06)
            if visitor["first_touch"] is None:
                visitor["first_touch"] = s
            self.sessions.append(s)
            base = {"paid_search": 0.10 if s["campaign"] == "brand_search" else 0.05,
                    "paid_social": 0.02, "email": 0.04, "referral": 0.05, "organic": 0.04,
                    "ai": 0.07, "direct": 0.05, "other": 0.025}[s["channel"]]
            p = base * (1.6 if k else 1.0) * (0.4 + 1.2 * intent)
            if visitor["person"] is not None:
                p *= 0.3
            s["fill"] = None
            if rng.random() < p:
                self.add_fill(s)

    def add_fill(self, s):
        rng = self.rng
        v = s["visitor"]
        repeat = v["person"] is not None
        if not repeat:
            v["person"] = self.new_person()
        person = v["person"]
        email = person["email"]
        form = "demo_request" if rng.random() < 0.86 else "fleet_cost_calculator"
        band = person["band"]
        variant = None
        if repeat:
            r = rng.random()
            if r < 0.4:   # planted 1: same email, different capitals or a space
                variant = "case"
                email = rng.choice([email.title(), email.upper(), " " + email, email + " ",
                                    email[0].upper() + email[1:]])
            elif r < 0.52 and person["kind"] == "normal":  # planted 1: same person, other form, other address
                variant = "other_email"
                form = "fleet_cost_calculator" if form == "demo_request" else "demo_request"
                email = f"{person['first'].lower()}{person['last'].lower()}{rng.randint(1, 99)}@{rng.choice(FREE_DOMAINS)}"
            if rng.random() < 0.12:
                i = [b[0] for b in BANDS].index(band)
                band = BANDS[clamp(i + rng.choice([-1, 1]), 0, 5)][0]
                person["band"] = band
        at = s["start"] + timedelta(minutes=rng.randint(1, 14), seconds=rng.randint(0, 59))
        has_utm = v["consent"] and not s["lost_click_id"]
        fill = {"id": uuid_from(rng), "session": s, "at": at, "form": form, "email": email,
                "person": person, "band": band, "variant": variant,
                "utm_source": s["source"] if has_utm else None,
                "utm_medium": s["medium"] if has_utm else None,
                "utm_campaign": s["campaign"] if has_utm else None,
                "gclid": s["gclid"] if has_utm else None,
                "msclkid": s["msclkid"] if has_utm else None,
                "referring_domain": s["referrer"] if has_utm else None}
        # Not behind consent: it is the visitor's typed answer, not tracking.
        fill["heard_from"] = heard_from_for(fill["id"], form, v["first_touch"]["channel"], at.date())
        s["fill"] = fill
        self.fills.append(fill)

    # ------------------------------------------------------------ GA4

    def build_events(self):
        rng = self.rng
        rows = []
        pages = [("/", "Roadwren | Fleet telematics"), ("/pricing", "Pricing | Roadwren"),
                 ("/features/live-location", "Live location | Roadwren"),
                 ("/features/safety-scores", "Driver safety scores | Roadwren"),
                 ("/features/maintenance", "Maintenance alerts | Roadwren"),
                 ("/blog/fleet-fuel-costs", "Cutting fleet fuel costs | Roadwren"),
                 ("/customers", "Customers | Roadwren")]
        for s in self.sessions:
            v = s["visitor"]
            ft = v["first_touch"]
            landing = pages[0] if s["channel"] in ("direct", "paid_search") and rng.random() < 0.5 \
                else rng.choice(pages)
            qs = []
            if s["source"]:
                qs += [f"{k}={s[f]}" for k, f in (("utm_source", "source"), ("utm_medium", "medium"),
                                                   ("utm_campaign", "campaign")) if s[f] is not None]
            if s["gclid"]:
                qs.append(f"gclid={s['gclid']}")
            if s["msclkid"]:
                qs.append(f"msclkid={s['msclkid']}")
            url = SITE + landing[0] + ("?" + "&".join(qs) if qs else "")
            cts = {"manual_campaign_name": s["campaign"], "manual_source": s["source"],
                   "manual_medium": s["medium"], "gclid": s["gclid"], "dclid": None,
                   "srsltid": None}
            if not any([s["campaign"], s["source"], s["medium"], s["gclid"]]):
                cts = None
            user_ts = {"name": ft["campaign"] or ("(organic)" if ft["channel"] == "organic"
                                                  else "(referral)" if ft["referrer"] else
                                                  "(not set)" if ft["source"] else "(direct)"),
                       "medium": ft["medium"] or ("organic" if ft["channel"] == "organic" else
                                                  "referral" if ft["referrer"] else "(none)"),
                       "source": ft["source"] or (ft["referrer"].replace("www.", "") if ft["referrer"]
                                                  else "(direct)")}
            t = s["start"]
            seq = []
            if s["number"] == 1:
                seq.append(("first_visit", landing, True))
            seq.append(("session_start", landing, True))
            seq.append(("page_view", landing, True))
            for _ in range(int(rng.expovariate(1 / 1.3))):
                seq.append(("page_view", rng.choice(pages), False))
            if rng.random() < 0.55:
                seq.append(("user_engagement", landing, False))
            if rng.random() < 0.38:
                seq.append(("scroll", landing, False))
            if s["fill"]:
                seq.append(("page_view", ("/demo", "Book a demo | Roadwren"), False))
                seq.append(("form_start", ("/demo", "Book a demo | Roadwren"), False))
                seq.append(("generate_lead", ("/demo", "Book a demo | Roadwren"), False))
            for name, page, first in seq:
                if name == "generate_lead":
                    t = s["fill"]["at"]
                else:
                    t = t + timedelta(seconds=rng.randint(0, 3) if first else rng.randint(4, 90))
                params = []
                no_session = not v["consent"] or rng.random() < 0.004  # planted 11
                if not no_session:
                    params.append(("ga_session_id", None, s["sid"]))
                    params.append(("ga_session_number", None, s["number"]))
                params.append(("page_location", url if first else SITE + page[0], None))
                params.append(("page_title", page[1], None))
                if first and s["referrer"]:
                    params.append(("page_referrer", f"https://{s['referrer']}/", None))
                if name in ("user_engagement", "scroll", "page_view") and not first:
                    params.append(("engagement_time_msec", None, rng.randint(800, 90000)))
                if name == "scroll":
                    params.append(("percent_scrolled", None, 90))
                if name in ("form_start", "generate_lead"):
                    params.append(("form_id", s["fill"]["form"], None))
                if name == "generate_lead":
                    params.append(("form_submission_id", s["fill"]["id"], None))
                local = to_local(t, GA4_TZ)
                row = {
                    "event_date": local.strftime("%Y%m%d"),
                    "event_timestamp": int((t - datetime(1970, 1, 1)).total_seconds() * 1_000_000)
                    + rng.randint(0, 999_999),
                    "event_name": name,
                    "event_params": [{"key": k, "value": {"string_value": sv, "int_value": iv,
                                                          "float_value": None, "double_value": None}}
                                     for k, sv, iv in params],
                    "user_pseudo_id": v["uid"],
                    "user_first_touch_timestamp": int((v["first_start"] - datetime(1970, 1, 1)).total_seconds()
                                                      * 1_000_000) if v["consent"] else None,
                    "privacy_info": {"analytics_storage": "Yes" if v["consent"] else "No",
                                     "ads_storage": "Yes" if v["consent"] else "No"},
                    "device": {"category": v["device"],
                               "operating_system": {"desktop": "Windows", "mobile": "iOS",
                                                    "tablet": "Android"}[v["device"]],
                               "web_info": {"browser": "Chrome", "hostname": "roadwren.example"}},
                    "geo": {"country": "United States", "region": None, "city": None},
                    "traffic_source": user_ts if v["consent"] else None,
                    "collected_traffic_source": cts if first and v["consent"] else None,
                    "stream_id": "4821093310",
                    "platform": "WEB",
                }
                rows.append(row)
                if rng.random() < 0.008:  # planted 11: the tag fired twice
                    rows.append(json.loads(json.dumps(row)))
        rows.sort(key=lambda r: r["event_timestamp"])
        self.tables["events"] = rows

    # ------------------------------------------------------------ ad platforms

    def build_ads(self):
        rng = self.rng
        clicks = {}   # (platform, campaign, local date) -> sessions
        for s in self.sessions:
            if s["platform"]:
                tz = GOOGLE_TZ if s["platform"] == "google" else MICROSOFT_TZ
                key = (s["platform"], s["campaign"], to_local(s["start"], tz).date())
                clicks[key] = clicks.get(key, 0) + 1
        # Planted 12: the platform counts every form fill within 30 days of an ad
        # click on that click's day, whatever the channel of the session with the
        # form, plus modeled conversions. The CRM keeps one lead per email.
        credited = {}  # (platform, campaign, local date) -> [fill time, ...]
        last_click = {}
        for s in self.sessions:   # sessions are in time order
            v = s["visitor"]
            if s["platform"] and v["consent"]:
                last_click[(v["uid"], s["platform"])] = s
            if s["fill"] and v["consent"]:
                for platform, tz in (("google", GOOGLE_TZ), ("microsoft", MICROSOFT_TZ)):
                    c = last_click.get((v["uid"], platform))
                    if c and s["fill"]["at"] - c["start"] <= timedelta(days=30):
                        key = (platform, c["campaign"], to_local(c["start"], tz).date())
                        credited.setdefault(key, []).append(s["fill"]["at"])
        google, microsoft = [], []
        for idx, (platform, name, cpc, ctr, _, first, paused) in enumerate(AD_CAMPAIGNS):
            tz = GOOGLE_TZ if platform == "google" else MICROSOFT_TZ
            cid = 20000000000 + idx * 7919 if platform == "google" else 480000000 + idx * 131
            day = first
            while day <= END:
                off = any(a <= day <= b for a, b in paused)
                sessions = clicks.get((platform, name, day), 0)
                n_clicks = 0 if off else sessions + int(sessions * rng.uniform(0.08, 0.3))
                impressions = 0 if off else int(n_clicks / ctr * rng.uniform(0.85, 1.15)) + rng.randint(0, 20)
                cost = 0.0 if off else money(n_clicks * cpc * rng.uniform(0.8, 1.2))
                fills = credited.get((platform, name, day), [])
                modeled = 0 if off or not n_clicks else (1 if rng.random() < 0.07 else 0)
                value_per = BAND["50-199"][4] / 12
                # Planted 8: first load the next morning, restated the next Monday.
                first_load = from_local(datetime.combine(day + timedelta(days=1), time(6, 10)), tz)
                monday = day + timedelta(days=7 - day.weekday())
                restate = from_local(datetime.combine(monday, time(7, 40)), tz)
                loads = [first_load]
                if restate <= EXPORT_AT:
                    loads.append(restate)
                for n, loaded in enumerate(loads):
                    final = n == len(loads) - 1 and len(loads) > 1
                    conv = sum(1 for f in fills if f <= loaded) + (modeled if final or len(loads) == 1 else 0)
                    c_cost = cost if final or off else money(cost * rng.uniform(1.0, 1.04))
                    c_clicks = n_clicks if final or off else n_clicks + rng.choice([0, 0, 1, 2])
                    if platform == "google":
                        google.append({
                            "customer_id": "4417203958", "campaign_id": cid,
                            "campaign_name": name, "campaign_status": "PAUSED" if off else "ENABLED",
                            "segments_date": iso_date(day),
                            "metrics_impressions": impressions, "metrics_clicks": c_clicks,
                            "metrics_cost_micros": int(round(c_cost * 1_000_000)),
                            "metrics_conversions": float(conv),
                            "metrics_conversions_value": money(conv * value_per),
                            "customer_currency_code": "USD", "customer_time_zone": GOOGLE_TZ,
                            "_loaded_at": iso_utc(loaded)})
                    else:
                        microsoft.append({
                            "AccountId": 187264530, "AccountName": "Roadwren",
                            "CampaignId": cid, "CampaignName": name,
                            "CampaignStatus": "Paused" if off else "Active",
                            "TimePeriod": iso_date(day), "Impressions": impressions,
                            "Clicks": c_clicks, "Spend": f"{c_cost:.2f}",
                            "Conversions": conv, "Revenue": f"{conv * value_per:.2f}",
                            "CurrencyCode": "USD", "TimeZone": "PacificTimeUSCanadaTijuana",
                            "_loaded_at": iso_utc(loaded)})
                day += timedelta(days=1)
        google.sort(key=lambda r: (r["_loaded_at"], r["campaign_id"], r["segments_date"]))
        microsoft.sort(key=lambda r: (r["_loaded_at"], r["CampaignId"], r["TimePeriod"]))
        self.tables["campaign_stats"] = google
        self.tables["campaign_performance"] = microsoft

    # ------------------------------------------------------------ HubSpot

    def build_hubspot(self):
        source_map = {"paid_search": "PAID_SEARCH", "paid_social": "PAID_SOCIAL",
                      "email": "EMAIL_MARKETING", "referral": "REFERRALS",
                      "organic": "ORGANIC_SEARCH", "ai": "REFERRALS", "direct": "DIRECT_TRAFFIC",
                      "other": "OTHER_CAMPAIGNS"}
        contacts, subs, by_email = [], [], {}
        for f in self.fills:
            key = f["email"].strip().lower()   # HubSpot matches email without case
            c = by_email.get(key)
            if c is None:
                ft = f["session"]["visitor"]["first_touch"] if f["session"]["visitor"]["consent"] \
                    else f["session"]
                c = {"hs_object_id": 50_000_000 + len(contacts) * 3 + 1,
                     "email": key, "firstname": f["person"]["first"], "lastname": f["person"]["last"],
                     "company": f["person"]["company"]["name"], "jobtitle": f["person"]["title"],
                     "fleet_size": f["band"], "createdate": iso_utc(f["at"]),
                     "lastmodifieddate": iso_utc(f["at"]), "lifecyclestage": "lead",
                     "hs_analytics_source": ("DIRECT_TRAFFIC" if ft["channel"] == "ai" and not ft["referrer"]
                                             else source_map[ft["channel"]])
                     if f["session"]["visitor"]["consent"]
                     else "OFFLINE",
                     "hs_analytics_source_data_1": (ft["source"] or ft["referrer"] or "")
                     if f["session"]["visitor"]["consent"] else "",
                     "hs_analytics_source_data_2": (ft["campaign"] or "")
                     if f["session"]["visitor"]["consent"] else "",
                     "num_conversion_events": 0, "first_conversion_date": iso_utc(f["at"]),
                     "recent_conversion_date": "", "heard_from": ""}
                by_email[key] = c
                contacts.append(c)
            c["num_conversion_events"] += 1
            c["recent_conversion_date"] = iso_utc(f["at"])
            c["lastmodifieddate"] = iso_utc(f["at"])
            c["fleet_size"] = f["band"]
            if f["heard_from"]:   # a blank answer never wipes a stored one
                c["heard_from"] = f["heard_from"]
            v = f["session"]["visitor"]
            subs.append({
                "conversion_id": f["id"],
                "form_guid": {"demo_request": "7c1e2a90-5b3d-4c11-9a0e-3f6d2b8e4a10",
                              "fleet_cost_calculator": "d2f0b6c4-81e7-4a3b-b5d9-0c4e7a1f9b22"}[f["form"]],
                "form_name": {"demo_request": "Demo request",
                              "fleet_cost_calculator": "Fleet cost calculator"}[f["form"]],
                "contact_id": c["hs_object_id"], "submitted_at": iso_utc(f["at"]),
                "page_url": f"{SITE}/demo" if f["form"] == "demo_request" else f"{SITE}/tools/fleet-cost",
                "hutk": f"{abs(hash_str(v['uid'])):032x}"[:32] if v["consent"] else "",
                "ga_client_id": v["uid"] or "",
                "email": f["email"], "firstname": f["person"]["first"],
                "lastname": f["person"]["last"], "company": f["person"]["company"]["name"],
                "fleet_size": f["band"], "heard_from": f["heard_from"],
                "utm_source": f["utm_source"] or "", "utm_medium": f["utm_medium"] or "",
                "utm_campaign": f["utm_campaign"] or "", "gclid": f["gclid"] or "",
                "msclkid": f["msclkid"] or "", "referring_domain": f["referring_domain"] or "",
                "ad_user_data_consent": "granted" if v["consent"] else "denied"})
        self.tables["contacts"] = contacts
        self.tables["form_submissions"] = subs

    # ------------------------------------------------------------ Salesforce

    def build_salesforce(self):
        rng = self.rng
        ids = self.ids
        self.users = []
        integration = {"Id": ids.next("005"), "FirstName": "Integration", "LastName": "User",
                       "Name": "Integration User", "Email": f"integration@{INTERNAL_DOMAIN}",
                       "Title": "API user", "Department": "Systems", "IsActive": True,
                       "CreatedDate": iso_utc(datetime(2025, 9, 2, 15)), "ManagerId": "",
                       "_team": None}
        manager = {"Id": ids.next("005"), "FirstName": "Hollis", "LastName": "Fenwick",
                   "Name": "Hollis Fenwick", "Email": f"hollis.fenwick@{INTERNAL_DOMAIN}",
                   "Title": "Head of Sales", "Department": "Sales", "IsActive": True,
                   "CreatedDate": iso_utc(datetime(2025, 9, 2, 15)), "ManagerId": "", "_team": None}
        self.users += [integration, manager]
        self.reps = []
        for first, last, team, skill, speed, hired, left in REPS:
            u = {"Id": ids.next("005"), "FirstName": first, "LastName": last,
                 "Name": f"{first} {last}", "Email": f"{first.lower()}.{last.lower()}@{INTERNAL_DOMAIN}",
                 "Title": f"Account Executive, {team}", "Department": "Sales",
                 "IsActive": left is None,
                 "CreatedDate": iso_utc(datetime.combine(hired or date(2025, 9, 15), time(15))),
                 "ManagerId": manager["Id"], "_team": team, "_skill": skill, "_speed": speed,
                 "_hired": hired or date(2025, 1, 1), "_left": left or date(2027, 1, 1)}
            self.users.append(u)
            self.reps.append(u)
        self.integration = integration

        self.build_campaigns()
        self.leads, self.lead_by_email = [], {}
        for f in self.fills:
            self.apply_fill(f)
        self.build_imports()
        self.leads.sort(key=lambda lead: lead["_created"])
        self.accounts, self.account_by_name = [], {}
        self.opps, self.history = [], []
        for lead in self.leads:
            self.work_lead(lead)
        self.build_rep_sourced()
        self.build_expansions()
        self.plant_merged_accounts()

    def build_campaigns(self):
        ids = self.ids
        self.campaigns, self.campaign_by_name = [], {}
        for ch in CHANNELS:
            parent = {"Id": ids.next("701"), "Name": ch, "ParentId": "", "Type": ch,
                      "Status": "In Progress", "StartDate": "2025-12-01", "EndDate": "",
                      "IsActive": True}
            self.campaigns.append(parent)
            for child in CHILD_CAMPAIGNS.get(ch, []) + [f"{ch} - Other"]:
                start = "2026-03-02" if child == "maintenance_alerts" else \
                    "2026-03-18" if child == "fleet_summit" else \
                    "2026-10-01" if child == "october_issue" else "2025-12-01"
                end = "2026-03-20" if child == "fleet_summit" else \
                    "2026-10-31" if child == "october_issue" else ""
                c = {"Id": ids.next("701"), "Name": child, "ParentId": parent["Id"], "Type": ch,
                     "Status": "Completed" if end else "In Progress", "StartDate": start,
                     "EndDate": end, "IsActive": not end}
                self.campaigns.append(c)
                self.campaign_by_name[child.lower()] = c

    def campaign_for(self, channel, utm_campaign):
        c = self.campaign_by_name.get((utm_campaign or "").strip().lower())
        if c and c["Name"] not in CHANNELS:
            return c
        return self.campaign_by_name[f"{channel} - Other".lower()]

    def new_lead(self, created, person, band, source_fields, lead_source, kind):
        b = BAND.get(band) if band else None
        lead = {
            "Id": self.ids.next("00Q"), "FirstName": person["first"], "LastName": person["last"],
            "Email": person.get("typed_email", person["email"]), "Company": person["company"]["name"],
            "Title": person["title"], "State": person["company"]["state"],
            "Industry": person["company"]["industry"],
            "LeadSource": lead_source, "Status": "Open - Not Contacted",
            "Lifecycle_Stage__c": "", "Stage_Reason__c": "",
            "Fleet_Size__c": band or "", "Segment__c": b[3] if b else "",
            "Expected_Annual_Value__c": b[4] if b and b[4] else "",
            "Referring_Domain__c": source_fields.get("referring_domain") or "",
            "Landing_Page__c": source_fields.get("landing") or "",
            "UTM_Source__c": source_fields.get("utm_source") or "",
            "UTM_Medium__c": source_fields.get("utm_medium") or "",
            "UTM_Campaign__c": source_fields.get("utm_campaign") or "",
            "GCLID__c": source_fields.get("gclid") or "",
            "MSCLKID__c": source_fields.get("msclkid") or "",
            "Heard_From__c": source_fields.get("heard_from") or "",
            "Form_Fill_Count__c": 1 if kind == "web" else 0,
            "Latest_Form_Fill_Date__c": iso_utc(created) if kind == "web" else "",
            "First_MQL_Date__c": "", "Latest_MQL_Date__c": "", "MQL_Count__c": 0,
            "SQL_Date__c": "", "Disqualified_Date__c": "", "First_Response_Date__c": "",
            "Response_Overdue__c": False, "Lead_Score__c": "",
            "OwnerId": "", "IsConverted": False, "ConvertedDate": "",
            "ConvertedAccountId": "", "ConvertedOpportunityId": "",
            "CreatedDate": iso_utc(created), "CreatedById": self.integration["Id"],
            "_created": created, "_person": person, "_kind": kind, "_fills": [],
        }
        self.leads.append(lead)
        return lead

    def apply_fill(self, f):
        """The site's rule: an exact email match updates the open lead, else a new lead."""
        lead = self.lead_by_email.get(f["email"])
        fields = {k: f[k] for k in ("utm_source", "utm_medium", "utm_campaign", "gclid",
                                    "msclkid", "referring_domain")}
        fields["landing"] = SITE + ("/demo" if f["form"] == "demo_request" else "/tools/fleet-cost")
        fields["heard_from"] = f["heard_from"]
        if lead is None or lead["IsConverted"]:
            person = dict(f["person"], typed_email=f["email"])
            channel = channel_for(f["utm_medium"], f["referring_domain"])
            lead = self.new_lead(f["at"], person, f["band"], fields, channel, "web")
            lead["_fills"].append(f)
            self.lead_by_email[f["email"]] = lead
            self.add_member(lead, self.campaign_for(channel, f["utm_campaign"]), f["at"])
            self.judge(lead, f["at"], f["band"])
            return
        lead["_fills"].append(f)
        lead["Form_Fill_Count__c"] += 1
        lead["Latest_Form_Fill_Date__c"] = iso_utc(f["at"])
        for k, col in (("utm_source", "UTM_Source__c"), ("utm_medium", "UTM_Medium__c"),
                       ("utm_campaign", "UTM_Campaign__c"), ("gclid", "GCLID__c"),
                       ("msclkid", "MSCLKID__c"), ("referring_domain", "Referring_Domain__c")):
            if f[k]:
                lead[col] = f[k]
        if f["heard_from"]:
            lead["Heard_From__c"] = f["heard_from"]
        lead["LeadSource"] = channel_for(lead["UTM_Medium__c"], lead["Referring_Domain__c"])
        changed = f["band"] != lead["Fleet_Size__c"]
        if changed:
            b = BAND[f["band"]]
            lead["Fleet_Size__c"], lead["Segment__c"] = f["band"], b[3]
            lead["Expected_Annual_Value__c"] = b[4] or ""
        if lead["Lifecycle_Stage__c"] in ("Nurture", "New") or changed:
            self.judge(lead, f["at"], f["band"])

    def judge(self, lead, at, band):
        """Brief section 4 and 5: the stage the Flow sets."""
        email = lead["Email"].strip().lower()
        free = any(email.endswith("@" + d) for d in FREE_DOMAINS)
        if lead["Lifecycle_Stage__c"] == "New" and lead["Stage_Reason__c"] == "Free email needs review":
            return
        if not band:
            stage, reason = "New", ""
        elif BAND[band][1] < 20:
            stage, reason = "Nurture", "Below fleet threshold"
        elif free:
            stage, reason = "New", "Free email needs review"
        else:
            stage, reason = "MQL", ""
        before = lead["Lifecycle_Stage__c"]
        lead["Lifecycle_Stage__c"], lead["Stage_Reason__c"] = stage, reason
        if stage == "MQL" and before != "MQL":
            self.mark_mql(lead, at)

    def mark_mql(self, lead, at):
        if not lead["First_MQL_Date__c"]:
            lead["First_MQL_Date__c"] = iso_utc(at)
        lead["Latest_MQL_Date__c"] = iso_utc(at)
        lead["_mql_at"] = at
        lead["MQL_Count__c"] += 1

    def add_member(self, lead, campaign, at):
        self.members = getattr(self, "members", [])
        self.first_campaign = getattr(self, "first_campaign", {})
        self.first_campaign.setdefault(lead["Id"], campaign["Id"])
        self.members.append({"Id": self.ids.next("00v"), "CampaignId": campaign["Id"],
                             "LeadId": lead["Id"], "ContactId": "", "Status": "Responded",
                             "HasResponded": True, "FirstRespondedDate": iso_date(at.date()),
                             "CreatedDate": iso_utc(at)})

    def build_imports(self):
        """List imports: no fleet size, and often no source (planted 2)."""
        rng = self.rng
        summit = self.campaign_by_name["fleet_summit"]
        partner = self.campaign_by_name["referral - other"]
        batches = [(datetime(2026, 1, 13, 16, 5), 1700, "list", None),
                   (datetime(2026, 3, 23, 14, 30), 1150, "summit", summit),
                   (datetime(2026, 7, 8, 15, 45), 1150, "list", None)]
        d = datetime(2025, 12, 15, 17)
        while d.date() <= END:
            batches.append((d, rng.randint(75, 115), "partner", partner))
            d += timedelta(days=30)
        web_emails = [lead["Email"] for lead in self.leads if lead["_kind"] == "web"]
        for at, n, kind, campaign in batches:
            for _ in range(n):
                if kind == "summit" and rng.random() < 0.12 and web_emails:
                    # planted 3: an existing web lead met at the trade show. The import
                    # matches the exact email and adds a campaign member, not a lead.
                    existing = self.lead_by_email.get(rng.choice(web_emails))
                    if existing and existing["_created"] < at and not existing["IsConverted"]:
                        if not any(m["LeadId"] == existing["Id"] and m["CampaignId"] == summit["Id"]
                                   for m in self.members[-400:]):
                            self.add_member(existing, summit, at)
                        continue
                person = self.new_person(band=pick(rng, [b[0] for b in BANDS],
                                                   [0.25, 0.3, 0.27, 0.1, 0.05, 0.03]))
                if person["kind"] != "normal":
                    person = self.new_person(band=person["band"])
                person["typed_email"] = person["email"]
                source = {"list": "", "summit": "Referral", "partner": "Referral"}[kind]
                lead = self.new_lead(at, person, None, {}, source, kind)
                lead["Lifecycle_Stage__c"] = "New"
                if campaign:
                    self.add_member(lead, campaign, at)

    def rep_for(self, segment, at, lead):
        rng = self.rng
        team = segment if segment in ("Small Business", "Mid-Market", "Enterprise") else "Small Business"
        live = [r for r in self.reps if r["_team"] == team and r["_hired"] <= at.date() < r["_left"]]
        weights = [1.0] * len(live)
        if lead["UTM_Campaign__c"] == "brand_search":
            # Routing quirk: brand search leads lean to one rep, so raw win rates mislead.
            weights = [3.0 if r["FirstName"] == "Jordan" else 1.0 for r in live]
        return pick(rng, live, weights)

    def quality(self, lead):
        rng = self.rng
        kind = lead["_kind"]
        if kind == "list":
            base = 0.22
        elif kind == "summit":
            base = 0.42
        elif kind == "partner":
            base = 0.55
        else:
            campaign = lead["UTM_Campaign__c"]
            base = {"Paid Search": 0.62 if campaign == "brand_search" else
                    0.38 if campaign == "competitor" else 0.47,
                    "Paid Social": 0.30, "Email": 0.40, "Referral": 0.58,
                    "Organic Search": 0.55, "AI Search": 0.60, "Direct": 0.50,
                    "Other": 0.33}[lead["LeadSource"]]
        return clamp(base + rng.gauss(0, 0.16), 0.0, 1.0)

    def work_lead(self, lead):
        rng = self.rng
        person = lead["_person"]
        q = self.quality(lead)
        lead["_q"] = q
        seg_bonus = {"Enterprise": 15, "Mid-Market": 8, "Small Business": 0}.get(lead["Segment__c"], -10)
        score = 30 + 45 * q + seg_bonus + rng.gauss(0, 9)
        if lead["LeadSource"] == "Paid Social":
            score += 22   # the score reads clicks and title, and misjudges paid social
        lead["Lead_Score__c"] = int(clamp(round(score), 1, 99))

        if person["kind"] != "normal":   # planted 10
            if lead["Lifecycle_Stage__c"] == "MQL" and rng.random() < 0.7:
                lead["Lifecycle_Stage__c"] = "Disqualified"
                lead["Stage_Reason__c"] = "Spam or test"
                lead["Disqualified_Date__c"] = iso_utc(lead["_mql_at"] + timedelta(hours=rng.randint(2, 40)))
                lead["Status"] = "Closed - Not Converted"
            lead["OwnerId"] = self.integration["Id"]
            return

        if lead["Stage_Reason__c"] == "Free email needs review" and rng.random() < 0.6:
            at = lead["_created"] + timedelta(hours=rng.randint(4, 72))
            if at < EXPORT_AT:
                lead["Lifecycle_Stage__c"], lead["Stage_Reason__c"] = "MQL", ""
                self.mark_mql(lead, at)

        if lead["_kind"] != "web":
            if rng.random() < 0.24:   # a rep works the import as outbound
                at = lead["_created"] + timedelta(days=rng.randint(2, 60), hours=rng.randint(0, 9))
                if at >= EXPORT_AT:
                    return
                band = pick(rng, [b[0] for b in BANDS[1:]], [0.4, 0.35, 0.15, 0.07, 0.03])
                lead["Fleet_Size__c"], lead["Segment__c"] = band, BAND[band][3]
                lead["Expected_Annual_Value__c"] = BAND[band][4]
                lead["_person"]["vehicles"] = rng.randint(BAND[band][1], BAND[band][2])
                lead["_working_at"] = at
                rep = self.rep_for(lead["Segment__c"], at, lead)
                lead["OwnerId"] = rep["Id"]
                lead["First_Response_Date__c"] = iso_utc(at)
                lead["Lifecycle_Stage__c"], lead["Status"] = "Working", "Working - Contacted"
                self.resolve_working(lead, rep, at, q, 1.0)
            else:
                lead["OwnerId"] = self.integration["Id"]
            return

        stage = lead["Lifecycle_Stage__c"]
        if stage != "MQL":
            lead["OwnerId"] = self.integration["Id"]
            return
        mql = lead["_mql_at"]
        rep = self.rep_for(lead["Segment__c"], mql, lead)
        lead["OwnerId"] = rep["Id"]
        if rng.random() < 0.06:
            lead["Response_Overdue__c"] = mql + timedelta(days=1) < EXPORT_AT
            return
        delay = rep["_speed"] * math.exp(rng.gauss(0, 1.0))
        at = mql + timedelta(hours=delay)
        if at >= EXPORT_AT:
            lead["Response_Overdue__c"] = mql + timedelta(days=1) < EXPORT_AT
            return
        lead["Response_Overdue__c"] = delay > 24
        lead["First_Response_Date__c"] = iso_utc(at)
        lead["Lifecycle_Stage__c"], lead["Status"] = "Working", "Working - Contacted"
        speed = 1.25 if delay < 1 else 1.1 if delay < 4 else 1.0 if delay < 24 else 0.7
        self.resolve_working(lead, rep, at, q, speed)

    def resolve_working(self, lead, rep, at, q, speed):
        rng = self.rng
        done = at + timedelta(days=rng.uniform(1, 18))
        if done >= EXPORT_AT:
            return
        p_sql = clamp(0.09 + 0.56 * q, 0.03, 0.8) * speed
        r = rng.random()
        if r < p_sql:
            lead["Lifecycle_Stage__c"], lead["SQL_Date__c"] = "SQL", iso_utc(done)
            self.convert(lead, rep, done, q, speed)
        elif r < p_sql + 0.45:
            lead["Lifecycle_Stage__c"] = "Nurture"
            lead["Stage_Reason__c"] = pick(rng, ["No budget or timing", "No response"], [0.6, 0.4])
            lead["Status"] = "Closed - Not Converted"
        else:
            lead["Lifecycle_Stage__c"] = "Disqualified"
            lead["Stage_Reason__c"] = pick(rng, ["Not a fleet operator", "Competitor",
                                                 "Student or personal", "Existing customer",
                                                 "Duplicate", "Other"],
                                           [0.35, 0.08, 0.1, 0.07, 0.15, 0.25])
            lead["Disqualified_Date__c"] = iso_utc(done)
            lead["Status"] = "Closed - Not Converted"

    def account_for(self, company, owner, at, band):
        acct = self.account_by_name.get(company["name"])
        if acct is None:
            acct = {"Id": self.ids.next("001"), "Name": company["name"], "Type": "Prospect",
                    "Industry": company["industry"], "BillingState": company["state"],
                    "Website": f"https://www.{company['domain']}", "Fleet_Size__c": band or "",
                    "OwnerId": owner["Id"], "CreatedDate": iso_utc(at), "_created": at}
            self.accounts.append(acct)
            self.account_by_name[company["name"]] = acct
        return acct

    def convert(self, lead, rep, at, q, speed):
        person = lead["_person"]
        acct = self.account_for(person["company"], rep, at, lead["Fleet_Size__c"])
        campaign_id = self.first_campaign.get(lead["Id"], "")
        opp = self.new_opp(acct, rep, at, lead["Fleet_Size__c"], person["vehicles"],
                           lead["LeadSource"], campaign_id, "New Business", q, speed)
        opp["GCLID__c"] = lead["GCLID__c"]
        opp["Lead_Score__c"] = lead["Lead_Score__c"]
        lead.update(IsConverted=True, ConvertedDate=iso_date(at.date()),
                    ConvertedAccountId=acct["Id"], ConvertedOpportunityId=opp["Id"],
                    Status="Closed - Converted")

    def new_opp(self, acct, rep, created, band, vehicles, source, campaign_id, kind, q, speed):
        rng = self.rng
        segment = BAND[band][3] if band and BAND[band][1] >= 20 else "Small Business"
        plan_price = 29 if rng.random() < 0.35 else 19
        amount = vehicles * plan_price * 12
        if vehicles >= 1000:
            amount = round(amount * 0.85, -2)
        if kind == "Expansion":
            amount = round(amount * rng.uniform(0.2, 0.5), -1)
        floor_value = BAND[band][4] if band and BAND[band][4] else amount
        p_win = clamp(0.05 + 0.48 * q, 0.04, 0.75) * rep["_skill"] * (1 + (speed - 1) * 0.5)
        if kind == "Expansion":
            p_win = 0.6
        won = rng.random() < p_win
        mean_days = {"Small Business": 26, "Mid-Market": 52, "Enterprise": 92}[segment]
        if segment == "Enterprise" and created.date() >= date(2026, 5, 1):
            mean_days += 55   # planted for business question 6: enterprise cycles got longer
        if segment == "Mid-Market" and created.date() >= date(2026, 7, 1):
            mean_days += 12
        days = max(4.0, mean_days * math.exp(rng.gauss(0, 0.35)) * (1.0 if won else 0.7))
        reach = len(STAGES) - 1 if won else rng.randint(0, len(STAGES) - 1)
        path = STAGES[:reach + 1]
        if reach >= 2 and rng.random() < 0.11:   # planted 6: moves back a stage
            i = rng.randint(2, reach)
            path = path[:i + 1] + [path[i - 1]] + path[i:]
        path.append("Closed Won" if won else "Closed Lost")
        if won and rng.random() < 0.03:          # planted 6: lost, then won
            path = path[:-1] + ["Closed Lost", "Negotiation", "Closed Won"]
        cuts = sorted(rng.random() for _ in range(len(path) - 1))
        times = [created] + [created + timedelta(days=days * c, hours=rng.randint(0, 8)) for c in cuts]
        times[-1] = created + timedelta(days=days)
        if path[-3:] == ["Closed Lost", "Negotiation", "Closed Won"]:
            times[-1] = times[-2] + timedelta(days=rng.randint(10, 40))
        planned_close = (created + timedelta(days=mean_days)).date()
        opp = {"Id": self.ids.next("006"), "AccountId": acct["Id"],
               "Name": f"{acct['Name']} - {'Pro' if plan_price == 29 else 'Core'}"
                       + (" expansion" if kind == "Expansion" else ""),
               "Type": kind, "StageName": "", "Amount": "", "Probability": 0,
               "ForecastCategoryName": "", "CloseDate": "", "IsClosed": False, "IsWon": False,
               "LeadSource": source, "CampaignId": campaign_id, "OwnerId": rep["Id"],
               "Segment__c": segment, "Fleet_Size__c": band or "", "GCLID__c": "",
               "Lead_Score__c": "", "CreatedDate": iso_utc(created),
               "LastStageChangeDate": "", "_q": q}
        last = None
        for k, (stage, t) in enumerate(zip(path, times)):
            if t >= EXPORT_AT:
                break
            value = floor_value if stage in STAGES[:3] else amount
            close = t.date() if stage.startswith("Closed") else max(planned_close, t.date() + timedelta(days=7))
            self.history.append({
                "Id": self.ids.next("008"), "OpportunityId": opp["Id"], "CreatedDate": iso_utc(t),
                "StageName": stage, "Amount": value,
                "ExpectedRevenue": money(value * STAGE_PROB[stage] / 100),
                "CloseDate": iso_date(close), "Probability": STAGE_PROB[stage],
                "ForecastCategory": FORECAST[stage], "CreatedById": rep["Id"]})
            last = (stage, t, value, close)
        stage, t, value, close = last
        opp.update(StageName=stage, Amount=value, Probability=STAGE_PROB[stage],
                   ForecastCategoryName=FORECAST[stage], CloseDate=iso_date(close),
                   IsClosed=stage.startswith("Closed"), IsWon=stage == "Closed Won",
                   LastStageChangeDate=iso_utc(t))
        if opp["IsWon"]:
            acct["Type"] = "Customer"
        self.opps.append(opp)
        return opp

    def build_rep_sourced(self):
        """Planted 5: opportunities a rep opened on a new account, with no lead."""
        rng = self.rng
        for _ in range(45):
            at = datetime.combine(START + timedelta(days=rng.randint(0, 330)), time(rng.randint(14, 22)))
            band = pick(rng, [b[0] for b in BANDS[1:]], [0.2, 0.35, 0.25, 0.13, 0.07])
            rep = self.rep_for(BAND[band][3], at, {"UTM_Campaign__c": ""})
            company = self.new_company()
            acct = self.account_for(company, rep, at, band)
            self.new_opp(acct, rep, at, band, rng.randint(BAND[band][1], BAND[band][2]),
                         "", "", "New Business", clamp(rng.gauss(0.5, 0.15), 0, 1), 1.0)

    def build_expansions(self):
        """Planted 4: a second deal on an account that already won one."""
        rng = self.rng
        for opp in list(self.opps):
            if not opp["IsWon"] or opp["Type"] != "New Business" or rng.random() > 0.3:
                continue
            won_at = datetime.fromisoformat(opp["LastStageChangeDate"][:19])
            at = won_at + timedelta(days=rng.randint(45, 200))
            if at >= EXPORT_AT:
                continue
            rep = next(r for r in self.reps if r["Id"] == opp["OwnerId"])
            acct = next(a for a in self.accounts if a["Id"] == opp["AccountId"])
            band = opp["Fleet_Size__c"]
            vehicles = BAND[band][1] if band else 30
            self.new_opp(acct, rep, at, band, vehicles, "", "", "Expansion", 0.6, 1.0)

    def plant_merged_accounts(self):
        """Planted 5: converted leads that point at an account merged away."""
        rng = self.rng
        converted = [lead for lead in self.leads if lead["IsConverted"]]
        for lead in rng.sample(converted, 24):
            lead["ConvertedAccountId"] = self.ids.next("001")

    # ------------------------------------------------------------ tables

    def finish(self):
        public = lambda row: {k: v for k, v in row.items() if not k.startswith("_")}
        self.tables["lead"] = [public(r) for r in self.leads]
        self.tables["account"] = [public(r) for r in sorted(self.accounts, key=lambda a: a["_created"])]
        self.tables["opportunity"] = [public(r) for r in self.opps]
        self.tables["opportunity_history"] = sorted(self.history, key=lambda r: (r["OpportunityId"], r["CreatedDate"]))
        self.tables["campaign"] = self.campaigns
        self.tables["campaign_member"] = sorted(self.members, key=lambda m: m["CreatedDate"])
        self.tables["user"] = [public(r) for r in self.users]

    def build(self):
        self.build_citations()
        self.build_traffic()
        self.build_events()
        self.build_ads()
        self.build_hubspot()
        self.build_salesforce()
        self.finish()
        return self.tables


def hash_str(s):
    """A stable hash (Python's hash() changes between runs)."""
    h = 2166136261
    for ch in s or "":
        h = ((h ^ ord(ch)) * 16777619) & 0xFFFFFFFF
    return h * 0x9E3779B1 & 0xFFFFFFFFFFFFFFFF


# ---------------------------------------------------------------- output

SOURCES = {
    "campaign_stats": "google_ads", "campaign_performance": "microsoft_ads",
    "events": "ga4", "contacts": "hubspot", "form_submissions": "hubspot",
    "lead": "salesforce", "account": "salesforce", "opportunity": "salesforce",
    "opportunity_history": "salesforce", "campaign": "salesforce",
    "campaign_member": "salesforce", "user": "salesforce",
    "ai_citations": "ai_check",
}

_PARAM_VALUE = {"name": "value", "type": "RECORD", "mode": "NULLABLE", "fields": [
    {"name": "string_value", "type": "STRING", "mode": "NULLABLE"},
    {"name": "int_value", "type": "INTEGER", "mode": "NULLABLE"},
    {"name": "float_value", "type": "FLOAT", "mode": "NULLABLE"},
    {"name": "double_value", "type": "FLOAT", "mode": "NULLABLE"}]}


def _rec(name, *fields):
    return {"name": name, "type": "RECORD", "mode": "NULLABLE",
            "fields": [{"name": f, "type": "STRING", "mode": "NULLABLE"} if isinstance(f, str) else f
                       for f in fields]}


EVENTS_SCHEMA = [
    {"name": "event_date", "type": "STRING", "mode": "NULLABLE"},
    {"name": "event_timestamp", "type": "INTEGER", "mode": "NULLABLE"},
    {"name": "event_name", "type": "STRING", "mode": "NULLABLE"},
    {"name": "event_params", "type": "RECORD", "mode": "REPEATED", "fields": [
        {"name": "key", "type": "STRING", "mode": "NULLABLE"}, _PARAM_VALUE]},
    {"name": "user_pseudo_id", "type": "STRING", "mode": "NULLABLE"},
    {"name": "user_first_touch_timestamp", "type": "INTEGER", "mode": "NULLABLE"},
    _rec("privacy_info", "analytics_storage", "ads_storage"),
    _rec("device", "category", "operating_system", _rec("web_info", "browser", "hostname")),
    _rec("geo", "country", "region", "city"),
    _rec("traffic_source", "name", "medium", "source"),
    _rec("collected_traffic_source", "manual_campaign_name", "manual_source", "manual_medium",
         "gclid", "dclid", "srsltid"),
    {"name": "stream_id", "type": "STRING", "mode": "NULLABLE"},
    {"name": "platform", "type": "STRING", "mode": "NULLABLE"},
]

_TYPES = {
    "INTEGER": ["campaign_id", "metrics_impressions", "metrics_clicks", "metrics_cost_micros",
                "AccountId", "CampaignId", "Impressions", "Clicks", "hs_object_id",
                "num_conversion_events", "contact_id", "Form_Fill_Count__c", "MQL_Count__c",
                "Lead_Score__c", "Probability", "Expected_Annual_Value__c"],
    "FLOAT": ["metrics_conversions", "metrics_conversions_value", "Spend", "Conversions",
              "Revenue", "Amount", "ExpectedRevenue"],
    "BOOLEAN": ["Response_Overdue__c", "IsConverted", "IsClosed", "IsWon", "IsActive",
                "HasResponded"],
    "DATE": ["run_week", "segments_date", "TimePeriod", "ConvertedDate", "CloseDate", "StartDate", "EndDate",
             "FirstRespondedDate"],
    "TIMESTAMP": ["checked_at", "_loaded_at", "createdate", "lastmodifieddate", "first_conversion_date",
                  "recent_conversion_date", "submitted_at", "CreatedDate",
                  "Latest_Form_Fill_Date__c", "First_MQL_Date__c", "Latest_MQL_Date__c",
                  "SQL_Date__c", "Disqualified_Date__c", "First_Response_Date__c",
                  "LastStageChangeDate"],
}
TYPE_OF = {col: t for t, cols in _TYPES.items() for col in cols}


def schema_for(table, rows):
    if table == "events":
        return EVENTS_SCHEMA
    # Salesforce Ids are 18-character text. Microsoft Ads uses the same column
    # names (AccountId, CampaignId) for numbers, so the name alone is not enough.
    def kind(c):
        if SOURCES[table] == "salesforce" and c.endswith("Id"):
            return "STRING"
        return TYPE_OF.get(c, "STRING")
    return [{"name": c, "type": kind(c), "mode": "NULLABLE"} for c in rows[0]]


def _cell(v):
    if v is None:
        return ""
    if isinstance(v, bool):
        return "true" if v else "false"
    return v


def write(tables, out):
    os.makedirs(out, exist_ok=True)
    written = []
    for table, rows in tables.items():
        name = f"{SOURCES[table]}__{table}"
        with open(os.path.join(out, name + ".schema.json"), "w", newline="\n") as fh:
            json.dump(schema_for(table, rows), fh, indent=1)
        if table == "events":
            path = os.path.join(out, name + ".jsonl.gz")
            with open(path, "wb") as raw:
                with gzip.GzipFile(fileobj=raw, mode="wb", mtime=0) as gz:
                    for r in rows:
                        gz.write((json.dumps(r, separators=(",", ":")) + "\n").encode())
        else:
            path = os.path.join(out, name + ".csv")
            with open(path, "w", newline="", encoding="utf-8") as fh:
                w = csv.DictWriter(fh, fieldnames=list(rows[0]), lineterminator="\n")
                w.writeheader()
                for r in rows:
                    w.writerow({k: _cell(v) for k, v in r.items()})
        written.append((path, len(rows)))
    with open(os.path.join(out, VERSION_FILE), "w", newline="\n") as fh:
        fh.write(f"{DATA_VERSION}\n")
    return written


def saved_version(out):
    """The DATA_VERSION the files in `out` were made with. None if unknown."""
    try:
        with open(os.path.join(out, VERSION_FILE)) as fh:
            return int(fh.read().strip())
    except (OSError, ValueError):
        return None


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--out", default=os.path.join(os.path.dirname(__file__), "..", "data"))
    ap.add_argument("--seed", type=int, default=SEED)
    args = ap.parse_args(argv)
    tables = World(args.seed).build()
    for path, n in write(tables, args.out):
        print(f"{n:>9,}  {os.path.relpath(path)}")


if __name__ == "__main__":
    main()
