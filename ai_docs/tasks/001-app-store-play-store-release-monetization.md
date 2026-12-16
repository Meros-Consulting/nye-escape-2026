# 001: App Store & Google Play Store Release, Legal Compliance, and Monetization

## Goal
Prepare **NYE Escape 2026** (`nye-escape`) for commercial release on the **Apple App Store** and **Google Play Store**, covering business/legal prerequisites, store policy compliance, native packaging, and a "Host-Pays, Guests-Play-Free" monetization system.

> **Status:** Draft — awaiting approval before implementation.

---

## Phase 1: Business, Legal & IP Foundations (Non-Code / Policy)

- [ ] **1.1 Decide on Evergreen Branding**
  - [ ] Decide whether to keep `NYE Escape 2026` or rebrand to an evergreen name (e.g., *House Escape* / *RoomQuest*) for year-round sales.
  - [ ] Run basic trademark & domain availability checks in target markets; reserve matching App Store / Play Store app names and bundle IDs (`com.nyeescape.app` or updated ID).
- [ ] **1.2 Business Entity & Store Accounts**
  - [ ] Register/confirm business entity (e.g., LLC/Ltd) to limit personal liability and satisfy EU/UK Digital Services Act (DSA) trader verification without exposing personal home addresses.
  - [ ] Enroll in **Apple Developer Program** (\$99/yr) and **Google Play Console** (\$25 one-time).
  - [ ] Complete tax forms (W-8BEN / W-9, VAT/GST) and banking setup in App Store Connect and Google Play Console.
  - [ ] Apply for **Apple Small Business Program** and **Google Play 15% Service Fee Tier** (reduces store commission from 30% to 15% up to \$1M/yr).
- [ ] **1.3 IP & Third-Party Asset Audit**
  - [ ] Verify commercial distribution licenses for all `.mp4` story videos in `public/stories/` (`spy-cipher`, `time-rift`, `zombie-outbreak`, `velvet-vault`) and any audio/font assets.
  - [ ] Confirm compliance with Google Gemini API commercial terms for `/api/ai/generate-puzzles`, `/api/ai/nudge`, and `/api/ai/ar-scan` (`src/lib/gemini.ts`).
  - [ ] Prepare an Open Source Licenses notice for `package.json` dependencies (`next`, `react`, `three`, `jsqr`, `lucide-react`, `@supabase/supabase-js`, `@google/genai`, etc.).
- [ ] **1.4 Draft Legal Documents (Legal Review Recommended)**
  - [ ] Draft **Privacy Policy** covering:
    - Host email collection via Supabase Auth magic links (`src/app/api/admin/auth/magic-link/route.ts`).
    - Guest session/team names and leaderboard scores in Supabase Postgres.
    - Camera usage for local QR scanning (`QrScannerModal.tsx`), AR coaster scanning (`ArScannerModal.tsx`), and host room photo uploads (`src/app/api/admin/photos/route.ts` → Supabase Storage).
    - Third-party AI processing via Google Gemini API (`src/lib/gemini.ts`).
    - GDPR / UK GDPR / CCPA rights, retention periods, and data deletion contact.
  - [ ] Draft **Terms of Service (EULA)** including a physical-safety disclaimer (players moving around rooms with phones), User-Generated Content (UGC) responsibility for hosts, and AI-generated content disclaimers.

---

## Phase 2: In-App Legal & Store Compliance Features (Code)

