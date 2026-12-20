---
name: ndmu-low-end-optimization
description: Optimizes the NDMU Closed-Loop Student Marketplace for budget smartphones (2 GB RAM, Android 8.0+, iOS 14.0+, 720x1280 screens) and variable 3G/4G/Wi-Fi connections. Use when building mobile feeds, image uploads, search inputs, API payloads, or offline caching.
---

# Instructions

1. Memory & Rendering Budget (2 GB RAM Target)
   - Use virtualized lists (`FlatList` with `windowSize={5}`, `maxToRenderPerBatch={8}`, `removeClippedSubviews={true}`, or `@shopify/flash-list`) for all catalog feeds and chat histories.
   - Never render long arrays with `.map()` inside a `ScrollView`.
   - Avoid heavy shadow layers, real-time blur effects, or simultaneous looping animations that cause frame drops on budget mobile GPUs.
   - Design all mobile layouts to fit cleanly at `720 x 1280` without horizontal overflow or clipped buttons.

2. Media & Payload Compression
   - Compress and resize listing photos client-side before upload (max width `1080px`, JPEG quality `0.7`) using `expo-image-manipulator`, and serve optimized URLs via Cloudinary CDN.
   - Never return `listings.embedding_vector` (`VECTOR(768)`) in any REST or search JSON response.
   - Project only display fields (`listing_id`, `title`, `price`, `condition_tag`, `image_url`, `seller_id`, `credibility_score`).
   - Use cursor-based or limit/offset pagination (`limit=20`) on catalog, search, and chat message endpoints.

3. Network & Free-Tier Quota Protection
   - Debounce semantic search input (`450ms`) so typing does not fire redundant Gemini API embedding requests on slow 3G/4G connections or exhaust free-tier rate limits.
   - Cache recently viewed listings locally via `AsyncStorage` for lightweight offline read-only viewing when connectivity drops, while disabling live mutations until reconnected.