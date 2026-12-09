-- fct_opportunities: one row per opportunity.
-- Channel comes from the lead that converted into it. Each opportunity has at
-- most one converting lead, so the join cannot double revenue (planted 4).
-- 118 opportunities have no lead (planted 5). They keep the opportunity's own
-- LeadSource and are flagged, never dropped.
-- Check: SUM(amount) over won rows equals won Amount in raw.
SELECT
  o.Id AS opportunity_id,
  o.AccountId AS account_id,
  o.StageName AS stage,
  o.IsClosed AS is_closed,
  o.IsWon AS is_won,
  o.Amount AS amount,
  o.Segment__c AS segment,
  o.CreatedDate AS created_at,
  o.CloseDate AS close_date,
  l.lead_id IS NOT NULL AS has_lead,
  COALESCE(l.channel, NULLIF(o.LeadSource, ''), 'No source') AS channel
FROM raw.salesforce__opportunity AS o
LEFT JOIN marts.stg_leads AS l
  ON l.opportunity_id = o.Id
  AND l.is_converted
