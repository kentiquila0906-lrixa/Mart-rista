const jwt = require('jsonwebtoken');
const { query } = require('../db/pool');

const JWT_EXPIRES_IN = '7d';

function getJwtSecret() {
  const secret = (process.env.JWT_SECRET || '').trim();
  if (!secret || secret === 'dev-placeholder-secret-change-in-phase-6') {
    throw new Error('A strong JWT_SECRET must be set in backend/.env');
  }
  return secret;
}

function signUserToken(user) {
  return jwt.sign(
    {
      user_id: user.user_id,
      role: user.role,
      account_status: user.account_status,
    },
    getJwtSecret(),
    { expiresIn: JWT_EXPIRES_IN }
  );
}

async function resolveAuthenticatedUser(token) {
  if (!token) {
    const err = new Error('Authentication token required.');
    err.statusCode = 401;
    throw err;
  }

  let decoded;
  try {
    decoded = jwt.verify(token, getJwtSecret());
  } catch {
    const err = new Error('Invalid or expired authentication token.');
    err.statusCode = 401;
    throw err;
  }

  const result = await query(
    `SELECT u.user_id, u.email, u.full_name, u.first_name, u.last_name,
            u.program_course, u.year_level, u.college_id, u.role,
            u.credibility_score::float AS credibility_score,
            u.account_status, u.verification_status,
            u.qr_ph_image_url,
            (u.password_hash IS NOT NULL) AS has_password,
            col.college_code
     FROM users u
     LEFT JOIN colleges col ON u.college_id = col.college_id
     WHERE u.user_id = $1`,
    [decoded.user_id]
  );

  if (result.rows.length === 0) {
    const err = new Error('User account not found.');
    err.statusCode = 401;
    throw err;
  }

  const user = result.rows[0];
  if (user.account_status === 'suspended') {
    const err = new Error('Account is suspended. Contact NDMU OSAS moderation.');
    err.statusCode = 403;
    throw err;
  }
  if (user.verification_status === 'pending_admin') {
    const err = new Error('Account is pending NDMU OSAS verification.');
    err.statusCode = 403;
    throw err;
  }

  return user;
}

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.header('authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    req.user = await resolveAuthenticatedUser(token);
    return next();
  } catch (err) {
    return res.status(err.statusCode || 401).json({
      error: err.message || 'Authentication failed.',
    });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || !['admin', 'moderator'].includes(req.user.role)) {
    return res.status(403).json({
      error: 'Admin or moderator privileges required.',
    });
  }
  return next();
}

async function verifySocketJwt(rawToken) {
  const token = (rawToken || '').replace(/^Bearer\s+/i, '').trim();
  return resolveAuthenticatedUser(token);
}

module.exports = {
  signUserToken,
  requireAuth,
  requireAdmin,
  verifySocketJwt,
};