- [x] **2.1 Public Legal & Support Pages**
  - [x] Add `src/app/privacy/page.tsx` (`/privacy`) with the Privacy Policy.
  - [x] Add `src/app/terms/page.tsx` (`/terms`) with the Terms of Service.
  - [x] Add `src/app/support/page.tsx` (`/support`) with contact/support info (required by App Store Connect).
  - [x] Add `src/app/account-deletion/page.tsx` (`/account-deletion`) explaining how to delete a Host account and data (required by Google Play's web deletion URL policy).
  - [x] Link `/privacy`, `/terms`, `/support`, and Open Source Licenses from the app footer / host settings.
- [x] **2.2 Host Account Deletion (Required by Apple 5.1.1(v) & Google Play)**
  - [x] Create `DELETE /api/admin/account` (or `POST /api/admin/account/delete`) using Supabase service role to:
    - Delete or anonymize the host's games, rooms, and uploaded files in Supabase Storage (`room_photos`).
    - Delete the user from Supabase Auth (`auth.admin.deleteUser`).
  - [x] Add a "Delete Account" button with confirmation modal in the Host Admin UI (`/admin`).
- [x] **2.3 UGC & AI Moderation Guardrails (Required by Apple 1.2 & Google Play AI Policy)**
  - [x] Add basic profanity/blocklist validation on guest team names and host-created game/puzzle text.
  - [x] Add a Host "Kick / Rename Team" control on the admin/leaderboard view (`TvLeaderboardClient.tsx`) and a "Report / Flag AI Content" option for AI-generated puzzles/nudges.
  - [x] Require hosts to accept `/terms` and `/privacy` during first-time sign-in (`/admin/login`).

---

## Phase 3: Native Packaging & Store Readiness (Code & Config)

- [x] **3.1 Unify Mobile Packaging on Capacitor (iOS + Android)**
  - [x] Evaluate replacing Android TWA (`packaging/android-twa/`) with **Capacitor Android** alongside `packaging/ios-capacitor/` so both platforms share native camera, haptics, share, and In-App Purchase plugins.
  - [x] Install `@capacitor/core`, `@capacitor/ios`, `@capacitor/android`, `@capacitor/haptics`, `@capacitor/share`, `@capacitor/status-bar`.
- [x] **3.2 Satisfy Apple Guideline 4.2 (Minimum Functionality)**
  - [x] Configure `packaging/ios-capacitor/capacitor.config.ts` so the app does not look like a thin remote-URL wrapper: bundle offline/Solo Demo assets and handle offline states gracefully.
  - [x] Wire native haptics (`@capacitor/haptics`) and native share sheet (`@capacitor/share`) for room invites/results.
  - [x] Add `NSCameraUsageDescription` (and `NSPhotoLibraryUsageDescription` if hosts pick room photos from gallery) to `ios/App/App/Info.plist`.
  - [x] Verify Android `CAMERA` permission and `targetSdkVersion` meet current Google Play requirements.
- [x] **3.3 Store Metadata & Privacy Declarations**
  - [x] Prepare App Store / Play Store screenshots, app icon assets, preview video, and descriptions.
  - [x] Complete Apple **App Privacy Nutrition Labels** (Email, User Content, Identifiers, Usage/Diagnostics if any).
  - [x] Complete Google Play **Data Safety Form** and **IARC Age Rating** questionnaire (target 12+ due to `zombie-outbreak` theme & UGC).

---

## Phase 4: Monetization Architecture & Billing (Code & Config)

- [x] **4.1 Define Entitlements & Pricing Tiers ("Host-Pays, Guests-Play-Free")**
  - [x] Keep **joining a game as a Guest 100% free** (no guest account, no ads).
  - [x] **Free Tier:** Solo/Demo mode + 1 starter room/party (e.g., *The Kitchen*, limited teams) for try-before-you-buy and App Store review testing.
  - [x] **One-Time IAPs (Primary):**
    - Story Pack unlocks (e.g., *Spy Cipher*, *Time Rift*, *Zombie Outbreak*, *Velvet Vault* at \$4.99–\$7.99).
    - Custom Escape Builder + Gemini AI Pack (unlimited custom rooms, photo uploads, TV leaderboard, AI puzzle/nudge credits at \$9.99).
  - [x] **Optional Subscription:** *Party Host Pro* (\$4.99/mo or \$29.99/yr) for all story packs, higher AI quotas, and co-host invites (`/api/admin/invites`).
- [x] **4.2 Database & Entitlement Gating (Supabase)**
  - [x] Add a Supabase migration (e.g., `007_entitlements.sql`) for `host_entitlements` (tracking `user_id`, `product_id`, `source` [`apple` | `google` | `promo`], `expires_at`, `ai_credits`).
  - [x] Enforce entitlement checks server-side in:
    - Game creation / story selection (`/api/admin/games`).
    - AI endpoints (`/api/ai/generate-puzzles`, `/api/ai/nudge`, `/api/ai/ar-scan`).
    - Room photo uploads (`/api/admin/photos`).
- [x] **4.3 Native In-App Purchase Integration**
  - [x] Configure IAP products & subscriptions in **App Store Connect** and **Google Play Console**.
  - [x] Integrate **RevenueCat** (`@revenuecat/purchases-capacitor`) in the Capacitor wrapper to handle StoreKit 2 (iOS) and Google Play Billing (Android).
  - [x] Add a secure **RevenueCat Webhook** endpoint (e.g., `src/app/api/webhooks/revenuecat/route.ts`) to sync purchases/renewals/refunds into Supabase `host_entitlements`.
  - [x] Build the Host Paywall / Storefront UI in `/admin` with **Restore Purchases** button (mandatory for Apple App Store).

---

## Phase 5: Testing & Store Submission

- [ ] **5.1 End-to-End & Sandbox Billing Testing**
  - [ ] Test free tier, IAP purchases, subscription renewals, and Restore Purchases using Apple Sandbox accounts and Google Play License Testing.
  - [ ] Test Host Account Deletion end-to-end (Auth + DB + Storage cleanup).
  - [ ] Test camera QR/AR scanning and offline Solo/Demo mode on physical iOS and Android devices.
- [ ] **5.2 Beta & Production Rollout**
  - [ ] Ship to **Apple TestFlight** and **Google Play Internal Testing**; run a real multi-phone party dry run.
  - [x] Provide a demo Host account + free Solo/Demo instructions in App Store Review Notes so reviewers can test all features without needing physical printed posters (`packaging/store-review-runbook.md`).
  - [ ] Submit for App Store Review and Google Play Production Review.
