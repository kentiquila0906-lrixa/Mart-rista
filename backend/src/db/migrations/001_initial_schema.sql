-- ============================================================================
-- Phase 1: NDMU Closed-Loop Student Marketplace (Mart-rista)
-- Neon Serverless PostgreSQL (v15+) Initial Schema + pgvector VECTOR(768)
-- Note: Row-Level Security (RLS) policies are applied in Phase 6 lock-in.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;

-- Shared updated_at trigger helper
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. colleges
CREATE TABLE IF NOT EXISTS colleges (
  college_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_code VARCHAR(10) NOT NULL UNIQUE,
  college_name VARCHAR(150) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. courses
CREATE TABLE IF NOT EXISTS courses (
  course_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID NOT NULL REFERENCES colleges(college_id) ON DELETE CASCADE,
  course_code VARCHAR(20) NOT NULL UNIQUE,
  course_title VARCHAR(200) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_courses_college_id ON courses (college_id);

-- 3. users
CREATE TABLE IF NOT EXISTS users (
  user_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL UNIQUE CHECK (email LIKE '%@ndmu.edu.ph'),
  full_name VARCHAR(120) NOT NULL,
  student_number VARCHAR(30) UNIQUE,
  college_id UUID REFERENCES colleges(college_id) ON DELETE SET NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  credibility_score NUMERIC(3,2) NOT NULL DEFAULT 5.00 CHECK (credibility_score >= 1.00 AND credibility_score <= 5.00),
  account_status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'warned', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_college_id ON users (college_id);
CREATE INDEX IF NOT EXISTS idx_users_account_status ON users (account_status);

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

-- 4. listings
CREATE TABLE IF NOT EXISTS listings (
  listing_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  course_id UUID REFERENCES courses(course_id) ON DELETE SET NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  embedding_vector VECTOR(768),
  price NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  condition_tag VARCHAR(20) NOT NULL CHECK (condition_tag IN ('Brand New', 'Like New', 'Good', 'Fair')),
  image_url VARCHAR(500),
  status VARCHAR(20) NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'reserved', 'sold', 'flagged')),
  anomaly_score NUMERIC(4,3) NOT NULL DEFAULT 0.000 CHECK (anomaly_score >= 0.000 AND anomaly_score <= 1.000),
  anomaly_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_listings_seller_id ON listings (seller_id);
CREATE INDEX IF NOT EXISTS idx_listings_course_id ON listings (course_id);
CREATE INDEX IF NOT EXISTS idx_listings_status_created_at ON listings (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_listings_embedding_hnsw
  ON listings USING hnsw (embedding_vector vector_cosine_ops);

DROP TRIGGER IF EXISTS trg_listings_updated_at ON listings;
CREATE TRIGGER trg_listings_updated_at
  BEFORE UPDATE ON listings
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

-- 5. chat_rooms (strictly listing-bound)
CREATE TABLE IF NOT EXISTS chat_rooms (
  room_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES listings(listing_id) ON DELETE CASCADE,
  buyer_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  seller_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_chat_room_listing_buyer UNIQUE (listing_id, buyer_id),
  CONSTRAINT chk_chat_room_distinct_peers CHECK (buyer_id <> seller_id)
);

CREATE INDEX IF NOT EXISTS idx_chat_rooms_listing_id ON chat_rooms (listing_id);
CREATE INDEX IF NOT EXISTS idx_chat_rooms_buyer_id ON chat_rooms (buyer_id);
CREATE INDEX IF NOT EXISTS idx_chat_rooms_seller_id ON chat_rooms (seller_id);

-- 6. messages
CREATE TABLE IF NOT EXISTS messages (
  message_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES chat_rooms(room_id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  safety_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_room_created ON messages (room_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON messages (sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_safety_flagged
  ON messages (created_at DESC)
  WHERE safety_flagged = TRUE;

-- 7. transactions (zero-commission on-campus meetup settlement)
CREATE TABLE IF NOT EXISTS transactions (
  transaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES listings(listing_id) ON DELETE RESTRICT,
  buyer_id UUID NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,
  seller_id UUID NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,
  meetup_zone VARCHAR(40) NOT NULL CHECK (meetup_zone IN ('Library Lobby', 'Main Gate Guardhouse', 'Student Center')),
  payment_mode VARCHAR(30) NOT NULL CHECK (payment_mode IN ('Cash on Meetup', 'QR Ph')),
  buyer_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  seller_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  CONSTRAINT chk_transactions_distinct_peers CHECK (buyer_id <> seller_id)
);

CREATE INDEX IF NOT EXISTS idx_transactions_listing_id ON transactions (listing_id);
CREATE INDEX IF NOT EXISTS idx_transactions_buyer_id ON transactions (buyer_id);
CREATE INDEX IF NOT EXISTS idx_transactions_seller_id ON transactions (seller_id);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON transactions (status);

-- 8. ratings_reviews
CREATE TABLE IF NOT EXISTS ratings_reviews (
  rating_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES transactions(transaction_id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  reviewee_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  score SMALLINT NOT NULL CHECK (score BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_ratings_tx_reviewer UNIQUE (transaction_id, reviewer_id),
  CONSTRAINT chk_ratings_distinct_peers CHECK (reviewer_id <> reviewee_id)
);

CREATE INDEX IF NOT EXISTS idx_ratings_transaction_id ON ratings_reviews (transaction_id);
CREATE INDEX IF NOT EXISTS idx_ratings_reviewee_id ON ratings_reviews (reviewee_id);

-- 9. admin_audit_logs
CREATE TABLE IF NOT EXISTS admin_audit_logs (
  log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,
  action_type VARCHAR(60) NOT NULL,
  target_type VARCHAR(40) NOT NULL,
  target_id UUID,
  reason TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_admin_id ON admin_audit_logs (admin_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at ON admin_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_target ON admin_audit_logs (target_type, target_id);
