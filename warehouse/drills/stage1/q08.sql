-- q08. Converted leads with no account
-- Grain: one number. A left join keeps every converted lead, and a.Id IS NULL keeps the ones with no match.
-- This also catches a converted lead whose ConvertedAccountId is empty. NOT IN would miss those, because NULL never equals anything.
-- Check: the number is no bigger than the count of converted leads.
SELECT
  COUNT(*) AS leads
FROM raw.salesforce__lead AS l
LEFT JOIN raw.salesforce__account AS a
  ON a.Id = l.ConvertedAccountId
WHERE l.IsConverted
  AND a.Id IS NULL
