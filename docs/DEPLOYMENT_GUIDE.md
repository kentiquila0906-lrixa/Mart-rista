# NDMU Mart-rista Cloud Deployment & Android APK Guide

This guide moves **Mart-rista** off `localhost` onto live HTTPS/WSS cloud hosting and builds a standalone downloadable **Android `.apk`** via Expo EAS Build.

> **Already Cloud-Hosted:** Your **Neon PostgreSQL (`pgvector`)** database, **Cloudinary** image CDN, **Google Gemini API**, and **Gmail SMTP** are already live in the cloud. You only need to host the 2 API services, the Admin Web Portal, and build the Android APK.

---

## Architecture Overview

| Service | Folder | Hosting Platform | Cost Tier |
| :--- | :--- | :--- | :--- |
| FastAPI AI Semantic Engine | `/ai-service` | **Render** (Web Service) | Free |
| Express API + Socket.io Chat | `/backend` | **Render** (Web Service) | Free |
| OSAS Web Administration Portal | `/admin-web` | **Vercel** (Static SPA) | Free |
| Student Mobile App (`.apk`) | `/mobile` | **Expo EAS Build** | Free |

---

## Step 1 — Deploy AI Service & Backend on Render

1. Go to [https://dashboard.render.com](https://dashboard.render.com) and sign in with GitHub.
2. Click **New +** → **Blueprint**.
3. Connect your repository: `kentiquila0906-lrixa/Mart-rista`.
4. Render will automatically detect `render.yaml` and create two services:
   - **`mart-rista-ai`** (Python FastAPI)
   - **`mart-rista-backend`** (Node.js Express + Socket.io)
5. Fill in the environment variables prompted by Render (copy the exact values from your local `ai-service/.env` and `backend/.env`):

### `mart-rista-ai` Environment Variables
| Key | Value |
| :--- | :--- |
| `PYTHON_VERSION` | `3.11.11` *(pre-filled by `render.yaml`)* |
| `DATABASE_URL` | Your Neon PostgreSQL connection string |
| `GEMINI_API_KEY` | Your Google AI Studio Gemini API key |

### `mart-rista-backend` Environment Variables
| Key | Value |
| :--- | :--- |
| `NODE_ENV` | `production` *(pre-filled)* |
| `DATABASE_URL` | Your Neon PostgreSQL connection string |
| `AI_SERVICE_URL` | Paste the live `mart-rista-ai` URL once created (e.g. `https://mart-rista-ai.onrender.com`) |
| `CLOUDINARY_CLOUD_NAME` | From `backend/.env` |
| `CLOUDINARY_API_KEY` | From `backend/.env` |
| `CLOUDINARY_API_SECRET` | From `backend/.env` |
| `JWT_SECRET` | Your 64-char secret from `backend/.env` |
| `SMTP_HOST` | `smtp.gmail.com` *(pre-filled)* |
| `SMTP_PORT` | `587` *(pre-filled)* |
| `SMTP_USER` | Your Gmail address from `backend/.env` |
| `SMTP_PASS` | Your 16-char Google App Password from `backend/.env` |
| `CORS_ORIGINS` | Leave blank for now; set to your Vercel URL in Step 2 |

6. Verify both health endpoints in your browser:
   - `https://<your-ai-service>.onrender.com/health` → `{"status":"ok",...}`
   - `https://<your-backend>.onrender.com/health` → `{"status":"ok","service":"ndmu-mart-rista-backend"}`

> **Important:** Make sure `AI_SERVICE_URL` in `mart-rista-backend` matches the exact live `https://...onrender.com` URL of `mart-rista-ai` (no trailing slash).

---

## Step 2 — Deploy Admin Web Portal on Vercel

1. Go to [https://vercel.com/new](https://vercel.com/new) and sign in with GitHub.
2. Import `kentiquila0906-lrixa/Mart-rista`.
3. Configure the project:
   - **Framework Preset:** `Vite`
   - **Root Directory:** Click **Edit** and select `admin-web`
4. Add one **Environment Variable**:
   - **Key:** `VITE_API_URL`
   - **Value:** Your live Render backend URL (e.g. `https://mart-rista-backend.onrender.com` — no trailing slash)
5. Click **Deploy**.
6. Once deployed, copy your Vercel URL (e.g. `https://mart-rista-admin.vercel.app`) and paste it into `CORS_ORIGINS` on your **`mart-rista-backend`** service in Render, then save (Render will auto-redeploy).
7. Open your Vercel Admin Portal URL and sign in with:
   - **Email:** `admin@mart-rista.local`
   - **Password:** `NdmuAdmin2026!`

---

## Step 3 — Build the Downloadable Android `.apk` (Expo EAS Build)

Before building, confirm that the `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_SOCKET_URL` in `mobile/eas.json` (`preview` profile) match your **exact** live Render backend URL (e.g. `https://mart-rista-backend.onrender.com`). If Render assigned a slightly different URL (like `mart-rista-backend-xxxx.onrender.com`), update both lines in `mobile/eas.json` first.

Then run these commands in PowerShell from the project root:

```powershell
cd mobile
npx eas-cli login
npx eas-cli build -p android --profile preview
```

1. When asked *"Would you like to automatically create an EAS project for ...?"*, press **Y**.
2. When asked *"Generate a new Android Keystore?"*, press **Y**.
3. Wait ~5–10 minutes while Expo builds your APK in the cloud.
4. When finished, EAS prints a **download link and QR code** for the `.apk` file!
5. Share that link or QR code with any Android phone (Android 8.0+) — students can download and install **Mart-rista NDMU** directly without Expo Go or local Wi-Fi.

---

## Thesis Defense / Demo Tip (Render Free Tier Cold Start)

Render's free tier puts web services to sleep after **15 minutes of inactivity** (~30–50 seconds to wake up on the first request).

**5 minutes before your presentation or testing**, simply open both health URLs in your browser to wake both servers up:
- `https://<your-ai-service>.onrender.com/health`
- `https://<your-backend>.onrender.com/health`
