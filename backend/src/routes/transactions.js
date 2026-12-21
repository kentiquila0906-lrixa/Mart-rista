const express = require('express');
const { z } = require('zod');
const { pool, query } = require('../db/pool');
const { recalculateCredibility } = require('../services/aiClient');

const router = express.Router();

// Strictly sanctioned NDMU on-campus meetup zones & zero-commission payment modes
const MEETUP_ZONES = [
  'Main Gate - Alunan Ave',
  'Doherty Gate - Alunan Ave',
  'Pantua Gate - Pantua',
  'Sukayan Gate',
  'CBGA Canteen',
  'Creegan Canteen',
  'Main Canteen',
  'SMC Hall',
  'BRC Hall',
  'Gymnasium',
];
const PAYMENT_MODES = ['Cash on Meetup', 'QR Ph'];

const createTransactionSchema = z.object({
  listing_id: z.string().uuid(),
  meetup_zone: z
    .string()
    .trim()
    .min(3, 'Enter a valid NDMU on-campus meetup location (at least 3 characters).')
    .max(100, 'Meetup location must be 100 characters or fewer.'),
  payment_mode: z.enum(PAYMENT_MODES),
});

const cloudinaryReviewImgSchema = z
  .string()
  .trim()
  .url()
  .max(500)
  .refine(
    (url) => url.startsWith('https://res.cloudinary.com/'),
    'Review image URL must be a valid Cloudinary HTTPS URL.'
  );

const rateTransactionSchema = z.object({
  score: z.number().int().min(1).max(5),
  comment: z.string().trim().max(500).optional(),
  image_urls: z.array(cloudinaryReviewImgSchema).max(4, 'Maximum of 4 review images allowed.').optional(),
  is_followup: z.boolean().optional().default(false),
});

