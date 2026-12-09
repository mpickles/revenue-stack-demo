-- stg_leads: one row per Salesforce lead row. Nothing is dropped here.
-- It cleans the email, labels test and internal records, and fixes the channel.
-- Channel fix (planted 13): AI visits often land as Direct or Referral. A lead is
-- AI Search when Salesforce says so or when its utm_source is an AI engine domain.
-- NULLIF turns a blank into NULL, so a blank and a missing value are treated the same.
SELECT
  Id AS lead_id,
  LOWER(TRIM(Email)) AS email,
  Company AS company,
  Segment__c AS segment,
  NULLIF(LeadSource, '') AS lead_source,
  NULLIF(Heard_From__c, '') AS heard_from,
  NULLIF(GCLID__c, '') AS gclid,
  IsConverted AS is_converted,
  ConvertedOpportunityId AS opportunity_id,
  CreatedDate AS created_at,
  (
    IFNULL(LeadSource, '') = 'AI Search'
    OR REGEXP_CONTAINS(
      LOWER(IFNULL(UTM_Source__c, '')),
      r'(^|\.)(chatgpt\.com|perplexity\.ai|gemini\.google\.com|copilot\.microsoft\.com|claude\.ai)$'
    )
  ) AS is_tracked_ai,
  CASE
    WHEN IFNULL(LeadSource, '') = 'AI Search'
      OR REGEXP_CONTAINS(
        LOWER(IFNULL(UTM_Source__c, '')),
        r'(^|\.)(chatgpt\.com|perplexity\.ai|gemini\.google\.com|copilot\.microsoft\.com|claude\.ai)$'
      ) THEN 'AI Search'
    WHEN NULLIF(LeadSource, '') IS NULL THEN 'No source'
    ELSE LeadSource
  END AS channel,
  CASE
    WHEN STARTS_WITH(LOWER(TRIM(Email)), 'test')
      OR STARTS_WITH(LOWER(TRIM(Email)), 'asdf')
      OR LOWER(TRIM(Company)) IN ('test', 'test co', 'asdf', 'roadwren qa') THEN 'test'
    WHEN ENDS_WITH(LOWER(TRIM(Email)), '@roadwren.example') THEN 'internal'
    WHEN REGEXP_CONTAINS(LOWER(TRIM(Email)), r'@(gmail\.com|yahoo\.com|hotmail\.com|outlook\.com)$') THEN 'free'
    ELSE 'business'
  END AS lead_kind
FROM raw.salesforce__lead
