const express = require('express');
const { z } = require('zod');
const { query } = require('../db/pool');
const { aiEmbedLimiter } = require('../middleware/rateLimiters');
const { embedListing } = require('../services/aiClient');
const { generateSignedUploadParams } = require('../services/cloudinaryService');

const router = express.Router();

const CONDITION_TAGS = ['Brand New', 'Like New', 'Good', 'Fair'];
const COLLEGE_CODES = ['CEAC', 'CAS', 'CBGA', 'CED', 'CHS'];

const cloudinaryUrlSchema = z
  .string()
  .trim()
  .url()
  .max(500)
  .refine(
    (url) => url.startsWith('https://res.cloudinary.com/'),
    'Image URL must be a valid Cloudinary HTTPS URL.'
  );

const createListingSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(4000),
  price: z.number().min(0).max(500000),
  quantity: z.coerce.number().int().min(1).max(999).default(1),
  condition_tag: z.enum(CONDITION_TAGS),
  college_id: z.string().uuid().nullable().optional(),
  course_id: z.string().uuid().nullable().optional(),
  subject_tag: z.string().trim().max(60).nullable().optional(),
  course_tags: z.array(z.string().trim().min(1).max(30)).max(20).optional(),
  image_url: cloudinaryUrlSchema.nullable().optional(),
  image_urls: z.array(cloudinaryUrlSchema).max(4, 'Maximum of 4 listing images allowed.').optional(),
});

const updateListingSchema = createListingSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  'At least one field must be provided for update.'
);

