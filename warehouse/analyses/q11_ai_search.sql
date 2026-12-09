-- Question 11. Is AI search a revenue channel?
-- Grain: one channel, AI Search next to Organic Search. Sales cycle is days from created to closed, won deals only.
SELECT
  f.channel,
  f.leads,
  f.opportunities,
  f.won_deals,
  f.won_revenue,
  f.lead_to_won_rate,
  ROUND(SAFE_DIVIDE(f.won_revenue, f.won_deals), 2) AS average_won_deal,
  c.average_days_to_close
FROM marts.mart_funnel AS f
LEFT JOIN (
  SELECT
    channel,
    ROUND(AVG(DATE_DIFF(close_date, DATE(created_at), DAY)), 1) AS average_days_to_close
  FROM marts.fct_opportunities
  WHERE is_won
  GROUP BY channel
) AS c
  ON c.channel = f.channel
WHERE f.channel IN ('AI Search', 'Organic Search')
ORDER BY f.channel
