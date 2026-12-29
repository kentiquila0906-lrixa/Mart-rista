-- 014: Multi-course program tags on listings (e.g. ['BSIT', 'BSCS', 'BLIS']) for semantic search enrichment
ALTER TABLE listings
  ADD COLUMN IF NOT EXISTS course_tags TEXT[] NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS idx_listings_course_tags
  ON listings USING GIN (course_tags);
