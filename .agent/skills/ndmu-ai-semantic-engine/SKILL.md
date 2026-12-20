---
name: ndmu-ai-semantic-engine
description: Builds and maintains the Python FastAPI AI microservice using Google Gemini API (google-genai SDK) for 768-D semantic embeddings, Gemini Flash anomaly/counterfeit screening, Neon pgvector cosine search, and dynamic user credibility scoring. Use when working inside /ai-service.
---

# Instructions

1. Google Gemini API Integration (`google-genai`)
   - Authenticate using `GEMINI_API_KEY` from `.env` (server-side only; never expose to mobile or web clients).
   - Generate `768`-dimensional text embeddings for listing `title + description + course_code` and for natural language student search queries.
   - Use Gemini Flash to evaluate listing text for prohibited, counterfeit, or anomalous content, returning a normalized confidence score (`0.00` to `1.00`) and flag reason.
   - Privacy Rule: Never send personal student PII (emails, full names, phone numbers) to the Gemini API. Only listing titles, descriptions, course codes, and search queries may be sent.

2. FastAPI Endpoints
   - `POST /embed-listing`:
     - Generates the `768`-D vector.
     - Runs Gemini Flash anomaly screening.
     - Updates `listings.embedding_vector` in Neon PostgreSQL.
     - Sets `status = 'flagged'` if the anomaly threshold is exceeded.
   - `POST /search`:
     - Embeds the student's query via Gemini.
     - Executes cosine similarity (`1 - (embedding_vector <=> $1::vector)`) in Neon `pgvector` with optional filters (`college_code`, `course_id`, `condition_tag`).
     - Never include `embedding_vector` in the JSON response.
   - `POST /recalculate-credibility`:
     - Computes and updates `users.credibility_score` (`1.00` to `5.00`) based on completed transactions, peer ratings, and moderator warnings/suspensions.

3. Validation & Resilience
   - Validate all payloads with Pydantic models.
   - Handle Gemini free-tier rate-limit (`429`) responses gracefully with clear error messages.