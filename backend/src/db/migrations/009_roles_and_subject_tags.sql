-- ============================================================================
-- Role Separation (admin / moderator / student) + Listing Subject Tag
-- Note: courses table is kept intact in DB (hidden in UI per project request).
-- ============================================================================

-- 1. Allow 'moderator' alongside 'student' and 'admin'
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users
  ADD CONSTRAINT users_role_check
  CHECK (role IN ('student', 'moderator', 'admin'));

-- Update email constraint so both admin and moderator accounts may use non-NDMU emails if needed
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_email_check;
ALTER TABLE users
  ADD CONSTRAINT users_email_check
  CHECK (role IN ('admin', 'moderator') OR email LIKE '%@ndmu.edu.ph');

-- Categorize the seeded OSAS Moderator explicitly as 'moderator'
UPDATE users
SET role = 'moderator'
WHERE email = 'moderator.osas@ndmu.edu.ph';

-- 2. Add flexible Subject tag to listings (NULL = None, 'COMMUNITY', or custom subject)
ALTER TABLE listings ADD COLUMN IF NOT EXISTS subject_tag VARCHAR(60);
