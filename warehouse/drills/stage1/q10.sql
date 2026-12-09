-- q10. Is any ad data loaded twice?
-- Grain of the table should be one campaign on one day. The inner query finds the campaign-days that break it.
-- The outer query counts them. A later load restates the last seven days, which is where the extra rows come from.
-- Check: the number is no bigger than the count of distinct campaign-days.
SELECT
  COUNT(*) AS campaign_days
FROM (
  SELECT
    campaign_id,
    segments_date
  FROM raw.google_ads__campaign_stats
  GROUP BY campaign_id, segments_date
  HAVING COUNT(*) > 1
)
