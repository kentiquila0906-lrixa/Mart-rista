from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from app.schemas import RecalculateCredibilityResponse
from app.services.db import get_db_connection


def recalculate_user_credibility(user_id: UUID) -> RecalculateCredibilityResponse | None:
    """Recalculate and persist users.credibility_score (bounded 1.00 to 5.00)."""
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT user_id, account_status, created_at
                FROM users
                WHERE user_id = %s
                """,
                (str(user_id),),
            )
            user_row = cur.fetchone()
            if not user_row:
                return None

            cur.execute(
                """
                SELECT COUNT(*)::int AS completed_count
                FROM transactions
                WHERE status = 'completed'
                  AND (buyer_id = %s OR seller_id = %s)
                """,
                (str(user_id), str(user_id)),
            )
            completed_tx = int(cur.fetchone()["completed_count"])

            cur.execute(
                """
                SELECT COUNT(*)::int AS review_count,
                       COALESCE(SUM(score), 0)::float AS total_score,
                       AVG(score)::float AS avg_rating
                FROM ratings_reviews
                WHERE reviewee_id = %s
                """,
                (str(user_id),),
            )
            rating_row = cur.fetchone()
            review_count = int(rating_row["review_count"])
            total_score = float(rating_row["total_score"])
            avg_rating = (
                round(float(rating_row["avg_rating"]), 2)
                if rating_row["avg_rating"] is not None
                else None
            )

            cur.execute(
                """
                SELECT COUNT(*)::int AS flag_count
                FROM messages
                WHERE sender_id = %s
                  AND safety_flagged = TRUE
                """,
                (str(user_id),),
            )
            safety_flags = int(cur.fetchone()["flag_count"])

            cur.execute(
                """
                SELECT COUNT(*)::int AS penalty_count
                FROM admin_audit_logs
                WHERE target_type = 'user'
                  AND target_id = %s
                  AND action_type IN ('warn_user', 'suspend_user', 'remove_listing')
                """,
                (str(user_id),),
            )
            mod_penalties = int(cur.fetchone()["penalty_count"])

            # Bayesian prior of 5.00 (weight 2) keeps new accounts fair while reflecting peer reviews
            prior_weight = 2.0
            base_score = (5.0 * prior_weight + total_score) / (prior_weight + review_count)

            # Positive trust signals: verified completed campus transactions + account tenure
            tx_bonus = min(0.25, completed_tx * 0.05)
            created_at = user_row["created_at"]
            if created_at.tzinfo is None:
                created_at = created_at.replace(tzinfo=timezone.utc)
            account_age_days = max(0, (datetime.now(timezone.utc) - created_at).days)
            age_bonus = min(0.10, (account_age_days / 30.0) * 0.02)

            # Negative risk signals: account status, safety-flagged chat messages, moderator actions
            status_penalty = 0.0
            account_status = user_row["account_status"]
            if account_status == "warned":
                status_penalty = 0.50
            elif account_status == "suspended":
                status_penalty = 1.50

            flag_penalty = min(0.75, safety_flags * 0.15)
            mod_penalty = min(1.00, mod_penalties * 0.25)

            raw_score = base_score + tx_bonus + age_bonus - status_penalty - flag_penalty - mod_penalty
            bounded_score = round(max(1.00, min(5.00, raw_score)), 2)

            cur.execute(
                """
                UPDATE users
                SET credibility_score = %s
                WHERE user_id = %s
                """,
                (bounded_score, str(user_id)),
            )
            conn.commit()

    return RecalculateCredibilityResponse(
        user_id=user_id,
        credibility_score=bounded_score,
        completed_transactions=completed_tx,
        review_count=review_count,
        average_rating=avg_rating,
        safety_flags=safety_flags,
        account_status=account_status,
    )
