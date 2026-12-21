-- 010: Listing department (college_id), quantity, and soft-remove status ('removed')
-- Preserves chat rooms and message histories when sellers remove listings.

ALTER TABLE listings
  ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES colleges(college_id) ON DELETE SET NULL;

ALTER TABLE listings
  ADD COLUMN IF NOT EXISTS quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 0);

CREATE INDEX IF NOT EXISTS idx_listings_college_id ON listings (college_id);

-- Backfill college_id from existing course_id references
UPDATE listings l
SET college_id = c.college_id
FROM courses c
WHERE l.course_id = c.course_id
  AND l.college_id IS NULL;

-- Expand listings.status CHECK constraint to support 'removed' (soft-delete)
DO $$
DECLARE
  con_name TEXT;
BEGIN
  SELECT tc.constraint_name INTO con_name
  FROM information_schema.table_constraints tc
  JOIN information_schema.constraint_column_usage ccu
    ON tc.constraint_name = ccu.constraint_name
   AND tc.table_schema = ccu.table_schema
  WHERE tc.table_name = 'listings'
    AND tc.constraint_type = 'CHECK'
    AND ccu.column_name = 'status'
  LIMIT 1;

  IF con_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE listings DROP CONSTRAINT %I', con_name);
  END IF;
END $$;

ALTER TABLE listings
  ADD CONSTRAINT listings_status_check
  CHECK (status IN ('available', 'reserved', 'sold', 'flagged', 'removed'));
