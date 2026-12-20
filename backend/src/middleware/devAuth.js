const { query } = require('../db/pool');

// Seeded Seller dev account from 002_seed_ndmu.sql (Phases 3-5 stub; replaced by JWT in Phase 6)
const DEFAULT_DEV_USER_ID = '11111111-1111-4111-8111-111111111111';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function resolveDevUser(rawUserId) {
  const userId = (rawUserId || DEFAULT_DEV_USER_ID).toString().trim();
  if (!UUID_REGEX.test(userId)) {
    const err = new Error('Invalid x-dev-user-id UUID format.');
    err.statusCode = 400;
    throw err;
  }

  const result = await query(
    `SELECT user_id, email, full_name, college_id, role, credibility_score::float AS credibility_score, account_status
     FROM users
     WHERE user_id = $1`,
    [userId]
  );

  if (result.rows.length === 0) {
    const err = new Error('User not found for provided x-dev-user-id.');
    err.statusCode = 401;
    throw err;
  }

  const user = result.rows[0];
  if (user.account_status === 'suspended') {
    const err = new Error('Account is suspended. Contact NDMU OSAS moderation.');
    err.statusCode = 403;
    throw err;
  }

  return user;
}

async function devAuth(req, res, next) {
  try {
    const headerUserId = req.header('x-dev-user-id');
    req.user = await resolveDevUser(headerUserId);
    return next();
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      error: err.message || 'Authentication failed.',
    });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      error: 'Admin moderator privileges required.',
    });
  }
  return next();
}

module.exports = {
  DEFAULT_DEV_USER_ID,
  resolveDevUser,
  devAuth,
  requireAdmin,
};
