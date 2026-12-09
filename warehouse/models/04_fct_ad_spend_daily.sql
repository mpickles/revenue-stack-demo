-- fct_ad_spend_daily: one row per platform, campaign and day, both ad platforms
-- in one layout. The platforms restate the last seven days on a later load
-- (planted 8), so only the latest load of each campaign-day is kept.
-- Days are each ad account's own day (Google: New York, Microsoft: Pacific).
-- Check: SUM(spend) equals raw spend after keeping the latest load, not raw as loaded.
WITH google AS (
  SELECT
    'Google Ads' AS platform,
    CAST(campaign_id AS STRING) AS campaign_id,
    campaign_name,
    segments_date AS day,
    metrics_impressions AS impressions,
    metrics_clicks AS clicks,
    metrics_cost_micros / 1000000 AS spend,
    metrics_conversions AS conversions,
    ROW_NUMBER() OVER (PARTITION BY campaign_id, segments_date ORDER BY _loaded_at DESC) AS load_rank
  FROM raw.google_ads__campaign_stats
),
microsoft AS (
  SELECT
    'Microsoft Ads' AS platform,
    CAST(CampaignId AS STRING) AS campaign_id,
    CampaignName AS campaign_name,
    TimePeriod AS day,
    Impressions AS impressions,
    Clicks AS clicks,
    Spend AS spend,
    Conversions AS conversions,
    ROW_NUMBER() OVER (PARTITION BY CampaignId, TimePeriod ORDER BY _loaded_at DESC) AS load_rank
  FROM raw.microsoft_ads__campaign_performance
)
SELECT platform, campaign_id, campaign_name, day, impressions, clicks, spend, conversions
FROM google
WHERE load_rank = 1
UNION ALL
SELECT platform, campaign_id, campaign_name, day, impressions, clicks, spend, conversions
FROM microsoft
WHERE load_rank = 1
