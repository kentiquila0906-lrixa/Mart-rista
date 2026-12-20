-- ============================================================================
-- Onboarding Upgrade: Student Profile Fields (First Name, Last Name, Course, Year)
-- ============================================================================

ALTER TABLE users ADD COLUMN IF NOT EXISTS first_name VARCHAR(60);
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_name VARCHAR(60);
ALTER TABLE users ADD COLUMN IF NOT EXISTS program_course VARCHAR(120);
ALTER TABLE users ADD COLUMN IF NOT EXISTS year_level VARCHAR(20);

-- Backfill first_name / last_name for existing rows where empty
UPDATE users
SET first_name = COALESCE(first_name, split_part(full_name, ' ', 1)),
    last_name = COALESCE(
      last_name,
      NULLIF(trim(substring(full_name FROM length(split_part(full_name, ' ', 1)) + 2)), '')
    )
WHERE first_name IS NULL;
