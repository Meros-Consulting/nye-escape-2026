# Apple App Store Packaging (Unified Capacitor)

> Unified iOS & Android Capacitor configuration now lives at the repo root in [`capacitor.config.ts`](../../capacitor.config.ts). See [`packaging/mobile-store-setup.md`](../mobile-store-setup.md) for the complete iOS `Info.plist`, Android manifest, and store privacy checklist.

1. Set your production HTTPS deployment URL:
   ```bash
   export CAPACITOR_SERVER_URL="https://nye-escape.netlify.app"
   ```
2. Add the iOS platform (first time): `npx cap add ios`
3. Add `NSCameraUsageDescription` and `NSPhotoLibraryUsageDescription` in `ios/App/App/Info.plist`.
4. Sync & open in Xcode: `npm run cap:sync && npm run cap:ios`
5. Distribute via **TestFlight** first, then submit to App Store Review.
