-- q02. Where do leads come from?
-- Grain: one LeadSource. GROUP BY keeps NULL as its own group, so leads with no source still count.
-- Check: the leads column adds up to COUNT(*) of the table.
SELECT
  LeadSource AS lead_source,
  COUNT(*) AS leads
FROM raw.salesforce__lead
GROUP BY LeadSource
ORDER BY leads DESC
