---
name: ndmu-backend-api-chat
description: Builds the Node.js + Express.js REST API Gateway and Socket.io real-time listing-bound chat server connected to Neon PostgreSQL, Cloudinary, and the FastAPI AI service. Use when working inside /backend.
---

# Instructions

1. Database & Microservice Connections
   - Connect to Neon Serverless PostgreSQL via `DATABASE_URL` using parameterized queries (`pg` pool with SSL enabled).
   - Forward listing creation/updates to `AI_SERVICE_URL/embed-listing` and semantic search requests to `AI_SERVICE_URL/search`.
   - Accept Cloudinary `image_url` strings (or handle signed Cloudinary uploads) for listing photos. Never store raw image binaries in PostgreSQL.

2. Incremental Auth Strategy (Phases 3–5 vs. Phase 6)
   - Phases 3–5:
     - Use a temporary `devAuth` middleware reading `x-dev-user-id`.
     - Default to a seeded `@ndmu.edu.ph` student/admin UUID so core marketplace flows work without login screens.
   - Phase 6:
     - Replace `devAuth` with strict JWT verification.
     - Enforce RBAC (`role === 'admin'` for admin routes).
     - Block `account_status === 'suspended'` on REST and Socket.io.
     - Enforce `@ndmu.edu.ph` domain validation and hashed 6-digit SMTP OTPs.

3. Listing-Bound Chat & Zero-Commission Settlement
   - Anchor every Socket.io `chat_rooms` session to a valid `listing_id`, `buyer_id`, and `seller_id`.
   - Run automated regex contact screening on every message (detecting phone numbers, off-platform handles, or external URLs).
   - When triggered:
     - Set `messages.safety_flagged = TRUE`.
     - Emit a non-blocking soft warning banner event to the room.
   - Enforce zero-commission P2P settlement:
     - Validate `meetup_zone` (`Library Lobby`, `Main Gate Guardhouse`, `Student Center`).
     - Validate `payment_mode` (`Cash on Meetup`, `QR Ph`).
     - Only mark `listings.status = 'sold'` when both `buyer_confirmed` and `seller_confirmed` are `TRUE`.
     - Trigger credibility recalculation after successful settlement.