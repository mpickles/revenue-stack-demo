-- q06. Who closes?
-- Grain: one rep. Each opportunity has one owner, so the join cannot double a deal.
-- Filtering to won deals before grouping drops reps with no win, which is what the question asks.
-- Check: won_deals adds up to the number of won opportunities, and won_revenue to their total Amount.
SELECT
  u.Name AS rep,
  COUNT(*) AS won_deals,
  SUM(o.Amount) AS won_revenue
FROM raw.salesforce__opportunity AS o
JOIN raw.salesforce__user AS u
  ON u.Id = o.OwnerId
WHERE o.IsWon
GROUP BY u.Name
ORDER BY won_revenue DESC
