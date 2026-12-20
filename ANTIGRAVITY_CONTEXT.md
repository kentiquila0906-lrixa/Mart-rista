# NDMU Closed-Loop Peer-to-Peer Marketplace (Mart-rista) — Antigravity Context

## Technology Stack
- **Database:** Neon Serverless PostgreSQL (`pgvector`, `VECTOR(768)`)
- **Media Storage:** Cloudinary
- **AI / ML:** Google Gemini API (`google-genai`, 768-dim embeddings + Gemini Flash anomaly screening)
- **Backend API Gateway:** Node.js / Express + Socket.io
- **AI Microservice:** Python 3.11+ / FastAPI
- **Student Mobile App:** React Native / Expo (SDK v50+, TypeScript)
- **Web Administration Portal:** React.js / Vite

## Process-First Incremental Phasing (Phases 0 to 7)
Develop strictly one phase at a time. Do not jump ahead or implement code belonging to future phases until the current phase is completed and reviewed.

- **Phase 0:** Directory layout & `.env` setup *(Current)*
- **Phase 1:** Neon PostgreSQL + `pgvector` schema & NDMU seed data
- **Phase 2:** FastAPI AI Semantic Search (`VECTOR(768)`), Anomaly Screening & Credibility Engine
- **Phase 3:** Node/Express + Socket.io Core Marketplace API & Listing-Bound Chat (with `x-dev-user-id` stub)
- **Phase 4:** Student Mobile App Core Trading Flow (Expo, NDMU Green/Gold UI, 2 GB RAM optimization)
- **Phase 5:** Web Administration Portal (React + Vite)
- **Phase 6:** Closed-Loop `@ndmu.edu.ph` OTP Auth, JWT/RBAC & Neon RLS Lock-In
- **Phase 7:** Low-End Device Profiling & Chapter 3 Evaluation Prep

## Mandatory Agent Workflow Rules
1. **Skill-First Execution:** Before starting every phase, read the relevant `SKILL.md` files in `/.agent/skills/`.
2. **Quality Gate:** At the end of every phase, run `ndmu-code-reviewer` as a quality gate before proceeding to the next phase.
