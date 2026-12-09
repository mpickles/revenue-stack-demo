-- q05. How many leads came in each month?
-- Grain: one month of CreatedDate. CreatedDate is a TIMESTAMP in UTC, and FORMAT_TIMESTAMP reads it in UTC unless told another zone.
-- Check: 12 months, Dec 2025 to Nov 2026, and the leads column adds up to COUNT(*) of the table.
SELECT
  FORMAT_TIMESTAMP('%Y-%m', CreatedDate) AS month,
  COUNT(*) AS leads
FROM raw.salesforce__lead
GROUP BY month
ORDER BY month
