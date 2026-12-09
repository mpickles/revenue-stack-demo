-- mart_ai_search: one row per engine and week. Never blended across engines.
-- visibility_score: share of answers that name Roadwren.
-- share_of_voice: Roadwren's share of all brand mentions.
-- citation_share: share of cited links that point to roadwren.example.
-- A week an engine could not be reached has no row. It is never counted as zero.
WITH ok AS (
  SELECT engine, run_week, question_id, brands_named, cited_urls
  FROM raw.ai_check__ai_citations
  WHERE status = 'ok'
),
answers AS (
  SELECT
    engine,
    run_week,
    COUNT(*) AS answers,
    SUM(IF(REGEXP_CONTAINS(CONCAT(';', IFNULL(brands_named, ''), ';'), r';Roadwren;'), 1, 0)) AS answers_naming_roadwren
  FROM ok
  GROUP BY engine, run_week
),
mentions AS (
  SELECT
    engine,
    run_week,
    COUNT(*) AS mentions,
    SUM(IF(brand = 'Roadwren', 1, 0)) AS roadwren_mentions
  FROM ok
  CROSS JOIN UNNEST(SPLIT(IFNULL(brands_named, ''), ';')) AS brand
  WHERE brand <> ''
  GROUP BY engine, run_week
),
citations AS (
  SELECT
    engine,
    run_week,
    COUNT(*) AS citations,
    SUM(IF(REGEXP_EXTRACT(LOWER(url), r'^(?:[a-z]+://)?([^/]+)') = 'roadwren.example', 1, 0)) AS roadwren_citations
  FROM ok
  CROSS JOIN UNNEST(SPLIT(IFNULL(cited_urls, ''), ';')) AS url
  WHERE url <> ''
  GROUP BY engine, run_week
)
SELECT
  a.engine,
  a.run_week,
  a.answers,
  ROUND(SAFE_DIVIDE(a.answers_naming_roadwren, a.answers), 4) AS visibility_score,
  ROUND(SAFE_DIVIDE(m.roadwren_mentions, m.mentions), 4) AS share_of_voice,
  ROUND(SAFE_DIVIDE(c.roadwren_citations, c.citations), 4) AS citation_share
FROM answers AS a
LEFT JOIN mentions AS m
  ON m.engine = a.engine AND m.run_week = a.run_week
LEFT JOIN citations AS c
  ON c.engine = a.engine AND c.run_week = a.run_week
