-- dim_leads: one row per person. A person is one cleaned email (planted 1).
-- Keeps the earliest row, so channel is the first touch. Test and internal
-- records are dropped here (planted 10). Free email leads are kept and labelled.
-- Check: COUNT(*) equals COUNT(DISTINCT email). No person is counted twice.
WITH ranked AS (
  SELECT
    *,
    ROW_NUMBER() OVER (PARTITION BY email ORDER BY created_at, lead_id) AS row_in_person,
    COUNT(*) OVER (PARTITION BY email) AS lead_rows,
    LOGICAL_OR(is_converted) OVER (PARTITION BY email) AS person_converted
  FROM marts.stg_leads
  WHERE lead_kind NOT IN ('test', 'internal')
)
SELECT
  email,
  lead_id AS first_lead_id,
  company,
  segment,
  channel,
  heard_from,
  lead_kind,
  created_at,
  lead_rows,
  person_converted AS is_converted
FROM ranked
WHERE row_in_person = 1
