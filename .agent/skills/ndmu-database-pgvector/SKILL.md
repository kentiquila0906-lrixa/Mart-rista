---
name: ndmu-database-pgvector
description: Manages the Neon Serverless PostgreSQL (v15+) schema, pgvector extension (VECTOR(768)), HNSW cosine similarity indexing, Row-Level Security (RLS), and NDMU academic seed data. Use when writing SQL migrations, table schemas, indexes, or database queries.
---

# Instructions

1. Extensions & Vector Dimensions
   - Always enable `pgcrypto` and `vector` (`CREATE EXTENSION IF NOT EXISTS pgcrypto; CREATE EXTENSION IF NOT EXISTS vector;`) at the top of the initial migration.
   - Use `VECTOR(768)` for `listings.embedding_vector` to match Google Gemini 768-dimensional text embeddings.
   - Create an HNSW cosine similarity index on `listings.embedding_vector` using `vector_cosine_ops`.

2. Core Tables & Columns
   - Maintain the 9 core tables: `colleges`, `courses`, `users`, `listings`, `chat_rooms`, `messages`, `transactions`, `ratings_reviews`, and `admin_audit_logs`.
   - Seed NDMU's 5 official colleges: `CEAC`, `CAS`, `CBGA`, `CED`, and `CHS`.
   - Store Cloudinary CDN links in `listings.image_url` (`VARCHAR(500)`).
   - Enforce:
     - `listings.status` (`'available'`, `'reserved'`, `'sold'`, `'flagged'`).
     - `messages.safety_flagged` (`BOOLEAN DEFAULT FALSE`).
     - `transactions.meetup_zone` (`'Library Lobby'`, `'Main Gate Guardhouse'`, `'Student Center'`).
     - `transactions.payment_mode` (`'Cash on Meetup'`, `'QR Ph'`).
     - Dual confirmation booleans (`buyer_confirmed`, `seller_confirmed`).

3. Query & Security Rules
   - Use parameterized SQL queries (`$1`, `$2`) exclusively. Never use string-interpolated SQL.
   - Never select or return `embedding_vector` in standard catalog/listing queries unless explicitly computing similarity inside PostgreSQL.
   - Include Row-Level Security (RLS) policies in the Phase 6 security lock-in migration.