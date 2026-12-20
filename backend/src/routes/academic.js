const express = require('express');
const { query } = require('../db/pool');

const router = express.Router();

router.get('/colleges', async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT college_id, college_code, college_name
       FROM colleges
       ORDER BY college_code ASC`
    );
    return res.json({ colleges: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.get('/courses', async (req, res, next) => {
  try {
    const { college_code, college_id } = req.query;
    const conditions = [];
    const params = [];

    if (college_code) {
      params.push(String(college_code).toUpperCase());
      conditions.push(`col.college_code = $${params.length}`);
    }
    if (college_id) {
      params.push(String(college_id));
      conditions.push(`c.college_id = $${params.length}`);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT c.course_id, c.course_code, c.course_title, c.college_id, col.college_code
       FROM courses c
       JOIN colleges col ON c.college_id = col.college_id
       ${whereSql}
       ORDER BY c.course_code ASC`,
      params
    );
    return res.json({ courses: result.rows });
  } catch (err) {
    return next(err);
  }
});

// Dev-only endpoint for Phase 4 Dev User Switcher (removed in Phase 6)
router.get('/dev-users', async (_req, res, next) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(404).json({ error: 'Not available in production.' });
  }
  try {
    const result = await query(
      `SELECT u.user_id, u.email, u.full_name, u.role,
              u.credibility_score::float AS credibility_score,
              u.account_status, col.college_code
       FROM users u
       LEFT JOIN colleges col ON u.college_id = col.college_id
       ORDER BY u.role ASC, u.full_name ASC`
    );
    return res.json({ users: result.rows });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
