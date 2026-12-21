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
    const uid = req.user.user_id;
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
              EXISTS (
                SELECT 1 FROM transactions t
                WHERE t.listing_id = cr.listing_id
                  AND t.buyer_id = cr.buyer_id
                  AND t.status = 'completed'
              ) AS is_bought,
              buyer.full_name AS buyer_name,
              seller.full_name AS seller_name,
              CASE WHEN cr.buyer_id = $1 THEN cr.seller_id ELSE cr.buyer_id END AS peer_id,
              CASE WHEN cr.buyer_id = $1 THEN seller.full_name ELSE buyer.full_name END AS peer_name,
              lm.content AS last_message,
              lm.sender_id AS last_message_sender_id,
              lm.created_at AS last_message_at,
              (lm.unsent_at IS NOT NULL) AS last_message_unsent,
              COALESCE(uc.unread_count, 0)::int AS unread_count,
              COALESCE(fc.flagged_count, 0)::int AS flagged_count,
              EXISTS (
                SELECT 1 FROM user_blocks ub
                WHERE ub.blocker_id = $1
                  AND ub.blocked_id = (CASE WHEN cr.buyer_id = $1 THEN cr.seller_id ELSE cr.buyer_id END)
              ) AS is_blocked_by_me,
              EXISTS (
                SELECT 1 FROM user_blocks ub
                WHERE ub.blocker_id = (CASE WHEN cr.buyer_id = $1 THEN cr.seller_id ELSE cr.buyer_id END)
                  AND ub.blocked_id = $1
              ) AS is_blocked_by_peer
       FROM chat_rooms cr
       JOIN listings l ON cr.listing_id = l.listing_id
       JOIN users buyer ON cr.buyer_id = buyer.user_id
       JOIN users seller ON cr.seller_id = seller.user_id
       LEFT JOIN LATERAL (
         SELECT content, sender_id, created_at, unsent_at
         FROM messages
         WHERE room_id = cr.room_id
         ORDER BY created_at DESC
         LIMIT 1
       ) lm ON TRUE
       LEFT JOIN LATERAL (
         SELECT COUNT(*) AS unread_count
         FROM messages
         WHERE room_id = cr.room_id
           AND sender_id <> $1
           AND read_at IS NULL
           AND unsent_at IS NULL
       ) uc ON TRUE
       LEFT JOIN LATERAL (
         SELECT COUNT(*) AS flagged_count
         FROM messages
         WHERE room_id = cr.room_id AND safety_flagged = TRUE
       ) fc ON TRUE
       WHERE (cr.buyer_id = $1 AND (cr.deleted_by_buyer_at IS NULL OR lm.created_at > cr.deleted_by_buyer_at))
          OR (cr.seller_id = $1 AND (cr.deleted_by_seller_at IS NULL OR lm.created_at > cr.deleted_by_seller_at))
       ORDER BY COALESCE(lm.created_at, cr.created_at) DESC`,
      [uid]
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
      `SELECT listing_id, seller_id, title, price::float AS price, image_url, status
       FROM listings
       WHERE listing_id = $1`,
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
       DO UPDATE SET deleted_by_buyer_at = NULL
       RETURNING room_id, listing_id, buyer_id, seller_id, created_at`,
      [listing.listing_id, req.user.user_id, listing.seller_id]
    );

    const peerRes = await query(`SELECT full_name FROM users WHERE user_id = $1`, [listing.seller_id]);
    return res.status(201).json({
      room: {
        ...upsertRes.rows[0],
        peer_id: listing.seller_id,
        peer_name: peerRes.rows[0]?.full_name || 'NDMU Student',
        listing_title: listing.title,
        listing_price: listing.price,
        listing_image_url: listing.image_url,
        listing_status: listing.status,
      },
    });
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
      `SELECT cr.room_id, cr.listing_id, cr.buyer_id, cr.seller_id,
              cr.deleted_by_buyer_at, cr.deleted_by_seller_at,
              l.status AS listing_status,
              EXISTS (
                SELECT 1 FROM transactions t
                WHERE t.listing_id = cr.listing_id
                  AND t.buyer_id = cr.buyer_id
                  AND t.status = 'completed'
              ) AS is_bought
       FROM chat_rooms cr
       JOIN listings l ON cr.listing_id = l.listing_id
       WHERE cr.room_id = $1`,
      [roomIdCheck.data]
    );
    if (roomRes.rows.length === 0) {
      return res.status(404).json({ error: 'Chat room not found.' });
    }

    const room = roomRes.rows[0];
    const uid = req.user.user_id;
    const isBuyer = room.buyer_id === uid;
    const isSeller = room.seller_id === uid;
    if (!isBuyer && !isSeller && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied to this chat room.' });
    }

    const peerId = isBuyer ? room.seller_id : room.buyer_id;
    const deletedCutoff = isBuyer ? room.deleted_by_buyer_at : isSeller ? room.deleted_by_seller_at : null;

    const { limit, offset } = pageCheck.data;
    const params = [room.room_id, limit, offset];
    let cutoffClause = '';
    if (deletedCutoff) {
      params.push(deletedCutoff);
      cutoffClause = `AND m.created_at > $${params.length}`;
    }

    const msgRes = await query(
      `SELECT m.message_id,
              m.room_id,
              m.sender_id,
              u.full_name AS sender_name,
              m.content,
              m.safety_flagged,
              m.delivered_at,
              m.read_at,
              m.unsent_at,
              m.created_at
       FROM messages m
       JOIN users u ON m.sender_id = u.user_id
       WHERE m.room_id = $1 ${cutoffClause}
       ORDER BY m.created_at DESC
       LIMIT $2 OFFSET $3`,
      params
    );

    const blockRes = await query(
      `SELECT
         EXISTS (SELECT 1 FROM user_blocks WHERE blocker_id = $1 AND blocked_id = $2) AS is_blocked_by_me,
         EXISTS (SELECT 1 FROM user_blocks WHERE blocker_id = $2 AND blocked_id = $1) AS is_blocked_by_peer`,
      [uid, peerId]
    );

    return res.json({
      room_id: room.room_id,
      count: msgRes.rows.length,
      limit,
      offset,
      listing_status: room.listing_status,
      is_bought: room.is_bought,
      is_blocked_by_me: blockRes.rows[0].is_blocked_by_me,
      is_blocked_by_peer: blockRes.rows[0].is_blocked_by_peer,
      messages: msgRes.rows.reverse(),
    });
  } catch (err) {
    return next(err);
  }
});

