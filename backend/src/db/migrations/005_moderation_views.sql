-- ============================================================================
-- Phase 7 Polish: Readable Moderation & Monitoring Views in Neon PostgreSQL
-- ============================================================================

-- 1. Grouped, chronological Buyer <-> Seller conversation threads
CREATE OR REPLACE VIEW v_conversation_threads AS
SELECT
  cr.room_id,
  cr.listing_id,
  l.title AS listing_title,
  l.status AS listing_status,
  buyer.full_name AS buyer_name,
  buyer.email AS buyer_email,
  seller.full_name AS seller_name,
  seller.email AS seller_email,
  m.message_id,
  sender.full_name AS sender_name,
  CASE
    WHEN m.sender_id = cr.buyer_id THEN 'BUYER'
    WHEN m.sender_id = cr.seller_id THEN 'SELLER'
    ELSE 'OTHER'
  END AS sender_side,
  m.content,
  m.safety_flagged,
  m.created_at
FROM messages m
JOIN chat_rooms cr ON m.room_id = cr.room_id
JOIN listings l ON cr.listing_id = l.listing_id
JOIN users buyer ON cr.buyer_id = buyer.user_id
JOIN users seller ON cr.seller_id = seller.user_id
JOIN users sender ON m.sender_id = sender.user_id
ORDER BY cr.room_id, m.created_at ASC;

-- 2. Clean, scannable listings overview (excludes raw 768-D vector for fast inspection)
CREATE OR REPLACE VIEW v_listings_overview AS
SELECT
  l.listing_id,
  col.college_code,
  c.course_code,
  l.title,
  l.price,
  l.condition_tag,
  l.status,
  l.anomaly_score,
  l.anomaly_reason,
  u.full_name AS seller_name,
  u.email AS seller_email,
  u.credibility_score AS seller_credibility,
  l.created_at
FROM listings l
JOIN users u ON l.seller_id = u.user_id
LEFT JOIN courses c ON l.course_id = c.course_id
LEFT JOIN colleges col ON c.college_id = col.college_id
ORDER BY l.created_at DESC;
