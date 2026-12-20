-- ============================================================================
-- Phase 6b: Dedicated Admin Account Support (Non-@ndmu.edu.ph + Salted Password)
-- Student accounts remain strictly enforced to @ndmu.edu.ph at the DB level.
-- ============================================================================

ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);

-- Replace email constraint so students MUST still use @ndmu.edu.ph while admins may use non-NDMU emails
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_email_check;
ALTER TABLE users
  ADD CONSTRAINT users_email_check
  CHECK (role = 'admin' OR email LIKE '%@ndmu.edu.ph');
