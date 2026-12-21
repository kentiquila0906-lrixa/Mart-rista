const express = require('express');
const { z } = require('zod');
const { aiSearchLimiter } = require('../middleware/rateLimiters');
const { semanticSearch } = require('../services/aiClient');

const router = express.Router();

const searchSchema = z.object({
  query: z.string().trim().min(1).max(300),
  college_code: z.enum(['CEAC', 'CAS', 'CBGA', 'CED', 'CHS']).optional(),
  course_id: z.string().uuid().optional(),
  condition_tag: z.enum(['Brand New', 'Like New', 'Good', 'Fair']).optional(),
  min_rating: z.coerce.number().min(1).max(5).optional(),
  limit: z.number().int().min(1).max(50).default(20),
  offset: z.number().int().min(0).default(0),
});

router.post('/', aiSearchLimiter, async (req, res, next) => {
  try {
    const parsed = searchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid search payload.', details: parsed.error.flatten() });
    }

    const aiResponse = await semanticSearch(parsed.data);
    return res.json(aiResponse);
  } catch (err) {
    if (err.statusCode === 429) {
      return res.status(429).json({ error: err.message, error_code: err.code });
    }
    return next(err);
  }
});

module.exports = router;
