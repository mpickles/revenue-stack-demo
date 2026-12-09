-- mart_funnel: one row per channel. People, opportunities, won deals, won
-- revenue, and ad spend where a platform reports it.
-- Leads are people from dim_leads. Opportunities are every opportunity, by the
-- channel of the lead that converted into it.
-- Spend is Google Ads plus Microsoft Ads, both Paid Search. No other channel has
-- a cost in this data, so cost per won deal exists for Paid Search only.
-- SAFE_DIVIDE returns NULL on a zero, so a rate never errors (planted 9).
WITH leads AS (
  SELECT channel, COUNT(*) AS leads
  FROM marts.dim_leads
  GROUP BY channel
),
opps AS (
  SELECT
    channel,
    COUNT(*) AS opportunities,
    SUM(IF(is_won, 1, 0)) AS won_deals,
    SUM(IF(is_won, amount, 0)) AS won_revenue
  FROM marts.fct_opportunities
  GROUP BY channel
),
spend AS (
  SELECT 'Paid Search' AS channel, SUM(spend) AS spend
  FROM marts.fct_ad_spend_daily
)
SELECT
  COALESCE(l.channel, o.channel) AS channel,
  IFNULL(l.leads, 0) AS leads,
  IFNULL(o.opportunities, 0) AS opportunities,
  IFNULL(o.won_deals, 0) AS won_deals,
  IFNULL(o.won_revenue, 0) AS won_revenue,
  ROUND(SAFE_DIVIDE(o.won_deals, l.leads), 4) AS lead_to_won_rate,
  ROUND(SAFE_DIVIDE(o.won_revenue, l.leads), 2) AS revenue_per_lead,
  ROUND(s.spend, 2) AS spend,
  ROUND(SAFE_DIVIDE(s.spend, o.won_deals), 2) AS spend_per_won_deal
FROM leads AS l
FULL OUTER JOIN opps AS o
  ON o.channel = l.channel
LEFT JOIN spend AS s
  ON s.channel = COALESCE(l.channel, o.channel)
