-- 013: Official NDMU On-Campus Meetup Locations + Custom On-Campus Support
-- Replaces legacy generic zones (Library Lobby, Main Gate Guardhouse, Student Center)
-- with official NDMU campus locations and expands column length for custom on-campus entries.

DO $$
DECLARE
  con_name TEXT;
BEGIN
  SELECT tc.constraint_name INTO con_name
  FROM information_schema.table_constraints tc
  JOIN information_schema.constraint_column_usage ccu
    ON tc.constraint_name = ccu.constraint_name
   AND tc.table_schema = ccu.table_schema
  WHERE tc.table_name = 'transactions'
    AND tc.constraint_type = 'CHECK'
    AND ccu.column_name = 'meetup_zone'
  LIMIT 1;

  IF con_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE transactions DROP CONSTRAINT %I', con_name);
  END IF;
END $$;

ALTER TABLE transactions
  ALTER COLUMN meetup_zone TYPE VARCHAR(120);

-- Migrate any legacy test records to the new official NDMU campus locations
UPDATE transactions SET meetup_zone = 'Main Gate - Alunan Ave' WHERE meetup_zone = 'Main Gate Guardhouse';
UPDATE transactions SET meetup_zone = 'Main Canteen' WHERE meetup_zone = 'Library Lobby';
UPDATE transactions SET meetup_zone = 'SMC Hall' WHERE meetup_zone = 'Student Center';

ALTER TABLE transactions
  ADD CONSTRAINT transactions_meetup_zone_check
  CHECK (char_length(trim(meetup_zone)) >= 3);
