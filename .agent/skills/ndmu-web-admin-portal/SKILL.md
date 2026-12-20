---
name: ndmu-web-admin-portal
description: Develops the React.js and Vite desktop Web Administration Portal for NDMU moderators. Use when building admin authentication, AI-flagged listing queues, abuse report resolution, user suspension controls, audit log viewers, or NDMU college/course registry management.
---

# Instructions

1. Tech Stack & Access Control:
   - Use React.js with Vite targeting desktop Chromium-based browsers.
   - Authenticate moderators via role-based JWT login.
   - Protect all admin routes against non-admin tokens.

2. Admin Governance Modules:
   - AI Anomaly & Report Queue:
     - Display listings flagged by the FastAPI anomaly detector alongside their ML confidence scores.
     - Display user-submitted abuse reports and `safety_flagged` chat excerpts.

   - User Governance:
     - Provide actions to warn or suspend accounts (`account_status`).
     - Allow moderators to remove violating listings.
     - Allow moderators to trigger credibility score recalculation.
     - Every action must write an entry to `admin_audit_logs`.

   - Academic Registry:
     - Provide CRUD tables to manage NDMU's five colleges (`CEAC`, `CAS`, `CBGA`, `CED`, `CHS`).
     - Manage their official departmental `courses` (`course_code`, `course_title`).

   - Audit Logs:
     - Provide a searchable, read-only table of platform transactions and moderator actions for institutional accountability.