// Mark all incoming messages in a room as Read / Seen
router.patch('/rooms/:roomId/read', async (req, res, next) => {
  try {
    const roomIdCheck = z.string().uuid().safeParse(req.params.roomId);
    if (!roomIdCheck.success) {
      return res.status(400).json({ error: 'Invalid room_id UUID.' });
    }

    const roomRes = await query(
      `SELECT room_id, buyer_id, seller_id FROM chat_rooms WHERE room_id = $1`,
      [roomIdCheck.data]
    );
    if (roomRes.rows.length === 0) {
      return res.status(404).json({ error: 'Chat room not found.' });
    }
    const room = roomRes.rows[0];
    if (room.buyer_id !== req.user.user_id && room.seller_id !== req.user.user_id) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const updated = await query(
      `UPDATE messages
       SET read_at = NOW()
       WHERE room_id = $1 AND sender_id <> $2 AND read_at IS NULL
       RETURNING message_id, read_at`,
      [room.room_id, req.user.user_id]
    );

    return res.json({ marked_read: updated.rows.length, read_at: updated.rows[0]?.read_at || null });
  } catch (err) {
    return next(err);
  }
});

// Soft-delete conversation for the current user only
router.delete('/rooms/:roomId', async (req, res, next) => {
  try {
    const roomIdCheck = z.string().uuid().safeParse(req.params.roomId);
    if (!roomIdCheck.success) {
      return res.status(400).json({ error: 'Invalid room_id UUID.' });
    }

    const roomRes = await query(
      `SELECT room_id, buyer_id, seller_id FROM chat_rooms WHERE room_id = $1`,
      [roomIdCheck.data]
    );
    if (roomRes.rows.length === 0) {
      return res.status(404).json({ error: 'Chat room not found.' });
    }

    const room = roomRes.rows[0];
    if (room.buyer_id === req.user.user_id) {
      await query(`UPDATE chat_rooms SET deleted_by_buyer_at = NOW() WHERE room_id = $1`, [room.room_id]);
    } else if (room.seller_id === req.user.user_id) {
      await query(`UPDATE chat_rooms SET deleted_by_seller_at = NOW() WHERE room_id = $1`, [room.room_id]);
    } else {
      return res.status(403).json({ error: 'Access denied.' });
    }

    return res.json({ deleted: true, room_id: room.room_id });
  } catch (err) {
    return next(err);
  }
});

