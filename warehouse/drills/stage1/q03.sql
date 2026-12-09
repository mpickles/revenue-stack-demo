-- q03. Does the score go up as leads move along?
-- Grain: one lifecycle stage. AVG skips NULL scores, it does not count them as zero.
-- Check: one row per stage, and no stage is missing.
SELECT
  Lifecycle_Stage__c AS stage,
  ROUND(AVG(Lead_Score__c), 1) AS avg_score
FROM raw.salesforce__lead
GROUP BY Lifecycle_Stage__c
ORDER BY avg_score
