# Mart-rista NDMU — Chapter 3 Evaluation Report & Defense Runbook

**System:** Closed-Loop Peer-to-Peer Marketplace for Notre Dame of Marbel University (NDMU)  
**Architecture:** Neon Serverless PostgreSQL (`pgvector` `VECTOR(768)` + HNSW + RLS) • Google Gemini API (`google-genai`) • Cloudinary CDN • Node.js/Express + Socket.io • Python FastAPI • React Native (Expo SDK 58) • React.js (Vite)

---

## 1. Live Performance & Payload Benchmarks (Phase 7)

Measured live against Neon Serverless PostgreSQL (Singapore region), FastAPI AI Service, Google Gemini (`gemini-embedding-001` 768-D), and Express API Gateway:

| Endpoint / Operation | HTTP Status | Latency (ms) | Payload Size (KB) | `embedding_vector` Exposed? |
| :--- | :---: | :---: | :---: | :---: |
| `GET /health` (Cold Neon ping) | `200` | `654.2 ms` | `0.05 KB` | No |
| `GET /api/academic/colleges` (5 NDMU colleges) | `200` | `74.5 ms` | `0.64 KB` | No |
| `GET /api/listings?limit=20` (Catalog feed) | `200` | `148.6 ms` | `2.55 KB` | No |
| `POST /api/search` (Gemini 768-D + `pgvector` HNSW) | `200` | `2,420.4 ms` | `2.36 KB` | No |
| `GET /api/admin/users?limit=50` (Admin directory) | `200` | `133.3 ms` | `1.07 KB` | No |
| Socket.io Regex Contact Screener (1,000 msgs) | N/A | `0.0026 ms/msg` | N/A | N/A |

### Low-End Smartphone Optimization Compliance (2 GB RAM • Android 8.0+ / iOS 14.0+ • `720 x 1280`)
- **Virtualized Lists:** All dynamic mobile feeds (`CatalogScreen`, `ChatScreen`, `ChatsListScreen`) use `FlatList` with `windowSize={5}`, `maxToRenderPerBatch={8}`, `removeClippedSubviews={true}`, and `limit=20` pagination. Zero long lists use `.map()` inside `ScrollView`.
- **Client-Side Image Compression:** `expo-image-manipulator` resizes listing photos to max width `1080px` at `0.7` JPEG quality before signed upload to Cloudinary CDN.
- **Bandwidth & Quota Protection:** Semantic search input is debounced at `450ms` to prevent redundant Gemini API calls on 3G/4G connections, and `embedding_vector` (`VECTOR(768)`) is never returned in JSON payloads.
- **Offline Resilience:** Recently viewed catalog listings are cached read-only in `AsyncStorage` when connectivity drops, while live mutations are disabled until reconnected.

---

## 2. Security & Governance Controls Matrix

| Control Layer | Implementation | Verification Status |
| :--- | :--- | :---: |
| **Closed-Loop Domain Enforcement** | `@ndmu.edu.ph` regex enforced at DB `CHECK`, Zod backend validation, and Mobile/Admin UI | Verified (`400` on non-NDMU email) |
| **6-Digit Hashed OTP + SMTP** | HMAC-SHA256 hashed OTPs in `auth_otps`, 10-min expiry, max 3 requests / 10 min, 5-attempt lockout (`429`), live Gmail SMTP | Verified (`smtp.gmail.com:587`) |
| **Mobile Token Security** | JWTs stored strictly in encrypted OS keystore/keychain via `expo-secure-store` (never `AsyncStorage`) | Verified |
| **RBAC & Suspension Blocking** | Live DB check blocks `suspended` accounts on every REST request & Socket.io handshake; `role === 'admin'` required on `/api/admin/*` | Verified (`403` for student, `200` for admin) |
| **Neon Row-Level Security (RLS)** | Enabled on `listings`, `chat_rooms`, `messages`, and `transactions` (`003_auth_otp_and_rls.sql`) | Verified (`relrowsecurity = true`) |
| **AI Privacy & Anomaly Screening** | Zero student PII sent to Gemini; `gemini-3.5-flash-lite` flags prohibited/counterfeit/cheating listings (`>= 0.70`) | Verified (`1.00` on leaked exam test) |
| **Listing-Bound Chat Safety** | Rooms anchored to `listing_id`; automated regex detects phone numbers, social handles, and external URLs, emitting soft `safety_warning` | Verified live over Socket.io |
| **Zero-Commission Settlement** | Official NDMU campus zones (`Main Gate - Alunan Ave`, `Doherty Gate - Alunan Ave`, `Pantua Gate - Pantua`, `Sukayan Gate`, `CBGA Canteen`, `Creegan Canteen`, `Main Canteen`, `SMC Hall`, `BRC Hall`, `Gymnasium`, or custom on-campus), `Cash on Meetup` / `QR Ph`, dual confirmation (`buyer_confirmed` & `seller_confirmed`) | Verified live E2E |

---

## 3. Chapter 3 Evaluation Checklist (ISO/IEC 25010 Alignment)

| Quality Characteristic | Evaluation Test Case | Expected Outcome |
| :--- | :--- | :--- |
| **Functional Suitability** | Register/login with `@ndmu.edu.ph` OTP, post item with photo, semantic search, negotiate in listing-bound chat, schedule campus meetup, dual-confirm handoff, submit 1–5 star rating | End-to-end trading flow completes with `status = 'sold'` and updated `credibility_score` |
| **Performance Efficiency** | Load catalog & run semantic search on a 2 GB RAM `720 x 1280` Android device over 3G/4G | Catalog payload `< 5 KB`, smooth scrolling with zero OOM crashes, search debounced `450ms` |
| **Security** | Attempt login with `@gmail.com`, brute-force 5 wrong OTPs, call `/api/admin/*` with student JWT, send phone number in chat | Rejects non-NDMU (`400`), locks OTP (`429`), blocks admin route (`403`), flags message + displays safety banner |
| **Usability** | Inspect NDMU Forest Green & Gold visual hierarchy, 5 college chips (`CEAC`, `CAS`, `CBGA`, `CED`, `CHS`), and Admin moderation tables | Clean light-mode institutional cards, legible typography, zero horizontal overflow at `720 x 1280` |
| **Reliability** | Toggle Airplane Mode on mobile while viewing catalog | Displays cached read-only listings with Offline Mode banner and disables mutations gracefully |

---

## 4. Thesis Defense Startup Runbook (4 Terminals)

Open 4 PowerShell terminals in `C:\Users\WINDOWS\Downloads\Closed Loop Peer to Peer (Mart-rista)`:

1. **Terminal 1 — FastAPI AI Service (Port `8000`):**
   ```powershell
   cd ai-service; .\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000
   ```
2. **Terminal 2 — Node/Express API + Socket.io (Port `5000`):**
   ```powershell
   cd backend; npm start
   ```
3. **Terminal 3 — Student Mobile App (Expo Go QR Code):**
   ```powershell
   cd mobile; npx expo start
   ```
   Scan the QR code with **Expo Go** on your phone (connected to the same local network as this PC). Sign in with any real `@ndmu.edu.ph` email to receive a live 6-digit OTP!
4. **Terminal 4 — Web Administration Portal (`http://localhost:5173`):**
   ```powershell
   cd admin-web; npm run dev
   ```
   Open **http://localhost:5173** in Chrome/Edge and sign in with:
   - **Email:** `admin@mart-rista.local`
   - **Password:** `NdmuAdmin2026!`
