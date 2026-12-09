-- Question 1. Which channels produce revenue, not just leads?
-- Grain: one channel. Read leads next to won revenue, not leads alone.
SELECT
  channel,
  leads,
  opportunities,
  won_deals,
  won_revenue,
  lead_to_won_rate,
  revenue_per_lead,
  spend,
  spend_per_won_deal
FROM marts.mart_funnel
ORDER BY won_revenue DESC
