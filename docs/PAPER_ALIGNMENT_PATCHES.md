# NDMU Mart-rista — Manuscript & Figure Alignment Patches

Use these exact copy-paste replacements to bring `CHANGES STAGE_ Closed-Loop Peer-to-Peer Marketplace for Student Course Materials (1).docx` into **100% alignment** with the live deployed **Mart-rista** system and the updated `.drawio` figures.

---

## 1. Critical `.docx` Text Replacements (Removing Leftover OpenAI / Supabase / 1536 Mentions)

### Fix A — Figure 10 / 11 Description (`L333` — Catalog & AI Search)
**Replace with:**
> **Catalog & AI Search:** Enables catalog browsing across NDMU’s five academic colleges (CEAC, CAS, CBGA, CED, CHS) with Seller Star Rating and condition filters, and executes semantic vector search using Google Gemini embeddings (`gemini-embedding-001`, 768 dimensions) and Neon Serverless PostgreSQL (`pgvector` HNSW cosine similarity with a 40% minimum relevance threshold).

### Fix B — Figure 11 Description (`L339` — Features and Functionalities)
**Replace with:**
> **Features and Functionalities:** Facilitates departmental catalog browsing organized across NDMU’s five academic colleges (CEAC, CAS, CBGA, CED, CHS), executes AI semantic vector queries using Google Gemini 768-D embeddings and Neon Serverless PostgreSQL (`pgvector`) cosine similarity matching, supports multi-image listings (up to 4 photos hosted on Cloudinary), stock-based quantity tracking, listing-bound Socket.io chat with automated contact screening, and zero-commission on-campus meetup settlement via Cash on Meetup or in-app Seller QR Ph display.

### Fix C — Figure 15 Description (`L365` — Entity Relationship Diagram)
**Replace with:**
> **Figure 15** shows the entity relationship diagram of the developed NDMU closed-loop student marketplace database. The diagram models the logical relational architecture deployed on **Neon Serverless PostgreSQL (v15+)**, detailing primary keys (PK), foreign key (FK) constraints, attributes, and cardinalities across the core marketplace entities (`users`, `colleges`, `courses`, `listings`, `chat_rooms`, `messages`, `transactions`, `ratings_reviews`, and `admin_audit_logs`), supplemented in production by `auth_otps` and `user_blocks` for hashed OTP verification and peer-blocking controls.

### Fix D — Figure 16 Description (`L368` — **Fixes Copy-Paste Bug!**)
*(Currently duplicates the Figure 17 Data Schema text — replace completely with this UML Class Diagram description:)*
> **Figure 16** presents the UML Class Diagram of the NDMU closed-loop student marketplace, illustrating the object-oriented domain model and service boundaries across `User` (inherited by `StudentUser` and `AdminModerator`), `ProductListing`, `ChatRoom`, `Message`, `Transaction` (including `renderSellerQRPh()`), and the `CredibilityEngine` AI service powered by Google Gemini (`gemini-3.5-flash-lite` and `gemini-embedding-001`).

### Fix E — Figure 17 Description (`L371` — Data Schema of the Developed Platform)
**Replace with:**
> **Figure 17** displays the physical data schema diagram of the developed NDMU closed-loop student marketplace deployed on **Neon Serverless PostgreSQL (v15+)** with the **`pgvector`** extension enabled. The diagram details SQL data types, UUID v4 primary keys (`gen_random_uuid()`), foreign key referential constraints, Row-Level Security (RLS) enforcement, Cloudinary CDN media references (`image_url` / `image_urls`, max 4 images), `VECTOR(768)` HNSW cosine indexing (`vector_cosine_ops`), and exact production column names (`room_id`, `content`, `rating_id`, `score`, `action_type`).

---

## 2. Optional Scope / Deployment Updates (Recommended for Chapter 3 Defense)