const listQuerySchema = z.object({
  college_code: z.enum(COLLEGE_CODES).optional(),
  course_id: z.string().uuid().optional(),
  condition_tag: z.enum(CONDITION_TAGS).optional(),
  min_rating: z.coerce.number().min(1).max(5).optional(),
  seller_id: z.string().uuid().optional(),
  status: z.enum(['available', 'reserved', 'sold', 'flagged']).default('available'),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

router.get('/', async (req, res, next) => {
  try {
    const parsed = listQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid query parameters.', details: parsed.error.flatten() });
    }

    const { college_code, course_id, condition_tag, min_rating, seller_id, status, limit, offset } = parsed.data;
    const conditions = ['l.status = $1', "u.account_status <> 'suspended'"];
    const params = [status];

    if (college_code) {
      params.push(college_code);
      conditions.push(`col.college_code = $${params.length}`);
    }
    if (course_id) {
      params.push(course_id);
      conditions.push(`l.course_id = $${params.length}`);
    }
    if (condition_tag) {
      params.push(condition_tag);
      conditions.push(`l.condition_tag = $${params.length}`);
    }
    if (min_rating !== undefined) {
      params.push(min_rating);
      conditions.push(`u.credibility_score >= $${params.length}`);
    }
    if (seller_id) {
      params.push(seller_id);
      conditions.push(`l.seller_id = $${params.length}`);
    }

    params.push(limit, offset);

    // Strictly project display fields only — NEVER select embedding_vector
    const result = await query(
      `SELECT l.listing_id,
              l.title,
              l.price::float AS price,
              l.quantity,
              l.condition_tag,
              l.image_url,
              l.image_urls,
              l.seller_id,
              u.credibility_score::float AS credibility_score,
              l.subject_tag,
              COALESCE(l.course_tags, ARRAY[]::text[]) AS course_tags,
              COALESCE(l.college_id, c.college_id) AS college_id,
              c.course_code,
              col.college_code,
              l.status,
              l.created_at
       FROM listings l
       JOIN users u ON l.seller_id = u.user_id
       LEFT JOIN courses c ON l.course_id = c.course_id
       LEFT JOIN colleges col ON COALESCE(l.college_id, c.college_id) = col.college_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY l.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    return res.json({
      count: result.rows.length,
      limit,
      offset,
      listings: result.rows,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/upload-signature', (_req, res, next) => {
  try {
    const signedParams = generateSignedUploadParams('mart-rista/listings');
    return res.json(signedParams);
  } catch (err) {
    return next(err);
  }
});

// Public student profile (STRICTLY excludes email, To Pay, and Completed Orders)
router.get('/users/:userId/profile', async (req, res, next) => {
  try {
    const idCheck = z.string().uuid().safeParse(req.params.userId);
    if (!idCheck.success) {
      return res.status(400).json({ error: 'Invalid user_id UUID.' });
    }

    const userRes = await query(
      `SELECT u.user_id,
              u.full_name,
              u.program_course,
              u.year_level,
              u.credibility_score::float AS credibility_score,
              u.created_at,
              col.college_code,
              col.college_name
       FROM users u
       LEFT JOIN colleges col ON u.college_id = col.college_id
       WHERE u.user_id = $1 AND u.account_status <> 'suspended'`,
      [idCheck.data]
    );

    if (userRes.rows.length === 0) {
      return res.status(404).json({ error: 'Student profile not found.' });
    }

    const listingsRes = await query(
      `SELECT l.listing_id,
              l.title,
              l.price::float AS price,
              l.quantity,
              l.condition_tag,
              l.image_url,
              l.image_urls,
              l.seller_id,
              u.credibility_score::float AS credibility_score,
              l.subject_tag,
              COALESCE(l.course_tags, ARRAY[]::text[]) AS course_tags,
              COALESCE(l.college_id, c.college_id) AS college_id,
              c.course_code,
              col.college_code,
              l.status,
              l.created_at
       FROM listings l
       JOIN users u ON l.seller_id = u.user_id
       LEFT JOIN courses c ON l.course_id = c.course_id
       LEFT JOIN colleges col ON COALESCE(l.college_id, c.college_id) = col.college_id
       WHERE l.seller_id = $1 AND l.status = 'available'
       ORDER BY l.created_at DESC
       LIMIT 30`,
      [idCheck.data]
    );

    const reviewsRes = await query(
      `SELECT r.rating_id,
              r.transaction_id,
              r.score,
              r.comment,
              r.image_urls,
              r.is_followup,
              r.created_at,
              reviewer.full_name AS reviewer_name,
              l.title AS listing_title
       FROM ratings_reviews r
       JOIN users reviewer ON r.reviewer_id = reviewer.user_id
       JOIN transactions t ON r.transaction_id = t.transaction_id
       JOIN listings l ON t.listing_id = l.listing_id
       WHERE r.reviewee_id = $1
       ORDER BY r.created_at DESC
       LIMIT 30`,
      [idCheck.data]
    );

    return res.json({
      profile: userRes.rows[0],
      listings: listingsRes.rows,
      reviews: reviewsRes.rows,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const idCheck = z.string().uuid().safeParse(req.params.id);
    if (!idCheck.success) {
      return res.status(400).json({ error: 'Invalid listing_id UUID.' });
    }

    const result = await query(
      `SELECT l.listing_id,
              l.seller_id,
              COALESCE(l.college_id, c.college_id) AS college_id,
              l.course_id,
              l.subject_tag,
              COALESCE(l.course_tags, ARRAY[]::text[]) AS course_tags,
              l.title,
              l.description,
              l.price::float AS price,
              l.quantity,
              l.condition_tag,
              l.image_url,
              l.image_urls,
              l.status,
              l.created_at,
              l.updated_at,
              u.full_name AS seller_name,
              u.credibility_score::float AS credibility_score,
              u.qr_ph_image_url AS seller_qr_ph_url,
              c.course_code,
              c.course_title,
              col.college_code
       FROM listings l
       JOIN users u ON l.seller_id = u.user_id
       LEFT JOIN courses c ON l.course_id = c.course_id
       LEFT JOIN colleges col ON COALESCE(l.college_id, c.college_id) = col.college_id
       WHERE l.listing_id = $1`,
      [idCheck.data]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Listing not found.' });
    }

    return res.json({ listing: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.post('/', aiEmbedLimiter, async (req, res, next) => {
  try {
    const parsed = createListingSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Validation failed.', details: parsed.error.flatten() });
    }

    const {
      title,
      description,
      price,
      quantity = 1,
      condition_tag,
      college_id = null,
      course_id = null,
      subject_tag = null,
      course_tags = [],
      image_url = null,
      image_urls,
    } = parsed.data;

    const normalizedImageUrls = Array.isArray(image_urls)
      ? image_urls.slice(0, 4)
      : image_url
      ? [image_url]
      : [];
    const primaryImageUrl = normalizedImageUrls[0] || image_url || null;
    const normalizedCourseTags = Array.isArray(course_tags)
      ? [...new Set(course_tags.map((t) => t.trim()).filter(Boolean))].slice(0, 20)
      : [];

    const insertRes = await query(
      `INSERT INTO listings (seller_id, college_id, course_id, subject_tag, course_tags, title, description, price, quantity, condition_tag, image_url, image_urls)
       VALUES ($1, $2, $3, $4, $5::text[], $6, $7, $8, $9, $10, $11, $12::text[])
       RETURNING listing_id, seller_id, college_id, course_id, subject_tag, course_tags, title, description,
                 price::float AS price, quantity, condition_tag, image_url, image_urls, status, created_at`,
      [
        req.user.user_id,
        college_id,
        course_id,
        subject_tag || null,
        normalizedCourseTags,
        title,
        description,
        price,
        quantity,
        condition_tag,
        primaryImageUrl,
        normalizedImageUrls,
      ]
    );

    const listing = insertRes.rows[0];
    let aiResult = null;
    let aiWarning = null;

    try {
      aiResult = await embedListing({ listing_id: listing.listing_id });
      listing.status = aiResult.status;
      listing.anomaly_score = aiResult.anomaly_score;
      listing.anomaly_reason = aiResult.anomaly_reason;
    } catch (aiErr) {
      aiWarning = aiErr.message;
    }

    return res.status(201).json({
      listing,
      ai_processed: Boolean(aiResult),
      ai_warning: aiWarning,
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', aiEmbedLimiter, async (req, res, next) => {
  try {
    const idCheck = z.string().uuid().safeParse(req.params.id);
    if (!idCheck.success) {
      return res.status(400).json({ error: 'Invalid listing_id UUID.' });
    }

    const parsed = updateListingSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Validation failed.', details: parsed.error.flatten() });
    }

    const existing = await query(
      `SELECT listing_id, seller_id, status FROM listings WHERE listing_id = $1`,
      [idCheck.data]
    );
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Listing not found.' });
    }
    if (existing.rows[0].seller_id !== req.user.user_id) {
      return res.status(403).json({ error: 'You can only edit your own listings.' });
    }

    const allowedFields = [
      'title',
      'description',
      'price',
      'quantity',
      'condition_tag',
      'college_id',
      'course_id',
      'subject_tag',
      'course_tags',
      'image_url',
      'image_urls',
    ];
    const patchPayload = { ...parsed.data };
    if (Array.isArray(patchPayload.image_urls)) {
      patchPayload.image_urls = patchPayload.image_urls.slice(0, 4);
      patchPayload.image_url = patchPayload.image_urls[0] || null;
    }
    if (Array.isArray(patchPayload.course_tags)) {
      patchPayload.course_tags = [...new Set(patchPayload.course_tags.map((t) => t.trim()).filter(Boolean))].slice(0, 20);
    }

    const updates = [];
    const params = [];

    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(patchPayload, field)) {
        params.push(patchPayload[field]);
        updates.push(
          field === 'image_urls' || field === 'course_tags'
            ? `${field} = $${params.length}::text[]`
            : `${field} = $${params.length}`
        );
      }
    }

    params.push(idCheck.data);
    const updateRes = await query(
      `UPDATE listings
       SET ${updates.join(', ')}
       WHERE listing_id = $${params.length}
       RETURNING listing_id, seller_id, college_id, course_id, subject_tag, course_tags, title, description,
                 price::float AS price, quantity, condition_tag, image_url, image_urls, status, updated_at`,
      params
    );

    const listing = updateRes.rows[0];
    let aiWarning = null;

    if (
      parsed.data.title !== undefined ||
      parsed.data.description !== undefined ||
      parsed.data.price !== undefined ||
      parsed.data.course_id !== undefined ||
      parsed.data.course_tags !== undefined
    ) {
      try {
        const aiResult = await embedListing({ listing_id: listing.listing_id });
        listing.status = aiResult.status;
        listing.anomaly_score = aiResult.anomaly_score;
        listing.anomaly_reason = aiResult.anomaly_reason;
      } catch (aiErr) {
        aiWarning = aiErr.message;
      }
    }

    return res.json({ listing, ai_warning: aiWarning });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const idCheck = z.string().uuid().safeParse(req.params.id);
    if (!idCheck.success) {
      return res.status(400).json({ error: 'Invalid listing_id UUID.' });
    }

    const existing = await query(
      `SELECT listing_id, seller_id FROM listings WHERE listing_id = $1`,
      [idCheck.data]
    );
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Listing not found.' });
    }

    const isOwner = existing.rows[0].seller_id === req.user.user_id;
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'You can only delete your own listings.' });
    }

    // Soft-remove so the listing disappears from catalog while preserving chat history
    await query(`UPDATE listings SET status = 'removed' WHERE listing_id = $1`, [idCheck.data]);
    return res.json({ deleted: true, removed: true, listing_id: idCheck.data });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
