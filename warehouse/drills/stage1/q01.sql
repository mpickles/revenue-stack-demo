-- q01. Who just came in from ads?
-- Grain: one lead. Filter to Paid Search, newest first, keep 10.
-- Check: 10 rows, and the first CreatedDate is the latest Paid Search lead in the table.
SELECT
  Id,
  Email
FROM raw.salesforce__lead
WHERE LeadSource = 'Paid Search'
ORDER BY CreatedDate DESC
LIMIT 10
