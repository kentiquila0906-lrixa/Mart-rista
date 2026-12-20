---
name: ndmu-code-reviewer
description: Reviews generated code across the NDMU Closed-Loop Student Marketplace for Neon/Cloudinary/Gemini schema alignment, low-end mobile performance (2 GB RAM), security hardening, NDMU Gold/Green UI consistency, and scope discipline. Use at the end of every development phase before proceeding.
---

# Instructions

1. Architecture & Schema Alignment
   - Verify all SQL queries and API payloads match `ndmu-database-pgvector` (`VECTOR(768)`, `listing_id`, `embedding_vector`, `image_url`, `safety_flagged`, `meetup_zone`, `payment_mode`).
   - Confirm zero leftover references to OpenAI, `1536`, or Supabase in application code.
   - Confirm `embedding_vector` (`VECTOR(768)`) is NEVER returned in client-facing JSON responses.

2. Core Process & Security Check
   - Verify no commissions, escrow balances, or external shipping fields exist in transactions.
   - Confirm `GEMINI_API_KEY` and `DATABASE_URL` are never exposed to `/mobile` or `/admin-web`, and no student PII is sent to Gemini.
   - Verify all SQL queries are parameterized, inputs are validated (`zod` / `Pydantic`), and auth/ownership checks are enforced (or cleanly stubbed with `x-dev-user-id` during Phases 3–5).
   - Confirm listing-bound chat enforces `listing_id` and runs regex contact screening.

3. Low-End Optimization & UI Check
   - Reject any mobile list rendered with `.map()` inside `ScrollView`. Require `FlatList` or `FlashList` with pagination (`limit=20`).
   - Confirm client-side image compression (`expo-image-manipulator`) before Cloudinary upload and `450ms` search debouncing.
   - Verify NDMU Forest Green & Gold palette, light surfaces, and `720x1280` responsiveness.

4. Output Format
   - List `Blocking Issues` (must fix immediately), `Warnings` (should fix), and a `Pass/Fail Gate` for the current phase.