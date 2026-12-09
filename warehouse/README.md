# The warehouse: which channels produce revenue, not just leads

Status: live. Seven models and four answered questions are built, in plain BigQuery SQL. The spec is [docs/spec-warehouse.md](../docs/spec-warehouse.md).

Roadwren's leads, opportunities, ad spend, site visits and AI answer checks, modelled so one question can be answered: which channels produce revenue, not just leads? The company and all data are made up, from a fixed seed.

## What is here

| Folder | What it holds |
|---|---|
| `generator/` | Makes the 13 raw tables. Same seed, same data. 14 problems are planted on purpose |
| `load/` | Loads the raw tables into BigQuery with one command |
| `drills/stage1/` | Ten questions on the raw tables, with the queries |
| `models/` | Seven models, one SELECT each, built as views in the `marts` dataset |
| `analyses/` | Four business questions: the query, the answer and what the data cannot tell you |
| `grader/` | The answer key, worked out in Python straight from the generator, never from SQL |

## The models

| Model | One row is |
|---|---|
| `stg_leads` | one Salesforce lead row, with a cleaned email, a test or internal label and a fixed channel |
| `dim_leads` | one person, after dedupe, without test and internal records |
| `fct_opportunities` | one opportunity, with the channel of the lead that became it |
| `fct_ad_spend_daily` | one platform, campaign and day, latest load only |
| `mart_funnel` | one channel: people, opportunities, won deals, won revenue, spend |
| `mart_ai_search` | one engine and week: share of answers naming Roadwren, share of voice, citation share |
| `stg_ai_sessions` | one site visit that came from an AI engine |

## Run it

```
python warehouse/load/load_raw.py            # once: load the raw tables
python warehouse/models/build.py --check     # build the views, then check 24 figures against the answer key
```

## How it is checked

24 checks. Each one is a figure from the marts compared with the answer key, or a total compared with raw: every person counted once, won revenue in the mart equal to won revenue in raw, spend equal to raw after restated days are removed, and the weekly AI figures for each engine.

## Who wrote what

The owner set the question, approved the spec and decided what to cut. Claude wrote the generator, the answer key and the SQL. The first three Stage 1 queries were first written by the owner by hand in the BigQuery console.

## What was cut

dbt, eight of the fifteen marts in the spec, both attribution models and eight of the twelve questions. Plain views and one script do what this size of project needs. The cut is recorded in [docs/decisions.md](../docs/decisions.md).
