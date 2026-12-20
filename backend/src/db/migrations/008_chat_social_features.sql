-- ============================================================================
-- Social Chat & Safety Controls: Delivered/Read/Unsent, Delete Convo, Block User
-- ============================================================================

ALTER TABLE messages ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE messages ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS unsent_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_messages_room_unread
  ON messages (room_id, sender_id)
  WHERE read_at IS NULL AND unsent_at IS NULL;

ALTER TABLE chat_rooms ADD COLUMN IF NOT EXISTS deleted_by_buyer_at TIMESTAMPTZ;
ALTER TABLE chat_rooms ADD COLUMN IF NOT EXISTS deleted_by_seller_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS user_blocks (
  blocker_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (blocker_id, blocked_id),
  CONSTRAINT chk_user_blocks_distinct CHECK (blocker_id <> blocked_id)
);

CREATE INDEX IF NOT EXISTS idx_user_blocks_blocked_id ON user_blocks (blocked_id);
