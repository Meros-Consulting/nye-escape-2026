# Mobile App Store & Google Play Readiness Guide

This project uses a **unified Capacitor setup** (`capacitor.config.ts`) for both **iOS (App Store)** and **Android (Google Play)** so both platforms share native haptics, native share sheets, status bar styling, camera permissions, and In-App Purchase plugins.

---

## 1. Local Native Project Generation

```bash
# 1. Point Capacitor at your production HTTPS deployment
export CAPACITOR_SERVER_URL="https://nye-escape.netlify.app"

# 2. Initialize native platforms (run once per machine / commit ios/ & android/ when ready)
npx cap add ios
npx cap add android

# 3. Sync web assets & native plugins
npm run cap:sync

# 4. Open native IDEs
npm run cap:ios      # Opens Xcode
npm run cap:android  # Opens Android Studio
```

---

## 2. Required iOS `Info.plist` Entries (`ios/App/App/Info.plist`)

Add these keys inside `<dict>` before submitting to TestFlight / App Store:

```xml
<key>NSCameraUsageDescription</key>
<string>NYE Escape uses the camera to scan room doorway QR codes and AR coasters during gameplay.</string>
<key>NSPhotoLibraryUsageDescription</key>
<string>NYE Escape lets Hosts choose room photos from their photo library to generate custom puzzles.</string>
```

### Apple App Store Review Checklist
- **Guideline 4.2 (Minimum Functionality):** Native Taptic Engine haptics (`@capacitor/haptics`), native iOS Share Sheet (`@capacitor/share`), native Status Bar styling (`@capacitor/status-bar`), and bundled `public/offline.html` error fallback are wired via `src/lib/native-bridge.ts`.
- **Guideline 4.8 (Sign in with Apple):** Because `src/app/admin/login/page.tsx` offers **Continue with Google**, enable **Sign in with Apple** in Supabase Auth + Xcode Signing & Capabilities before App Store submission (or hide Google OAuth on iOS native builds if using Magic Link only).
- **Guideline 5.1.1(v) (Account Deletion):** Implemented in `/admin` (`DELETE /api/admin/account`) and documented at `/account-deletion`.
- **Guideline 1.2 (UGC):** Implemented via `src/lib/moderation.ts`, Host Rename/Remove team controls, and `POST /api/report`.

---

## 3. Required Android Manifest & Play Store Entries

In `android/app/src/main/AndroidManifest.xml`, ensure camera permission is declared:

```xml
<uses-permission android:name="android.permission.CAMERA" />
<uses-feature android:name="android.hardware.camera" android:required="false" />
```

- Set `targetSdkVersion` to **35+** (or Google Play's current annual minimum) in `android/variables.gradle`.
- For verified Android App Links (`https://<your-domain>/g/...`), host `public/.well-known/assetlinks.json` with the SHA-256 certificate fingerprint from **Google Play Console → App Integrity → App Signing**.

---

## 4. Store Privacy & Age Rating Declarations Worksheet

### Apple App Privacy Nutrition Labels (App Store Connect)
| Data Type | Collected? | Linked to Identity? | Purpose |
| :--- | :---: | :---: | :--- |
| **Email Address** (Host Auth) | Yes | Yes | App Functionality (Host Sign-In) |
| **Photos / Videos** (Host Room Photos) | Yes | Yes | App Functionality (Custom AI Puzzles) |
| **Other User Content** (Team Names, Puzzles) | Yes | No (Guests) / Yes (Hosts) | App Functionality |
| **Device ID / Session ID** | Yes | No | App Functionality (Team Rejoin) |
| **Tracking / Advertising Data** | **No** | **No** | Not collected |

### Google Play Data Safety Form
- **Data collected:** Email address (Hosts), Photos (optional Host room uploads), App activity / User-generated text (Team names & custom puzzles).
- **Data shared with third parties:** Supabase (infrastructure/auth/storage) and Google Gemini API (AI puzzle/nudge processing).
- **Encryption:** All data encrypted in transit (HTTPS/TLS).
- **Account deletion URL:** `https://<your-domain>/account-deletion` (plus in-app deletion in `/admin`).

### IARC Age Rating
- Target **12+ / Teen** (mild horror/zombie imagery in *Zombie Outbreak* + host/guest user-generated text).
