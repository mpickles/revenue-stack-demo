-- Question 9. Google Ads reports more conversions than the CRM has leads. Why?
-- Grain: one month. Google's count next to Salesforce leads that carry a Google click ID.
-- Google's month is the ad account's day (New York). The CRM month is UTC.
WITH google AS (
  SELECT
    FORMAT_DATE('%Y-%m', day) AS month,
    SUM(conversions) AS google_conversions
  FROM marts.fct_ad_spend_daily
  WHERE platform = 'Google Ads'
  GROUP BY month
),
crm AS (
  SELECT
    FORMAT_TIMESTAMP('%Y-%m', created_at) AS month,
    COUNT(*) AS crm_leads_with_gclid
  FROM marts.stg_leads
  WHERE gclid IS NOT NULL
  GROUP BY month
)
SELECT
  g.month,
  g.google_conversions,
  IFNULL(c.crm_leads_with_gclid, 0) AS crm_leads_with_gclid,
  g.google_conversions - IFNULL(c.crm_leads_with_gclid, 0) AS gap,
  ROUND(SAFE_DIVIDE(IFNULL(c.crm_leads_with_gclid, 0), g.google_conversions), 4) AS crm_share_of_google
FROM google AS g
LEFT JOIN crm AS c
  ON c.month = g.month
ORDER BY g.month
