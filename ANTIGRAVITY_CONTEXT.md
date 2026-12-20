# NDMU Closed-Loop Peer-to-Peer Marketplace (Mart-rista) — Antigravity Context

## Technology Stack
- **Database:** Neon Serverless PostgreSQL (`pgvector`, `VECTOR(768)`, HNSW, Row-Level Security)
- **Media Storage:** Cloudinary (signed uploads + `1080px` / `0.7` JPEG client-side compression)
- **AI / ML:** Google Gemini API (`google-genai`, `gemini-embedding-001` 768-dim embeddings + `gemini-3.5-flash-lite` anomaly screening)
- **Backend API Gateway:** Node.js / Express + Socket.io
- **AI Microservice:** Python 3.11+ / FastAPI
- **Student Mobile App:** React Native / Expo (SDK 58, TypeScript, `expo-secure-store`)
- **Web Administration Portal:** React.js / Vite (TypeScript)

## Process-First Incremental Phasing (Phases 0 to 7 — Complete)
- **Phase 0:** Directory layout, skills, `.env` setup & GitHub link — *Done*
- **Phase 1:** Neon PostgreSQL + `pgvector` schema & NDMU seed data — *Done*
- **Phase 2:** FastAPI AI Semantic Search (`VECTOR(768)`), Anomaly Screening & Credibility Engine — *Done*
- **Phase 3:** Node/Express + Socket.io Core Marketplace API & Listing-Bound Chat — *Done*
- **Phase 4:** Student Mobile App Core Trading Flow (Expo, NDMU Green/Gold UI, 2 GB RAM optimization) — *Done*
- **Phase 5:** Web Administration Portal (React + Vite) — *Done*
- **Phase 6:** Closed-Loop `@ndmu.edu.ph` OTP Auth, JWT/RBAC, `expo-secure-store`, Neon RLS & Admin Credentials — *Done*
- **Phase 7:** Low-End Device Profiling & Chapter 3 Evaluation Prep (`docs/EVALUATION_AND_RUNBOOK.md`) — *Done*

## Mandatory Agent Workflow Rules
1. **Skill-First Execution:** Before starting any phase or feature, read the relevant `SKILL.md` files in `/.agent/skills/`.
2. **Quality Gate:** At the end of every phase, run `ndmu-code-reviewer` as a quality gate before proceeding.
