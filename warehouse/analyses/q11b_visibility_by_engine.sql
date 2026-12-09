-- Question 11, second part. How often do AI answers name Roadwren, by engine?
-- Grain: one engine and half of the year. Never blended across engines.
SELECT
  engine,
  IF(run_week < DATE '2026-06-01', 'Dec to May', 'Jun to Nov') AS half,
  COUNT(*) AS weeks_checked,
  ROUND(AVG(visibility_score), 4) AS average_visibility_score,
  ROUND(AVG(share_of_voice), 4) AS average_share_of_voice,
  ROUND(AVG(citation_share), 4) AS average_citation_share
FROM marts.mart_ai_search
GROUP BY engine, half
ORDER BY engine, half
