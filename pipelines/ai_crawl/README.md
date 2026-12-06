# AI crawler log

Status: built and tested. Not collecting yet: the store has to be connected in Vercel (steps below).

It records which AI bots read the Roadwren site, which pages, and why. GA4 cannot show this, because bots rarely run JavaScript. Spec: [`docs/spec-ai-search.md`](../../docs/spec-ai-search.md), part 1.

## How one request is handled

```
request -> site/proxy.ts -> a known AI bot's name in the User-Agent?
                              no  -> page served, nothing logged
                              yes -> page served, then, after the response:
                                     1. is the IP in the ranges that company publishes?
                                     2. verified only: ask the site for the page's status code
                                     3. add 1 to a counter in the store
```

| Check result | Meaning | Counted as a crawl |
|---|---|---|
| verified | The IP is inside the company's published ranges | Yes |
| unverified | The bot's name, from an IP outside the ranges | No |
| unchecked | The published list could not be read at the time | No |

Stored per row: day, bot, company, purpose (training, search, user action), check result, status code, page, count. The page is kept for verified rows only. No IP address is stored or printed.

Ten bots are logged: eight AI bots (OpenAI, Anthropic, Perplexity) and the two search engine crawlers whose indexes feed AI answers, Googlebot and Bingbot. The list and where each company publishes its ranges are in [`site/lib/aiBots.ts`](../../site/lib/aiBots.ts).

## What the log cannot do

- It does not block anything. Blocking is `robots.txt`, one rule per bot name. Training and search bots follow it. Live fetches made for a person (ChatGPT-User, Perplexity-User) are not promised to.
- It cannot see the question a person asked. A request holds the page, never the prompt. Prompt tracking covers that side.
- It checks identity by IP range. Signed requests (Web Bot Auth, HTTP Message Signatures) are the newer method and are not checked here.

## Turn it on (once)

1. Vercel, the roadwren-demo project, Storage, Create Database, Upstash, Redis, the free plan.
2. Connect it to the project. Vercel adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` itself.
3. Redeploy. Until then the site runs as before and writes nothing.

## The report

```
python pipelines/ai_crawl/report.py --referrals referrals.csv
```

Prints crawls per bot and purpose per week, the pages each bot reads most, key pages no AI bot has read, pages crawled that do not exist, and the crawl-to-refer ratio per company. It needs the same two values in the environment. `referrals.csv` (company, sessions) comes from the GA4 "AI search" channel, the next step in the spec; without it the ratio line says not available.

## The crawlability check

```
python pipelines/ai_crawl/crawlability.py
```

Fetches each page in [`key_pages.json`](key_pages.json) with no browser and checks the raw HTML: a 200 answer, one main heading, the schema types the page should carry, and the text it must say. Run on Dec 6, 2026 against a local build: 4 of 4 pages pass.

## Tests

```
cd site && npm test
python -m unittest discover -s pipelines/ai_crawl -p "test_*.py"
```

Test addresses come from the blocks reserved for examples, so no real crawler address is in the repo.
