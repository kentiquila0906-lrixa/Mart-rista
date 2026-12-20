const rateLimit = require('express-rate-limit');

const generalApiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down and try again shortly.' },
});

// Protects free-tier GEMINI_API_KEY quota on semantic search
const aiSearchLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Semantic search rate limit reached. Please wait a moment before searching again.' },
});

// Protects free-tier GEMINI_API_KEY quota on listing embedding + Flash anomaly screening
const aiEmbedLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Listing creation/update rate limit reached. Please try again shortly.' },
});

// Strict OTP request limit per ndmu-security-hardening: max 3 per 10 minutes per email/IP
const otpRequestLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 3,
  keyGenerator: (req) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    return `${req.ip}:${email}`;
  },
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many OTP requests. Maximum 3 requests per 10 minutes.' },
});

const otpVerifyLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many verification attempts. Please wait 10 minutes.' },
});

module.exports = {
  generalApiLimiter,
  aiSearchLimiter,
  aiEmbedLimiter,
  otpRequestLimiter,
  otpVerifyLimiter,
};
