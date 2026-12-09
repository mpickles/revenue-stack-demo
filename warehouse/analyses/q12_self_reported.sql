-- Question 12. How much AI search does tracking miss?
-- Grain: one tracked channel, for leads that answered "AI assistant" on the demo form.
-- Every lead row is counted, the same as the answer key. The first row is the overlap.
SELECT
  IF(is_tracked_ai, 'Tracked as AI Search too', IFNULL(lead_source, '(none)')) AS tracked_as,
  COUNT(*) AS leads_that_said_ai_assistant
FROM marts.stg_leads
WHERE heard_from = 'ai_assistant'
GROUP BY tracked_as
ORDER BY leads_that_said_ai_assistant DESC
