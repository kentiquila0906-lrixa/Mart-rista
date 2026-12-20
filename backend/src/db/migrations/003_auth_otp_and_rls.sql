-- ============================================================================
-- Phase 6: Closed-Loop @ndmu.edu.ph OTP Auth & Neon Row-Level Security (RLS)
-- ============================================================================

-- 1. Hashed 6-digit OTP table (5-10 min expiry, max 5 failed attempts before lockout)
CREATE TABLE IF NOT EXISTS auth_otps (
  otp_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL CHECK (email LIKE '%@ndmu.edu.ph'),
  otp_hash VARCHAR(128) NOT NULL,
  attempts SMALLINT NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  locked BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_otps_email_created ON auth_otps (email, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_auth_otps_expires_at ON auth_otps (expires_at);

-- 2. Neon PostgreSQL Row-Level Security (RLS) Policies
-- Uses transaction-local session context:
--   SET LOCAL app.current_user_id = '<uuid>';
--   SET LOCAL app.current_user_role = 'student' | 'admin';

ALTER TABLE listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;

-- Listings: everyone authenticated can read available listings; students can only modify/delete their own
DROP POLICY IF EXISTS listings_select_policy ON listings;
CREATE POLICY listings_select_policy ON listings
  FOR SELECT
  USING (
    status IN ('available', 'reserved', 'sold')
    OR seller_id::text = current_setting('app.current_user_id', true)
    OR current_setting('app.current_user_role', true) = 'admin'
  );

DROP POLICY IF EXISTS listings_insert_policy ON listings;
CREATE POLICY listings_insert_policy ON listings
  FOR INSERT
  WITH CHECK (
    seller_id::text = current_setting('app.current_user_id', true)
    OR current_setting('app.current_user_role', true) = 'admin'
  );

DROP POLICY IF EXISTS listings_update_policy ON listings;
CREATE POLICY listings_update_policy ON listings
  FOR UPDATE
  USING (
    seller_id::text = current_setting('app.current_user_id', true)
    OR current_setting('app.current_user_role', true) = 'admin'
  );

DROP POLICY IF EXISTS listings_delete_policy ON listings;
CREATE POLICY listings_delete_policy ON listings
  FOR DELETE
  USING (
    seller_id::text = current_setting('app.current_user_id', true)
    OR current_setting('app.current_user_role', true) = 'admin'
  );

-- Chat rooms: strictly isolated to buyer_id, seller_id, or admin
DROP POLICY IF EXISTS chat_rooms_isolation_policy ON chat_rooms;
CREATE POLICY chat_rooms_isolation_policy ON chat_rooms
  FOR ALL
  USING (
    buyer_id::text = current_setting('app.current_user_id', true)
    OR seller_id::text = current_setting('app.current_user_id', true)
    OR current_setting('app.current_user_role', true) = 'admin'
  );

-- Messages: strictly isolated to participants of the parent chat room or admin
DROP POLICY IF EXISTS messages_isolation_policy ON messages;
CREATE POLICY messages_isolation_policy ON messages
  FOR ALL
  USING (
    current_setting('app.current_user_role', true) = 'admin'
    OR EXISTS (
      SELECT 1 FROM chat_rooms cr
      WHERE cr.room_id = messages.room_id
        AND (
          cr.buyer_id::text = current_setting('app.current_user_id', true)
          OR cr.seller_id::text = current_setting('app.current_user_id', true)
        )
    )
  );

-- Transactions: strictly isolated to buyer_id, seller_id, or admin
DROP POLICY IF EXISTS transactions_isolation_policy ON transactions;
CREATE POLICY transactions_isolation_policy ON transactions
  FOR ALL
  USING (
    buyer_id::text = current_setting('app.current_user_id', true)
    OR seller_id::text = current_setting('app.current_user_id', true)
    OR current_setting('app.current_user_role', true) = 'admin'
  );
