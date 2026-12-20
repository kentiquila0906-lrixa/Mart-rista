---
name: ndmu-security-hardening
description: Enforces end-to-end security controls across the NDMU Closed-Loop Student Marketplace, including HTTPS/WSS transport, rate limiting, input validation, JWT/RBAC, hashed OTPs, Neon Row-Level Security (RLS), and Cloudinary upload policies. Use when implementing auth, API routes, database policies, WebSockets, or file uploads.
---

# Instructions

1. Transport, API & Gemini Quota Hardening
   - Enforce `HTTPS` for all REST/AI calls and `WSS` for Socket.io connections in production.
   - Apply strict rate limiting on sensitive endpoints:
     - OTP requests: maximum 3 per 10 minutes per email/IP.
     - OTP verification attempts: maximum 5 before lockout.
     - AI `/search` and `/embed-listing` endpoints: protect the free-tier `GEMINI_API_KEY` quota.
   - Validate and sanitize all request bodies (`zod` on Node.js, `Pydantic` on FastAPI).
   - Use parameterized SQL queries only.
   - Keep `GEMINI_API_KEY`, `DATABASE_URL`, and `CLOUDINARY_API_SECRET` strictly server-side.
   - Never send student PII to the Gemini API.

2. Authentication, RBAC & Session Security (Phase 6 Lock-In)
   - Store JWTs on mobile strictly in `expo-secure-store`. Never use plain `AsyncStorage`.
   - Hash 6-digit OTPs before storing them in Neon PostgreSQL and expire them within `5–10 minutes`.
   - Enforce RBAC middleware on every route:
     - Verify `role === 'admin'` for Web Admin Portal endpoints.
     - Block `account_status === 'suspended'` users on every REST request and Socket.io handshake.

3. Database & Cloudinary Media Isolation
   - Enforce Row-Level Security (RLS) on Neon PostgreSQL so:
     - Students can only edit or delete their own listings.
     - Students can only read `chat_rooms` where they are the `buyer_id` or `seller_id`.
     - Students can only toggle their own `buyer_confirmed` or `seller_confirmed` flag.
   - Restrict Cloudinary listing uploads to authenticated `@ndmu.edu.ph` users.
   - Enforce MIME-type checks (`image/jpeg`, `image/png`, `image/webp`).
   - Cap file size at `5 MB` maximum.