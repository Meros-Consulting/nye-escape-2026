# App Store & Google Play Review Notes & Sandbox QA Runbook

Use this runbook before submitting **NYE Escape 2026** (`com.nyeescape.app`) to **Apple TestFlight / App Store Review** and **Google Play Internal Testing / Production**.

---

## 1. Pre-Submission Infrastructure Checklist

1. **Apply Supabase Migrations (in order):**
   - `supabase/migrations/007_room_build_and_billing.sql`
   - `supabase/migrations/009_native_iap_entitlements.sql`
2. **Set Production Environment Variables (Netlify / Server):**
   - `NEXT_PUBLIC_SUPPORT_EMAIL` — your real monitored support email.
   - `NEXT_PUBLIC_LEGAL_ENTITY` — your registered company / trader name.
   - `NEXT_PUBLIC_REVENUECAT_IOS_KEY` — RevenueCat Apple public SDK key.
   - `NEXT_PUBLIC_REVENUECAT_ANDROID_KEY` — RevenueCat Google Play public SDK key.
   - `REVENUECAT_WEBHOOK_SECRET` — Bearer secret configured in RevenueCat Dashboard → Integrations → Webhooks (`POST https://<your-domain>/api/webhooks/revenuecat`).
3. **Configure Store Products (matching `src/lib/entitlements.ts`):**
   - `com.nyeescape.app.event_pass` — One-time non-consumable / consumable Event Pass (\$9.99).
   - `com.nyeescape.app.host_pro_annual` — Auto-renewing annual subscription (\$29.99/yr), attached to RevenueCat entitlement `host_pro`.
4. **Verify Public Legal URLs return HTTP 200 without login:**
   - `https://<your-domain>/privacy`
   - `https://<your-domain>/terms`
   - `https://<your-domain>/support`
   - `https://<your-domain>/account-deletion`
   - `https://<your-domain>/licenses`

---

## 2. Copy-Paste App Store / Google Play Review Notes

> **Guest Gameplay (No Account or Physical Posters Needed):**
> 1. Launch the app and enter the demo escape code **`DEMO26`** (or tap **Join** in Solo/Demo mode).
> 2. Pick any nickname and choose a story arc (e.g., *Spy Cipher* or *The Kitchen* starter room).
> 3. Doorway QR codes are optional — tap **"Enter Room Code Manually"** on any room gate to unlock rooms without needing physical printed posters or a camera.
> 4. Guests never create accounts and never pay to join a host's game.
>
> **Host Console, In-App Purchases & Account Deletion:**
> 1. Tap **"Hosting an escape? Open Host Console"** on the home screen.
> 2. Sign in with the reviewer Host account provided in App Store Connect / Play Console credentials (accepting the Terms & Privacy checkbox).
> 3. Inside **Build Escape → Step 5 (Approve & Unlock)**, you can test both the **Single Event Pass** (`com.nyeescape.app.event_pass`) and **Party Host Pro** (`com.nyeescape.app.host_pro_annual`) via StoreKit / Play Billing Sandbox, as well as the **Restore Purchases** button.
> 4. To test in-app **Account Deletion** (Guideline 5.1.1(v)), scroll to **Account Settings → Delete Account** in `/admin` and confirm with the signed-in email address.
> 5. To test **AI Content Reporting**, open the **Hints & Guidance** drawer during a puzzle, request an AI Smart Nudge, and tap **"Report AI hint"**.

---

## 3. Sandbox Billing & Physical Device QA Checklist

### iOS (Xcode + TestFlight + Sandbox Tester)
- [ ] Run `CAPACITOR_SERVER_URL=https://<your-domain> npm run cap:sync && npm run cap:ios`.
- [ ] Confirm `NSCameraUsageDescription` and `NSPhotoLibraryUsageDescription` are present in `ios/App/App/Info.plist`.
- [ ] Confirm **Sign in with Apple** capability is enabled if Google OAuth is exposed on iOS.
- [ ] Sign into an **App Store Connect Sandbox Tester** account on a physical iPhone.
- [ ] Verify native Taptic Engine haptics trigger on puzzle submit / success / error.
- [ ] Verify native iOS Share Sheet opens when sharing a Guest Lobby link from `/admin`.
- [ ] Verify `com.nyeescape.app.event_pass` and `com.nyeescape.app.host_pro_annual` purchase via Apple StoreKit sheet (never Stripe).
- [ ] Verify **Restore Purchases** restores entitlements cleanly on reinstall.
- [ ] Verify offline mode displays `public/offline.html` gracefully when Airplane Mode is enabled.

### Android (Android Studio + Play Internal Testing + License Tester)
- [ ] Run `CAPACITOR_SERVER_URL=https://<your-domain> npm run cap:sync && npm run cap:android`.
- [ ] Confirm `CAMERA` permission and `targetSdkVersion` (35+) in `android/`.
- [ ] Upload signed `.aab` to **Google Play Internal Testing** and add your Google account under **Settings → License Testing**.
- [ ] Verify Google Play Billing sheet launches for `event_pass` / `host_pro_annual` and RevenueCat webhook updates `public.host_entitlements` with `source = 'google'`.
- [ ] Verify **Restore Purchases** and **Delete Account** end-to-end.
- [ ] Verify `public/.well-known/assetlinks.json` matches Play App Signing SHA-256 fingerprint.
