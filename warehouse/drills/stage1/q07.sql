-- q07. Which campaigns turn into deals?
-- Grain: one campaign. The inner join drops opportunities with no primary campaign, and campaigns with no opportunity.
-- Won is counted with a conditional sum, not a WHERE, so lost and open deals still count in opportunities.
-- Check: opportunities adds up to the opportunities that have a CampaignId.
SELECT
  c.Name AS campaign,
  COUNT(*) AS opportunities,
  SUM(IF(o.IsWon, 1, 0)) AS won
FROM raw.salesforce__opportunity AS o
JOIN raw.salesforce__campaign AS c
  ON c.Id = o.CampaignId
GROUP BY c.Name
ORDER BY opportunities DESC
