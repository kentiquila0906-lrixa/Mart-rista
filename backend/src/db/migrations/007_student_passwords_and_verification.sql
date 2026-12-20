-- ============================================================================
-- Auth Resilience: Student Passwords + OSAS Manual Verification Fallback
-- ============================================================================

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS verification_status VARCHAR(20) NOT NULL DEFAULT 'verified'
  CHECK (verification_status IN ('verified', 'pending_admin'));

CREATE INDEX IF NOT EXISTS idx_users_verification_status ON users (verification_status);
