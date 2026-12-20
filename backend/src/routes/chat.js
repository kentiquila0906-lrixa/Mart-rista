const express = require('express');
const { z } = require('zod');
const { query } = require('../db/pool');

const router = express.Router();

const createRoomSchema = z.object({
  listing_id: z.string().uuid(),
});

const messagesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

router.get('/rooms', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT cr.room_id,
              cr.listing_id,
              cr.buyer_id,
              cr.seller_id,
              cr.created_at,
              l.title AS listing_title,
              l.price::float AS listing_price,
              l.image_url AS listing_image_url,
              l.status AS listing_status,
              buyer.full_name AS buyer_name,
              seller.full_name AS seller_name,
              lm.content AS last_message,
              lm.created_at AS last_message_at,
              COALESCE(fc.flagged_count, 0)::int AS flagged_count
       FROM chat_rooms cr
       JOIN listings l ON cr.listing_id = l.listing_id
       JOIN users buyer ON cr.buyer_id = buyer.user_id
       JOIN users seller ON cr.seller_id = seller.user_id
       LEFT JOIN LATERAL (
         SELECT content, created_at
         FROM messages
         WHERE room_id = cr.room_id
         ORDER BY created_at DESC
         LIMIT 1
       ) lm ON TRUE
       LEFT JOIN LATERAL (
         SELECT COUNT(*) AS flagged_count
         FROM messages
         WHERE room_id = cr.room_id AND safety_flagged = TRUE
       ) fc ON TRUE
       WHERE cr.buyer_id = $1 OR cr.seller_id = $1
       ORDER BY COALESCE(lm.created_at, cr.created_at) DESC`,
      [req.user.user_id]
    );
    return res.json({ rooms: result.rows });
  } catch (err) {
    return next(err);
  }
});

// Strictly listing-bound chat room initialization (no unanchored global DMs)
router.post('/rooms', async (req, res, next) => {
  try {
    const parsed = createRoomSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Valid listing_id UUID is required.' });
    }

    const listingRes = await query(
      `SELECT listing_id, seller_id, status FROM listings WHERE listing_id = $1`,
      [parsed.data.listing_id]
    );
    if (listingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Listing not found.' });
    }

    const listing = listingRes.rows[0];
    if (listing.seller_id === req.user.user_id) {
      return res.status(400).json({ error: 'Sellers cannot start a buyer chat with themselves.' });
    }

    const upsertRes = await query(
      `INSERT INTO chat_rooms (listing_id, buyer_id, seller_id)
       VALUES ($1, $2, $3)
       ON CONFLICT (listing_id, buyer_id)
       DO UPDATE SET listing_id = EXCLUDED.listing_id
       RETURNING room_id, listing_id, buyer_id, seller_id, created_at`,
      [listing.listing_id, req.user.user_id, listing.seller_id]
    );

    return res.status(201).json({ room: upsertRes.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.get('/rooms/:roomId/messages', async (req, res, next) => {
  try {
    const roomIdCheck = z.string().uuid().safeParse(req.params.roomId);
    if (!roomIdCheck.success) {
      return res.status(400).json({ error: 'Invalid room_id UUID.' });
    }

    const pageCheck = messagesQuerySchema.safeParse(req.query);
    if (!pageCheck.success) {
      return res.status(400).json({ error: 'Invalid pagination parameters.' });
    }

    const roomRes = await query(
      `SELECT room_id, buyer_id, seller_id FROM chat_rooms WHERE room_id = $1`,
      [roomIdCheck.data]
    );
    if (roomRes.rows.length === 0) {
      return res.status(404).json({ error: 'Chat room not found.' });
    }

    const room = roomRes.rows[0];
    const isParticipant =
      room.buyer_id === req.user.user_id ||
      room.seller_id === req.user.user_id ||
      req.user.role === 'admin';
    if (!isParticipant) {
      return res.status(403).json({ error: 'Access denied to this chat room.' });
    }

    const { limit, offset } = pageCheck.data;
    const msgRes = await query(
      `SELECT m.message_id,
              m.room_id,
              m.sender_id,
              u.full_name AS sender_name,
              m.content,
              m.safety_flagged,
              m.created_at
       FROM messages m
       JOIN users u ON m.sender_id = u.user_id
       WHERE m.room_id = $1
       ORDER BY m.created_at DESC
       LIMIT $2 OFFSET $3`,
      [room.room_id, limit, offset]
    );

    return res.json({
      room_id: room.room_id,
      count: msgRes.rows.length,
      limit,
      offset,
      messages: msgRes.rows.reverse(),
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
