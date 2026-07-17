-- Historical import reports must not retain complete NIPs. Keep only the last
-- four digits so operators can correlate an issue without exposing identity.
UPDATE "pak_import_batch"
SET "report" = regexp_replace(
  "report"::text,
  '([0-9]{14})([0-9]{4})',
  E'**************\\2',
  'g'
)::jsonb
WHERE "report" IS NOT NULL;
