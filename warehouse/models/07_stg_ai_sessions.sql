-- stg_ai_sessions: one row per GA4 session that came from an AI engine.
-- GA4 keeps event details in a nested list, so each one is pulled out with UNNEST.
-- A session counts when its session_start has an AI engine as the referrer host
-- or as utm_source. Events with no session id cannot be tied to a session (planted 11).
WITH starts AS (
  SELECT
    user_pseudo_id,
    event_date,
    (SELECT p.value.int_value FROM UNNEST(event_params) AS p WHERE p.key = 'ga_session_id') AS ga_session_id,
    REGEXP_EXTRACT(
      LOWER((SELECT p.value.string_value FROM UNNEST(event_params) AS p WHERE p.key = 'page_referrer')),
      r'^(?:[a-z]+://)?([^/]+)'
    ) AS referrer_host,
    LOWER(collected_traffic_source.manual_source) AS utm_source
  FROM raw.ga4__events
  WHERE event_name = 'session_start'
)
SELECT
  user_pseudo_id,
  ga_session_id,
  MAX(event_date) AS event_date
FROM starts
WHERE ga_session_id IS NOT NULL
  AND (
    REGEXP_CONTAINS(IFNULL(referrer_host, ''), r'(^|\.)(chatgpt\.com|perplexity\.ai|gemini\.google\.com|copilot\.microsoft\.com|claude\.ai)$')
    OR REGEXP_CONTAINS(IFNULL(utm_source, ''), r'(^|\.)(chatgpt\.com|perplexity\.ai|gemini\.google\.com|copilot\.microsoft\.com|claude\.ai)$')
  )
GROUP BY user_pseudo_id, ga_session_id