// Unsend own message
router.patch('/messages/:messageId/unsend', async (req, res, next) => {
  try {
    const msgIdCheck = z.string().uuid().safeParse(req.params.messageId);
    if (!msgIdCheck.success) {
      return res.status(400).json({ error: 'Invalid message_id UUID.' });
    }

    const existing = await query(
      `SELECT message_id, room_id, sender_id FROM messages WHERE message_id = $1`,
      [msgIdCheck.data]
    );
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Message not found.' });
    }
    if (existing.rows[0].sender_id !== req.user.user_id) {
      return res.status(403).json({ error: 'You can only unsend your own messages.' });
    }

    const updated = await query(
      `UPDATE messages
       SET content = 'Message unsent', unsent_at = NOW()
       WHERE message_id = $1
       RETURNING message_id, room_id, content, unsent_at`,
      [msgIdCheck.data]
    );

    return res.json({ message: updated.rows[0] });
  } catch (err) {
    return next(err);
  }
});

// List / Block / Unblock users
router.get('/blocks', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT ub.blocked_id AS user_id,
              u.full_name,
              u.email,
              col.college_code,
              ub.created_at
       FROM user_blocks ub
       JOIN users u ON ub.blocked_id = u.user_id
       LEFT JOIN colleges col ON u.college_id = col.college_id
       WHERE ub.blocker_id = $1
       ORDER BY ub.created_at DESC`,
      [req.user.user_id]
    );
    return res.json({ blocked_users: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.post('/blocks/:peerId', async (req, res, next) => {
  try {
    const peerCheck = z.string().uuid().safeParse(req.params.peerId);
    if (!peerCheck.success) {
      return res.status(400).json({ error: 'Invalid user UUID.' });
    }
    if (peerCheck.data === req.user.user_id) {
      return res.status(400).json({ error: 'You cannot block yourself.' });
    }

    await query(
      `INSERT INTO user_blocks (blocker_id, blocked_id)
       VALUES ($1, $2)
       ON CONFLICT (blocker_id, blocked_id) DO NOTHING`,
      [req.user.user_id, peerCheck.data]
    );

    return res.json({ blocked: true, peer_id: peerCheck.data });
  } catch (err) {
    return next(err);
  }
});

router.delete('/blocks/:peerId', async (req, res, next) => {
  try {
    const peerCheck = z.string().uuid().safeParse(req.params.peerId);
    if (!peerCheck.success) {
      return res.status(400).json({ error: 'Invalid user UUID.' });
    }

    await query(
      `DELETE FROM user_blocks WHERE blocker_id = $1 AND blocked_id = $2`,
      [req.user.user_id, peerCheck.data]
    );

    return res.json({ blocked: false, peer_id: peerCheck.data });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