- **Cloud Deployment Stack (Chapter 3):** Note that the production prototype is hosted on **Render** (`mart-rista-backend` Node/Express + Socket.io and `mart-rista-ai` Python FastAPI), **Vercel** (`admin-web` React/Vite OSAS portal), **Neon Serverless PostgreSQL** (`pgvector`), **Cloudinary CDN**, **Google Gemini API**, and distributed as a standalone Android `.apk` via **Expo EAS Build**.
- **OTP Email Delivery (`L197`):** Add that in addition to SMTP (`smtp.gmail.com:587`), the backend supports **HTTPS transactional email delivery (Google Apps Script Webhook / Brevo API over port 443)** for cloud environments that restrict outbound SMTP ports, plus **student password sign-in** and **OSAS manual verification fallback**.
- **Department-Bound Taxonomy (`L204`, `L220`):** Note that listings are categorized primarily by **NDMU College Departments (`CEAC`, `CAS`, `CBGA`, `CED`, `CHS`)** with optional custom subject tags (while preserving the underlying `courses` registry in Neon DB for future departmental expansion).
- **Food / Perishables (`L212`):** Either keep *"with the exception of food and other perishables"* and exclude food items during live defense demos, or revise to *"with the exception of unsafe or unsealed perishable goods"*.

---

## 3. Re-Exporting Updated `.drawio` Figures to `.png`

The `.drawio` source files in `C:\Users\WINDOWS\Downloads\RESEARCH FIGURE COMPILED\diagrams\output` have been synced with the live system:
- `figure-14-system-architecture.drawio`
- `figure-15-erd.drawio`
- `figure-17-data-schema.drawio`

To refresh their `.png` images for Word, open each `.drawio` file in **draw.io** (desktop or [app.diagrams.net](https://app.diagrams.net)) → **File → Export as → PNG** and replace the corresponding image in your `.docx`.

---

## 4. Official NDMU Campus Meetup Locations (Replace Old 3 Presets Across `.docx`)

All legacy generic zones (`Library Lobby`, `Main Gate Guardhouse`, `Student Center` / `Student Centre`) have been **removed** from the live system, Neon database, and `.drawio` figures (`figure-07`, `figure-11`, `figure-17`).

**Official NDMU Campus Meetup Locations (10 Presets + Custom On-Campus):**
- **Gates:** `Main Gate - Alunan Ave`, `Doherty Gate - Alunan Ave`, `Pantua Gate - Pantua`, `Sukayan Gate`
- **Canteens:** `CBGA Canteen`, `Creegan Canteen`, `Main Canteen`
- **Halls & Gym:** `SMC Hall`, `BRC Hall`, `Gymnasium`
- **Custom:** `Custom (Strictly On-Campus NDMU Only)`

### Exact `.docx` Locations to Update (10 Spots)
Use **Ctrl+H (Find & Replace)** in Word or update these specific paragraphs:
- **`L115`, `L132`, `L151`, `L229`, `L312`, `L323`, `L341`, `L357`** — Replace any mention of `(Library Lobby, Main Gate Guardhouse, Student Center)` or `(NDMU Library Lobby and Main Gate Guardhouse)` with:
  > **official NDMU campus locations (Main Gate - Alunan Ave, Doherty Gate - Alunan Ave, Pantua Gate - Pantua, Sukayan Gate, CBGA Canteen, Creegan Canteen, Main Canteen, SMC Hall, BRC Hall, Gymnasium, or a custom on-campus location strictly within NDMU premises)**
- **`L201` (Scope of the Study — Meetup Locations)** — Replace with:
  > Other safe trading methods have been implemented by confining physical item handoffs strictly to official Notre Dame of Marbel University campus locations: Main Gate - Alunan Ave, Doherty Gate - Alunan Ave, Pantua Gate - Pantua, Sukayan Gate, CBGA Canteen, Creegan Canteen, Main Canteen, SMC Hall, BRC Hall, Gymnasium, or a user-specified custom location strictly limited to NDMU campus premises.
- **`L624` (Table 7 — Transactions Data Dictionary `meetup_zone` row)** — Change `VARCHAR(100)` / `NDMU preset (Library Lobby and Main Gate Guardhouse)` to:
  > `VARCHAR(120)` — Official NDMU campus meetup preset (Alunan/Pantua Gates, CBGA/Creegan/Main Canteens, SMC/BRC Halls, Gymnasium) or custom on-campus location.
