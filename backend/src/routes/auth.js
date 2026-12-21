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
  mode: z.enum(['signup', 'signin']).optional(),
});

const verifyOtpSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .regex(NDMU_EMAIL_REGEX, 'Only official @ndmu.edu.ph email addresses are allowed.'),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit numeric code.'),
  first_name: z.string().trim().min(1).max(60).optional(),
  last_name: z.string().trim().min(1).max(60).optional(),
  full_name: z.string().trim().min(2).max(120).optional(),
  program_course: z.string().trim().min(2).max(120).optional(),
  year_level: z.string().trim().min(1).max(20).optional(),
  college_id: z.string().uuid().optional(),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128).optional(),
});

const studentLoginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .regex(NDMU_EMAIL_REGEX, 'Only official @ndmu.edu.ph email addresses are allowed.'),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
});

const manualSignupSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .regex(NDMU_EMAIL_REGEX, 'Only official @ndmu.edu.ph email addresses are allowed.'),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  full_name: z.string().trim().min(2).max(120),
  program_course: z.string().trim().min(2).max(120),
  year_level: z.string().trim().min(1).max(20),
  college_id: z.string().uuid().optional(),
});

const changePasswordSchema = z.object({
  current_password: z.string().min(1).max(128).optional(),
  new_password: z.string().min(8, 'New password must be at least 8 characters.').max(128),
});

function hashScryptPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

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

    const { email, mode } = parsed.data;

    // Check account existence & suspension status
    const existingUser = await query(
      `SELECT user_id, account_status FROM users WHERE email = $1`,
      [email]
    );
    if (existingUser.rows.length > 0 && existingUser.rows[0].account_status === 'suspended') {
      return res.status(403).json({
        error: 'Account is suspended. Contact NDMU OSAS moderation.',
      });
    }
    if (mode === 'signin' && existingUser.rows.length === 0) {
      return res.status(404).json({
        error: 'No account found for this @ndmu.edu.ph email. Please tap Sign Up to register.',
      });
    }
    if (mode === 'signup' && existingUser.rows.length > 0) {
      return res.status(409).json({
        error: 'This @ndmu.edu.ph email is already registered. Please tap Sign In instead.',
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

    const {
      email,
      otp,
      first_name,
      last_name,
      full_name,
      program_course,
      year_level,
      college_id,
      password,
    } = parsed.data;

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

    // Fetch existing NDMU user or register new student on first verified OTP
    let isNewUser = false;
    let userRes = await query(
      `SELECT u.user_id, u.email, u.full_name, u.first_name, u.last_name,
              u.program_course, u.year_level, u.college_id, u.role,
              u.credibility_score::float AS credibility_score,
              u.account_status, u.verification_status,
              (u.password_hash IS NOT NULL) AS has_password,
              col.college_code
       FROM users u
       LEFT JOIN colleges col ON u.college_id = col.college_id
       WHERE u.email = $1`,
      [email]
    );

    if (userRes.rows.length === 0) {
      isNewUser = true;
      const combinedName =
        first_name && last_name
          ? `${first_name} ${last_name}`
          : full_name || deriveNameFromEmail(email);
      const safeFirst = first_name || combinedName.split(' ')[0];
      const safeLast = last_name || combinedName.split(' ').slice(1).join(' ') || null;
      const passwordHash = password ? hashScryptPassword(password) : null;

      const inserted = await query(
        `INSERT INTO users (email, full_name, first_name, last_name, program_course, year_level, college_id, role, password_hash, verification_status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'student', $8, 'verified')
         RETURNING user_id`,
        [
          email,
          combinedName,
          safeFirst,
          safeLast,
          program_course || null,
          year_level || null,
          college_id || null,
          passwordHash,
        ]
      );
      userRes = await query(
        `SELECT u.user_id, u.email, u.full_name, u.first_name, u.last_name,
                u.program_course, u.year_level, u.college_id, u.role,
                u.credibility_score::float AS credibility_score,
                u.account_status, u.verification_status,
                (u.password_hash IS NOT NULL) AS has_password,
                col.college_code
         FROM users u
         LEFT JOIN colleges col ON u.college_id = col.college_id
         WHERE u.user_id = $1`,
        [inserted.rows[0].user_id]
      );
    } else if (userRes.rows[0].verification_status === 'pending_admin') {
      await query(
        `UPDATE users SET verification_status = 'verified' WHERE user_id = $1`,
        [userRes.rows[0].user_id]
      );
      userRes.rows[0].verification_status = 'verified';
    }

    const user = userRes.rows[0];
    if (user.account_status === 'suspended') {
      return res.status(403).json({
        error: 'Account is suspended. Contact NDMU OSAS moderation.',
      });
    }

    const token = signUserToken(user);
    return res.json({ token, user, is_new_user: isNewUser });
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
       WHERE u.email = $1 AND u.role IN ('admin', 'moderator')`,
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

router.post('/login', otpVerifyLimiter, async (req, res, next) => {
  try {
    const parsed = studentLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
    }

    const { email, password } = parsed.data;
    const userRes = await query(
      `SELECT u.user_id, u.email, u.full_name, u.first_name, u.last_name,
              u.program_course, u.year_level, u.college_id, u.role,
              u.credibility_score::float AS credibility_score,
              u.account_status, u.verification_status, u.password_hash,
              col.college_code
       FROM users u
       LEFT JOIN colleges col ON u.college_id = col.college_id
       WHERE u.email = $1`,
      [email]
    );

    if (userRes.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid @ndmu.edu.ph email or password.' });
    }

    const row = userRes.rows[0];
    if (row.account_status === 'suspended') {
      return res.status(403).json({ error: 'Account is suspended. Contact NDMU OSAS moderation.' });
    }
    if (row.verification_status === 'pending_admin') {
      return res.status(403).json({
        error: 'Your account is pending NDMU OSAS manual verification. Please wait for moderator approval or verify via 6-digit OTP.',
      });
    }
    if (!row.password_hash) {
      return res.status(400).json({
        error: 'No password set on this account yet. Sign in using 6-Digit OTP, then set a password in your Activity tab.',
      });
    }
    if (!verifyScryptPassword(password, row.password_hash)) {
      return res.status(401).json({ error: 'Invalid @ndmu.edu.ph email or password.' });
    }

    const { password_hash: _omit, ...safeUser } = row;
    const token = signUserToken(safeUser);
    return res.json({
      token,
      user: { ...safeUser, has_password: true },
      is_new_user: false,
    });
  } catch (err) {
    return next(err);
  }
});

// Fallback verification when SMTP/OTP delivery is unavailable: queues account for OSAS Admin approval
router.post('/signup-manual', otpRequestLimiter, async (req, res, next) => {
  try {
    const parsed = manualSignupSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration details.' });
    }

    const { email, password, full_name, program_course, year_level, college_id } = parsed.data;
    const existing = await query(`SELECT user_id FROM users WHERE email = $1`, [email]);
    if (existing.rows.length > 0) {
      return res.status(409).json({
        error: 'This @ndmu.edu.ph email is already registered. Please Sign In instead.',
      });
    }

    const firstName = full_name.split(' ')[0];
    const lastName = full_name.split(' ').slice(1).join(' ') || null;
    const passwordHash = hashScryptPassword(password);

    const inserted = await query(
      `INSERT INTO users (email, full_name, first_name, last_name, program_course, year_level, college_id, role, password_hash, verification_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'student', $8, 'pending_admin')
       RETURNING user_id, email, full_name, verification_status`,
      [email, full_name, firstName, lastName, program_course, year_level, college_id || null, passwordHash]
    );

    return res.status(201).json({
      submitted: true,
      user: inserted.rows[0],
      message:
        'Your registration has been queued for NDMU OSAS manual verification. Once approved by a moderator, sign in with your @ndmu.edu.ph email and password.',
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password payload.' });
    }

    const { current_password, new_password } = parsed.data;
    const userRes = await query(
      `SELECT password_hash FROM users WHERE user_id = $1`,
      [req.user.user_id]
    );
    const existingHash = userRes.rows[0]?.password_hash;

    if (existingHash) {
      if (!current_password || !verifyScryptPassword(current_password, existingHash)) {
        return res.status(400).json({ error: 'Current password is incorrect.' });
      }
    }

    const newHash = hashScryptPassword(new_password);
    await query(`UPDATE users SET password_hash = $1 WHERE user_id = $2`, [newHash, req.user.user_id]);

    return res.json({
      updated: true,
      message: existingHash
        ? 'Password changed successfully.'
        : 'Password set successfully. You can now sign in with email and password.',
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

const qrPhSchema = z.object({
  qr_ph_image_url: z
    .string()
    .trim()
    .url()
    .max(500)
    .refine(
      (url) => url.startsWith('https://res.cloudinary.com/'),
      'QR Ph image must be a valid Cloudinary HTTPS URL.'
    )
    .nullable(),
});

router.patch('/qr-ph', requireAuth, async (req, res, next) => {
  try {
    const parsed = qrPhSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid QR Ph payload.' });
    }
    await query(`UPDATE users SET qr_ph_image_url = $1 WHERE user_id = $2`, [
      parsed.data.qr_ph_image_url,
      req.user.user_id,
    ]);
    return res.json({
      updated: true,
      qr_ph_image_url: parsed.data.qr_ph_image_url,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
