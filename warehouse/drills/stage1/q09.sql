-- q09. How big are the deals we win?
-- Grain: one size band. CASE stops at the first true line, so each deal lands in exactly one band.
-- Check: deals adds up to the number of won opportunities, and revenue to their total Amount.
SELECT
  CASE
    WHEN Amount < 10000 THEN 'small'
    WHEN Amount < 50000 THEN 'mid'
    ELSE 'large'
  END AS band,
  COUNT(*) AS deals,
  SUM(Amount) AS revenue
FROM raw.salesforce__opportunity
WHERE IsWon
GROUP BY band
ORDER BY revenue