router.get('/', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT t.transaction_id,
              t.listing_id,
              t.buyer_id,
              t.seller_id,
              t.meetup_zone,
              t.payment_mode,
              t.buyer_confirmed,
              t.seller_confirmed,
              t.status,
              t.created_at,
              t.completed_at,
              l.title AS listing_title,
              l.price::float AS listing_price,
              l.image_url AS listing_image_url,
              EXISTS (
                SELECT 1 FROM ratings_reviews r
                WHERE r.transaction_id = t.transaction_id
                  AND r.reviewer_id = $1
                  AND r.is_followup = FALSE
              ) AS has_initial_review,
              EXISTS (
                SELECT 1 FROM ratings_reviews r
                WHERE r.transaction_id = t.transaction_id
                  AND r.reviewer_id = $1
                  AND r.is_followup = TRUE
              ) AS has_followup_review
       FROM transactions t
       JOIN listings l ON t.listing_id = l.listing_id
       WHERE t.buyer_id = $1 OR t.seller_id = $1
       ORDER BY t.created_at DESC`,
      [req.user.user_id]
    );
    return res.json({ transactions: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  const parsed = createTransactionSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid transaction payload.', details: parsed.error.flatten() });
  }

  const { listing_id, meetup_zone, payment_mode } = parsed.data;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const listingRes = await client.query(
      `SELECT listing_id, seller_id, status, quantity
       FROM listings
       WHERE listing_id = $1
       FOR UPDATE`,
      [listing_id]
    );

    if (listingRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Listing not found.' });
    }

    const listing = listingRes.rows[0];
    if (listing.seller_id === req.user.user_id) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Sellers cannot purchase their own listing.' });
    }
    if (listing.status !== 'available' || Number(listing.quantity ?? 1) <= 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: `Listing is currently ${listing.status} or out of stock.` });
    }

    // Prevent the same buyer from opening duplicate pending transactions on the same listing
    const dupRes = await client.query(
      `SELECT transaction_id FROM transactions
       WHERE listing_id = $1 AND buyer_id = $2 AND status = 'pending'
       LIMIT 1`,
      [listing_id, req.user.user_id]
    );
    if (dupRes.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'You already have a pending meetup transaction for this listing.' });
    }

    // Listing stays 'available' in catalog & seller's Listings until stock reaches 0 or seller removes it
    const txRes = await client.query(
      `INSERT INTO transactions (listing_id, buyer_id, seller_id, meetup_zone, payment_mode)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING transaction_id, listing_id, buyer_id, seller_id, meetup_zone, payment_mode,
                 buyer_confirmed, seller_confirmed, status, created_at`,
      [listing_id, req.user.user_id, listing.seller_id, meetup_zone, payment_mode]
    );

    await client.query('COMMIT');

    return res.status(201).json({ transaction: txRes.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
});

// Dual-peer confirmation: only completes & marks listing 'sold' when BOTH buyer and seller confirm
router.patch('/:id/confirm', async (req, res, next) => {
  const idCheck = z.string().uuid().safeParse(req.params.id);
  if (!idCheck.success) {
    return res.status(400).json({ error: 'Invalid transaction_id UUID.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const txRes = await client.query(
      `SELECT transaction_id, listing_id, buyer_id, seller_id,
              buyer_confirmed, seller_confirmed, status
       FROM transactions
       WHERE transaction_id = $1
       FOR UPDATE`,
      [idCheck.data]
    );

    if (txRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Transaction not found.' });
    }

    const tx = txRes.rows[0];
    if (tx.status !== 'pending') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: `Transaction is already ${tx.status}.` });
    }

    const isBuyer = tx.buyer_id === req.user.user_id;
    const isSeller = tx.seller_id === req.user.user_id;
    if (!isBuyer && !isSeller) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Only transaction participants can confirm handoff.' });
    }

    const nextBuyerConfirmed = isBuyer ? true : tx.buyer_confirmed;
    const nextSellerConfirmed = isSeller ? true : tx.seller_confirmed;
    const bothConfirmed = nextBuyerConfirmed && nextSellerConfirmed;
    const nextStatus = bothConfirmed ? 'completed' : 'pending';

    const updatedRes = await client.query(
      `UPDATE transactions
       SET buyer_confirmed = $1,
           seller_confirmed = $2,
           status = $3::varchar,
           completed_at = CASE WHEN $3::varchar = 'completed' THEN NOW() ELSE completed_at END
       WHERE transaction_id = $4
       RETURNING transaction_id, listing_id, buyer_id, seller_id, meetup_zone, payment_mode,
                 buyer_confirmed, seller_confirmed, status, created_at, completed_at`,
      [nextBuyerConfirmed, nextSellerConfirmed, nextStatus, tx.transaction_id]
    );

    if (bothConfirmed) {
      const stockRes = await client.query(
        `SELECT status, quantity FROM listings WHERE listing_id = $1 FOR UPDATE`,
        [tx.listing_id]
      );
      const currentListing = stockRes.rows[0];
      if (!currentListing || currentListing.status === 'removed' || Number(currentListing.quantity ?? 0) <= 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({ error: 'This item is out of stock or no longer available.' });
      }
      const nextQty = Math.max(Number(currentListing.quantity) - 1, 0);
      const nextListingStatus = nextQty <= 0 ? 'sold' : 'available';
      await client.query(
        `UPDATE listings SET quantity = $1, status = $2 WHERE listing_id = $3`,
        [nextQty, nextListingStatus, tx.listing_id]
      );
    }

    await client.query('COMMIT');

    let credibilityUpdates = null;
    if (bothConfirmed) {
      const [buyerScore, sellerScore] = await Promise.allSettled([
        recalculateCredibility(tx.buyer_id),
        recalculateCredibility(tx.seller_id),
      ]);
      credibilityUpdates = {
        buyer: buyerScore.status === 'fulfilled' ? buyerScore.value.credibility_score : null,
        seller: sellerScore.status === 'fulfilled' ? sellerScore.value.credibility_score : null,
      };
    }

    return res.json({
      transaction: updatedRes.rows[0],
      credibility_updates: credibilityUpdates,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
});

router.patch('/:id/cancel', async (req, res, next) => {
  const idCheck = z.string().uuid().safeParse(req.params.id);
  if (!idCheck.success) {
    return res.status(400).json({ error: 'Invalid transaction_id UUID.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const txRes = await client.query(
      `SELECT transaction_id, listing_id, buyer_id, seller_id, status
       FROM transactions
       WHERE transaction_id = $1
       FOR UPDATE`,
      [idCheck.data]
    );
    if (txRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Transaction not found.' });
    }

    const tx = txRes.rows[0];
    if (tx.buyer_id !== req.user.user_id && tx.seller_id !== req.user.user_id) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Only transaction participants can cancel.' });
    }
    if (tx.status !== 'pending') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: `Cannot cancel a ${tx.status} transaction.` });
    }

    const updated = await client.query(
      `UPDATE transactions SET status = 'cancelled' WHERE transaction_id = $1 RETURNING *`,
      [tx.transaction_id]
    );
    await client.query(
      `UPDATE listings
       SET status = 'available'
       WHERE listing_id = $1 AND status = 'reserved' AND quantity > 0`,
      [tx.listing_id]
    );
    await client.query('COMMIT');

    return res.json({ transaction: updated.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
});

router.post('/:id/rate', async (req, res, next) => {
  try {
    const idCheck = z.string().uuid().safeParse(req.params.id);
    if (!idCheck.success) {
      return res.status(400).json({ error: 'Invalid transaction_id UUID.' });
    }

    const parsed = rateTransactionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid rating payload.', details: parsed.error.flatten() });
    }

    const txRes = await query(
      `SELECT transaction_id, buyer_id, seller_id, status FROM transactions WHERE transaction_id = $1`,
      [idCheck.data]
    );
    if (txRes.rows.length === 0) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }

    const tx = txRes.rows[0];
    if (tx.status !== 'completed') {
      return res.status(409).json({ error: 'Ratings can only be submitted after transaction completion.' });
    }

    let revieweeId = null;
    if (tx.buyer_id === req.user.user_id) revieweeId = tx.seller_id;
    else if (tx.seller_id === req.user.user_id) revieweeId = tx.buyer_id;
    else return res.status(403).json({ error: 'Only transaction participants can submit ratings.' });

    const reviewImages = Array.isArray(parsed.data.image_urls)
      ? parsed.data.image_urls.slice(0, 4)
      : [];
    const isFollowup = Boolean(parsed.data.is_followup);

    const ratingRes = await query(
      `INSERT INTO ratings_reviews (transaction_id, reviewer_id, reviewee_id, score, comment, image_urls, is_followup)
       VALUES ($1, $2, $3, $4, $5, $6::text[], $7)
       RETURNING rating_id, transaction_id, reviewer_id, reviewee_id, score, comment, image_urls, is_followup, created_at`,
      [
        tx.transaction_id,
        req.user.user_id,
        revieweeId,
        parsed.data.score,
        parsed.data.comment || null,
        reviewImages,
        isFollowup,
      ]
    );

    let updatedCredibility = null;
    try {
      updatedCredibility = await recalculateCredibility(revieweeId);
    } catch {
      // Non-fatal if AI service is temporarily unreachable
    }

    return res.status(201).json({
      rating: ratingRes.rows[0],
      reviewee_credibility: updatedCredibility ? updatedCredibility.credibility_score : null,
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        error: req.body?.is_followup
          ? 'You have already submitted a follow-up review for this transaction.'
          : 'You have already submitted an initial review. You can submit a follow-up review instead.',
      });
    }
    return next(err);
  }
});

module.exports = router;
