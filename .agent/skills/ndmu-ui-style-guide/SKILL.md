---
name: ndmu-ui-style-guide
description: Enforces the official Notre Dame of Marbel University (NDMU) visual identity, Gold and Green color palette, typography, and institutional card-based layout across the Student Mobile App (React Native/Expo) and Web Administration Portal (React.js/Vite). Use whenever styling UI components, themes, navigation bars, badges, or screens.
---

# Instructions

1. Official NDMU Color System:
   - Primary (NDMU Green):
     - Use deep Marist/forest green as the primary brand color for headers, primary CTAs, active navigation tabs, and verified `@ndmu.edu.ph` student status badges.
   - Accent (NDMU Gold):
     - Use warm academic gold for star ratings, dynamic credibility score badges, meetup zone tags, and subtle highlight borders.
   - Surfaces & Neutrals:
     - Default to a clean light theme with crisp white cards on soft off-white/light-gray backgrounds.
     - Use dark slate/charcoal body text and subtle gray borders.
     - Reserve red/amber strictly for `safety_flagged` chat warnings, AI anomaly alerts, and account suspension actions.

2. Layout & Component Patterns:
   - Academic-First Navigation:
     - Mirror the structured academic hierarchy of `ndmu.edu.ph` by placing NDMU's five college filters (`CEAC`, `CAS`, `CBGA`, `CED`, `CHS`) and course-code tags prominently at the top of catalog and registry views.
   - Card-Based Hierarchy:
     - Render product listings, admin moderation queues, and dashboard metrics as clean, spacious cards with rounded corners, subtle elevation, and clear metadata rows.
     - Include course code, condition tag, price in PHP, and seller credibility score.
   - Institutional Trust Indicators:
     - Style `@ndmu.edu.ph` verification badges, NDMU meetup zone chips (`Library Lobby`, `Main Gate Guardhouse`, `Student Center`), and QR Ph payment modals with clean, official-looking iconography.
     - Avoid flashy commercial e-commerce clutter.

3. Typography & Readability:
   - Use a clean modern sans-serif font stack (system default / Inter / Roboto).
   - Maintain a strong typography hierarchy:
     - Bold section titles.
     - Medium-weight card headers.
     - Legible muted-gray secondary labels.
   - Maintain generous padding and whitespace so both mobile screens and desktop admin tables remain uncluttered and easy to scan.