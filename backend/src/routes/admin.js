const express = require('express');
const { z } = require('zod');
const { query } = require('../db/pool');
const { requireAdmin } = require('../middleware/authJwt');
const { recalculateCredibility } = require('../services/aiClient');

const router = express.Router();
router.use(requireAdmin);

async function writeAuditLog({ adminId, actionType, targetType, targetId = null, reason = null, metadata = {} }) {
  await query(
    `INSERT INTO admin_audit_logs (admin_id, action_type, target_type, target_id, reason, metadata)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
    [adminId, actionType, targetType, targetId, reason, JSON.stringify(metadata)]
  );
}

router.get('/overview', async (_req, res, next) => {
  try {
    const result = await query(`
      SELECT
        (SELECT COUNT(*)::int FROM users WHERE role = 'student') AS total_students,
        (SELECT COUNT(*)::int FROM listings WHERE status = 'available') AS active_listings,
        (SELECT COUNT(*)::int FROM listings WHERE status = 'flagged' OR anomaly_score >= 0.40) AS flagged_listings,
        (SELECT COUNT(*)::int FROM messages WHERE safety_flagged = TRUE) AS safety_flagged_messages,
        (SELECT COUNT(*)::int FROM transactions WHERE status = 'completed') AS completed_meetups
    `);
    return res.json({ metrics: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.get('/listings', async (req, res, next) => {
  try {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 30));
    const offset = Math.max(0, Number(req.query.offset) || 0);
    const { status, college_code, q } = req.query;
    const conditions = [];
    const params = [];

    if (status && ['available', 'reserved', 'sold', 'flagged'].includes(String(status))) {
      params.push(String(status));
      conditions.push(`l.status = $${params.length}`);
    }
    if (college_code && ['CEAC', 'CAS', 'CBGA', 'CED', 'CHS'].includes(String(college_code))) {
      params.push(String(college_code));
      conditions.push(`col.college_code = $${params.length}`);
    }
    if (q && String(q).trim()) {
      params.push(`%${String(q).trim()}%`);
      conditions.push(`(l.title ILIKE $${params.length} OR u.full_name ILIKE $${params.length})`);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    params.push(limit, offset);

    const result = await query(
      `SELECT l.listing_id,
              l.title,
              l.price::float AS price,
              l.condition_tag,
              l.image_url,
              l.status,
              l.anomaly_score::float AS anomaly_score,
              l.anomaly_reason,
              l.created_at,
              u.full_name AS seller_name,
              u.email AS seller_email,
              l.subject_tag,
              c.course_code,
              col.college_code
       FROM listings l
       JOIN users u ON l.seller_id = u.user_id
       LEFT JOIN courses c ON l.course_id = c.course_id
       LEFT JOIN colleges col ON c.college_id = col.college_id
       ${whereSql}
       ORDER BY l.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    return res.json({ count: result.rows.length, listings: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.get('/chat-rooms/:roomId/thread', async (req, res, next) => {
  try {
    const roomIdCheck = z.string().uuid().safeParse(req.params.roomId);
    if (!roomIdCheck.success) {
      return res.status(400).json({ error: 'Invalid room_id UUID.' });
    }

    const roomRes = await query(
      `SELECT cr.room_id, cr.listing_id, l.title AS listing_title, l.status AS listing_status,
              buyer.full_name AS buyer_name, buyer.email AS buyer_email, cr.buyer_id,
              seller.full_name AS seller_name, seller.email AS seller_email, cr.seller_id
       FROM chat_rooms cr
       JOIN listings l ON cr.listing_id = l.listing_id
       JOIN users buyer ON cr.buyer_id = buyer.user_id
       JOIN users seller ON cr.seller_id = seller.user_id
       WHERE cr.room_id = $1`,
      [roomIdCheck.data]
    );
    if (roomRes.rows.length === 0) {
      return res.status(404).json({ error: 'Chat room not found.' });
    }

    const msgRes = await query(
      `SELECT m.message_id, m.sender_id, u.full_name AS sender_name,
              CASE WHEN m.sender_id = cr.buyer_id THEN 'BUYER' ELSE 'SELLER' END AS sender_side,
              m.content, m.safety_flagged, m.created_at
       FROM messages m
       JOIN chat_rooms cr ON m.room_id = cr.room_id
       JOIN users u ON m.sender_id = u.user_id
       WHERE m.room_id = $1
       ORDER BY m.created_at ASC
       LIMIT 100`,
      [roomIdCheck.data]
    );

    return res.json({ room: roomRes.rows[0], messages: msgRes.rows });
  } catch (err) {
    return next(err);
  }
});

router.get('/flagged-listings', async (req, res, next) => {
  try {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const offset = Math.max(0, Number(req.query.offset) || 0);

    const result = await query(
      `SELECT l.listing_id,
              l.title,
              l.description,
              l.price::float AS price,
              l.condition_tag,
              l.image_url,
              l.status,
              l.anomaly_score::float AS anomaly_score,
              l.anomaly_reason,
              l.created_at,
              u.user_id AS seller_id,
              u.full_name AS seller_name,
              u.email AS seller_email,
              u.account_status AS seller_status,
              c.course_code
       FROM listings l
       JOIN users u ON l.seller_id = u.user_id
       LEFT JOIN courses c ON l.course_id = c.course_id
       WHERE l.status = 'flagged' OR l.anomaly_score >= 0.40
       ORDER BY l.anomaly_score DESC, l.created_at DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    return res.json({ count: result.rows.length, listings: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.get('/safety-messages', async (req, res, next) => {
  try {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const offset = Math.max(0, Number(req.query.offset) || 0);

    const result = await query(
      `SELECT m.message_id,
              m.room_id,
              m.sender_id,
              u.full_name AS sender_name,
              u.email AS sender_email,
              m.content,
              m.safety_flagged,
              m.created_at,
              cr.listing_id,
              l.title AS listing_title
       FROM messages m
       JOIN users u ON m.sender_id = u.user_id
       JOIN chat_rooms cr ON m.room_id = cr.room_id
       JOIN listings l ON cr.listing_id = l.listing_id
       WHERE m.safety_flagged = TRUE
       ORDER BY m.created_at DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    return res.json({ count: result.rows.length, messages: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.get('/users', async (req, res, next) => {
  try {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const offset = Math.max(0, Number(req.query.offset) || 0);

    const result = await query(
      `SELECT u.user_id, u.email, u.full_name, u.student_number, u.role,
              u.program_course, u.year_level, u.verification_status,
              u.credibility_score::float AS credibility_score,
              u.account_status, u.created_at, col.college_code
       FROM users u
       LEFT JOIN colleges col ON u.college_id = col.college_id
       ORDER BY (u.verification_status = 'pending_admin') DESC, u.created_at DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    return res.json({ count: result.rows.length, users: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.patch('/users/:userId/verify', async (req, res, next) => {
  try {
    const userIdCheck = z.string().uuid().safeParse(req.params.userId);
    const bodyCheck = z
      .object({ reason: z.string().trim().min(3).max(500) })
      .safeParse(req.body);

    if (!userIdCheck.success || !bodyCheck.success) {
      return res.status(400).json({ error: 'Valid userId UUID and audit reason are required.' });
    }

    const updated = await query(
      `UPDATE users
       SET verification_status = 'verified'
       WHERE user_id = $1
       RETURNING user_id, email, full_name, verification_status`,
      [userIdCheck.data]
    );
    if (updated.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    await writeAuditLog({
      adminId: req.user.user_id,
      actionType: 'verify_student_manual',
      targetType: 'user',
      targetId: userIdCheck.data,
      reason: bodyCheck.data.reason,
      metadata: { email: updated.rows[0].email },
    });

    return res.json({ user: updated.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.patch('/users/:userId/status', async (req, res, next) => {
  try {
    const userIdCheck = z.string().uuid().safeParse(req.params.userId);
    const bodyCheck = z
      .object({
        account_status: z.enum(['active', 'warned', 'suspended']),
        reason: z.string().trim().min(3).max(500),
      })
      .safeParse(req.body);

    if (!userIdCheck.success || !bodyCheck.success) {
      return res.status(400).json({ error: 'Valid userId UUID, account_status, and reason are required.' });
    }

    const { account_status, reason } = bodyCheck.data;
    const updated = await query(
      `UPDATE users
       SET account_status = $1
       WHERE user_id = $2
       RETURNING user_id, email, full_name, account_status, credibility_score::float AS credibility_score`,
      [account_status, userIdCheck.data]
    );

    if (updated.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const actionMap = {
      active: 'reactivate_user',
      warned: 'warn_user',
      suspended: 'suspend_user',
    };

    await writeAuditLog({
      adminId: req.user.user_id,
      actionType: actionMap[account_status],
      targetType: 'user',
      targetId: userIdCheck.data,
      reason,
      metadata: { new_status: account_status },
    });

    let updatedScore = updated.rows[0].credibility_score;
    try {
      const aiScore = await recalculateCredibility(userIdCheck.data);
      updatedScore = aiScore.credibility_score;
    } catch {
      // Non-fatal if AI service unavailable
    }

    return res.json({
      user: { ...updated.rows[0], credibility_score: updatedScore },
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/listings/:listingId/moderate', async (req, res, next) => {
  try {
    const listingIdCheck = z.string().uuid().safeParse(req.params.listingId);
    const bodyCheck = z
      .object({
        action: z.enum(['approve', 'remove']),
        reason: z.string().trim().min(3).max(500),
      })
      .safeParse(req.body);

    if (!listingIdCheck.success || !bodyCheck.success) {
      return res.status(400).json({ error: 'Valid listingId UUID, action (approve|remove), and reason are required.' });
    }

    const { action, reason } = bodyCheck.data;
    const existing = await query(
      `SELECT listing_id, seller_id, title FROM listings WHERE listing_id = $1`,
      [listingIdCheck.data]
    );
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Listing not found.' });
    }

    if (action === 'approve') {
      await query(
        `UPDATE listings SET status = 'available', anomaly_reason = NULL WHERE listing_id = $1`,
        [listingIdCheck.data]
      );
    } else {
      await query(`DELETE FROM listings WHERE listing_id = $1`, [listingIdCheck.data]);
    }

    await writeAuditLog({
      adminId: req.user.user_id,
      actionType: action === 'approve' ? 'approve_listing' : 'remove_listing',
      targetType: 'listing',
      targetId: listingIdCheck.data,
      reason,
      metadata: { seller_id: existing.rows[0].seller_id, title: existing.rows[0].title },
    });

    return res.json({ moderated: true, action, listing_id: listingIdCheck.data });
  } catch (err) {
    return next(err);
  }
});

router.post('/courses', async (req, res, next) => {
  try {
    const bodyCheck = z
      .object({
        college_id: z.string().uuid(),
        course_code: z.string().trim().min(2).max(20),
        course_title: z.string().trim().min(3).max(200),
      })
      .safeParse(req.body);

    if (!bodyCheck.success) {
      return res.status(400).json({ error: 'Invalid course payload.', details: bodyCheck.error.flatten() });
    }

    const { college_id, course_code, course_title } = bodyCheck.data;
    const inserted = await query(
      `INSERT INTO courses (college_id, course_code, course_title)
       VALUES ($1, $2, $3)
       RETURNING course_id, college_id, course_code, course_title, created_at`,
      [college_id, course_code.toUpperCase(), course_title]
    );

    await writeAuditLog({
      adminId: req.user.user_id,
      actionType: 'create_course',
      targetType: 'course',
      targetId: inserted.rows[0].course_id,
      reason: `Added course ${course_code.toUpperCase()}`,
    });

    return res.status(201).json({ course: inserted.rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Course code already exists.' });
    }
    return next(err);
  }
});

router.get('/audit-logs', async (req, res, next) => {
  try {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const offset = Math.max(0, Number(req.query.offset) || 0);

    const result = await query(
      `SELECT a.log_id, a.admin_id, u.full_name AS admin_name,
              a.action_type, a.target_type, a.target_id, a.reason, a.metadata, a.created_at
       FROM admin_audit_logs a
       JOIN users u ON a.admin_id = u.user_id
       ORDER BY a.created_at DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    return res.json({ count: result.rows.length, logs: result.rows });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
