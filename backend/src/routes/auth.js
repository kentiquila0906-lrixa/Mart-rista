const crypto = require('crypto');
const express = require('express');
const { z } = require('zod');
const { query } = require('../db/pool');
const { requireAuth, signUserToken } = require('../middleware/authJwt');
const { otpRequestLimiter, otpVerifyLimiter } = require('../middleware/rateLimiters');
const { sendOtpEmail } = require('../services/mailerService');

const router = express.Router();

const NDMU_EMAIL_REGEX = /^[a-z0-9._%+-]+@ndmu\.edu\.ph$/i;
const MAX_OTP_ATTEMPTS = 5;

const requestOtpSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .regex(NDMU_EMAIL_REGEX, 'Only official @ndmu.edu.ph email addresses are allowed.'),
});

const verifyOtpSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .regex(NDMU_EMAIL_REGEX, 'Only official @ndmu.edu.ph email addresses are allowed.'),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit numeric code.'),
  full_name: z.string().trim().min(2).max(120).optional(),
  college_id: z.string().uuid().optional(),
});

function hashOtp(email, otpCode) {
  const secret = process.env.JWT_SECRET || '';
  return crypto
    .createHmac('sha256', secret)
    .update(`${email.toLowerCase()}:${otpCode}`)
    .digest('hex');
}

function timingSafeHexEqual(hexA, hexB) {
  const bufA = Buffer.from(hexA, 'hex');
  const bufB = Buffer.from(hexB, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function deriveNameFromEmail(email) {
  const local = email.split('@')[0] || 'NDMU Student';
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

router.post('/request-otp', otpRequestLimiter, async (req, res, next) => {
  try {
    const parsed = requestOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Valid @ndmu.edu.ph email is required.',
      });
    }

    const { email } = parsed.data;

    // Block suspended accounts early before dispatching an email
    const existingUser = await query(
      `SELECT account_status FROM users WHERE email = $1`,
      [email]
    );
    if (existingUser.rows.length > 0 && existingUser.rows[0].account_status === 'suspended') {
      return res.status(403).json({
        error: 'Account is suspended. Contact NDMU OSAS moderation.',
      });
    }

    const otpCode = String(crypto.randomInt(100000, 1000000));
    const otpHash = hashOtp(email, otpCode);

    // Invalidate any previous unconsumed OTPs for this email
    await query(
      `UPDATE auth_otps
       SET consumed_at = NOW()
       WHERE email = $1 AND consumed_at IS NULL`,
      [email]
    );

    await query(
      `INSERT INTO auth_otps (email, otp_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '10 minutes')`,
      [email, otpHash]
    );

    await sendOtpEmail({ toEmail: email, otpCode });

    return res.json({
      sent: true,
      email,
      expires_in_minutes: 10,
      message: 'A 6-digit verification code has been emailed to your @ndmu.edu.ph inbox.',
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/verify-otp', otpVerifyLimiter, async (req, res, next) => {
  try {
    const parsed = verifyOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Valid @ndmu.edu.ph email and 6-digit OTP required.',
      });
    }

    const { email, otp, full_name, college_id } = parsed.data;

    const otpRes = await query(
      `SELECT otp_id, otp_hash, attempts, locked, expires_at
       FROM auth_otps
       WHERE email = $1 AND consumed_at IS NULL
       ORDER BY created_at DESC
       LIMIT 1`,
      [email]
    );

    if (otpRes.rows.length === 0) {
      return res.status(400).json({ error: 'No active OTP found. Please request a new code.' });
    }

    const record = otpRes.rows[0];
    if (record.locked || record.attempts >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({
        error: 'OTP locked after 5 failed attempts. Please request a new code.',
      });
    }

    if (new Date(record.expires_at).getTime() < Date.now()) {
      return res.status(400).json({ error: 'OTP has expired. Please request a new code.' });
    }

    const candidateHash = hashOtp(email, otp);
    if (!timingSafeHexEqual(candidateHash, record.otp_hash)) {
      const nextAttempts = record.attempts + 1;
      const shouldLock = nextAttempts >= MAX_OTP_ATTEMPTS;
      await query(
        `UPDATE auth_otps
         SET attempts = $1, locked = $2
         WHERE otp_id = $3`,
        [nextAttempts, shouldLock, record.otp_id]
      );
      return res.status(shouldLock ? 429 : 400).json({
        error: shouldLock
          ? 'Too many incorrect attempts. OTP is now locked — request a new code.'
          : `Incorrect OTP. ${MAX_OTP_ATTEMPTS - nextAttempts} attempt(s) remaining.`,
      });
    }

    // Consume OTP on success
    await query(`UPDATE auth_otps SET consumed_at = NOW() WHERE otp_id = $1`, [record.otp_id]);

    // Fetch existing NDMU user or auto-register on first verified OTP
    let userRes = await query(
      `SELECT u.user_id, u.email, u.full_name, u.college_id, u.role,
              u.credibility_score::float AS credibility_score,
              u.account_status, col.college_code
       FROM users u
       LEFT JOIN colleges col ON u.college_id = col.college_id
       WHERE u.email = $1`,
      [email]
    );

    if (userRes.rows.length === 0) {
      const displayName = full_name || deriveNameFromEmail(email);
      const inserted = await query(
        `INSERT INTO users (email, full_name, college_id, role)
         VALUES ($1, $2, $3, 'student')
         RETURNING user_id`,
        [email, displayName, college_id || null]
      );
      userRes = await query(
        `SELECT u.user_id, u.email, u.full_name, u.college_id, u.role,
                u.credibility_score::float AS credibility_score,
                u.account_status, col.college_code
         FROM users u
         LEFT JOIN colleges col ON u.college_id = col.college_id
         WHERE u.user_id = $1`,
        [inserted.rows[0].user_id]
      );
    }

    const user = userRes.rows[0];
    if (user.account_status === 'suspended') {
      return res.status(403).json({
        error: 'Account is suspended. Contact NDMU OSAS moderation.',
      });
    }

    const token = signUserToken(user);
    return res.json({ token, user });
  } catch (err) {
    return next(err);
  }
});

const adminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Valid admin email is required.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
});

function verifyScryptPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

router.post('/admin-login', otpVerifyLimiter, async (req, res, next) => {
  try {
    const parsed = adminLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
    }

    const { email, password } = parsed.data;
    const userRes = await query(
      `SELECT u.user_id, u.email, u.full_name, u.college_id, u.role,
              u.credibility_score::float AS credibility_score,
              u.account_status, u.password_hash, col.college_code
       FROM users u
       LEFT JOIN colleges col ON u.college_id = col.college_id
       WHERE u.email = $1 AND u.role = 'admin'`,
      [email]
    );

    if (userRes.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid admin email or password.' });
    }

    const adminRow = userRes.rows[0];
    if (adminRow.account_status === 'suspended') {
      return res.status(403).json({ error: 'Admin account is suspended.' });
    }

    if (!verifyScryptPassword(password, adminRow.password_hash)) {
      return res.status(401).json({ error: 'Invalid admin email or password.' });
    }

    const { password_hash: _omit, ...safeUser } = adminRow;
    const token = signUserToken(safeUser);
    return res.json({ token, user: safeUser });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

module.exports = router;
