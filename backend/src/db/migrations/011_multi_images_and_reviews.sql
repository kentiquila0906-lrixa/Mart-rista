-- 011: Multi-image listings (max 4), follow-up reviews with images (max 4)

ALTER TABLE listings
  ADD COLUMN IF NOT EXISTS image_urls TEXT[] NOT NULL DEFAULT '{}';

UPDATE listings
SET image_urls = ARRAY[image_url]
WHERE image_url IS NOT NULL
  AND cardinality(image_urls) = 0;

ALTER TABLE ratings_reviews
  ADD COLUMN IF NOT EXISTS image_urls TEXT[] NOT NULL DEFAULT '{}';

ALTER TABLE ratings_reviews
  ADD COLUMN IF NOT EXISTS is_followup BOOLEAN NOT NULL DEFAULT FALSE;

-- Allow 1 initial review (is_followup = FALSE) + 1 follow-up review (is_followup = TRUE) per transaction/reviewer
ALTER TABLE ratings_reviews
  DROP CONSTRAINT IF EXISTS uq_ratings_tx_reviewer;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_ratings_tx_reviewer_followup'
  ) THEN
    ALTER TABLE ratings_reviews
      ADD CONSTRAINT uq_ratings_tx_reviewer_followup
      UNIQUE (transaction_id, reviewer_id, is_followup);
  END IF;
END $$;
