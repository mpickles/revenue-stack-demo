-- q04. Which companies sent more than one lead?
-- Grain: one Company. WHERE filters rows before grouping, HAVING filters groups after, so the "more than one" test goes in HAVING.
-- Check: no row has leads = 1. Company is matched exactly as typed, so "Acme" and "acme" are two companies here.
SELECT
  Company AS company,
  COUNT(*) AS leads
FROM raw.salesforce__lead
GROUP BY Company
HAVING COUNT(*) > 1
ORDER BY leads DESC, company
