---
name: ndmu-mobile-app-expo
description: Builds the Student Mobile App in React Native + Expo SDK v50+ (TypeScript) for catalog browsing, semantic search, compressed Cloudinary photo uploads, listing-bound Socket.io chat, and campus meetup settlement. Use when working inside /mobile.
---

# Instructions

1. Incremental Auth & Dev Switcher
   - Phase 4:
     - Include a clean temporary Dev User Switcher pill at the top to toggle `x-dev-user-id` between the seeded Buyer and Seller accounts.
   - Phase 6:
     - Remove the Dev User Switcher.
     - Implement `@ndmu.edu.ph` OTP onboarding/login screens.
     - Store JWTs strictly in `expo-secure-store`. Never store JWTs in plain `AsyncStorage`.

2. Core Trading Screens
   - Catalog & Semantic Search:
     - Display NDMU's 5 college filter chips (`CEAC`, `CAS`, `CBGA`, `CED`, `CHS`).
     - Display course-code tags.
     - Include a debounced (`450ms`) natural language search bar.
   - Create Listing:
     - Compress photos client-side with `expo-image-manipulator` (max width `1080px`, JPEG quality `0.7`) before uploading to Cloudinary.
     - Submit the returned `image_url` to `/listings`.
   - Listing-Bound Chat & Meetup:
     - Connect to Socket.io per `listing_id`.
     - Render soft safety warning banners on `safety_flagged` messages.
     - Provide NDMU meetup zone presets (`Library Lobby`, `Main Gate Guardhouse`, `Student Center`).
     - Support `Cash on Meetup` / `QR Ph` display.
     - Provide dual confirmation and peer rating buttons.

3. Device & Style Compliance
   - Follow `ndmu-ui-style-guide` (NDMU Forest Green & Gold).
   - Follow `ndmu-low-end-optimization` (`FlatList`/`FlashList`, `720x1280` layout, `AsyncStorage` read-only cache).