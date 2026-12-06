# Apple App Store Packaging (Optional — Post-NYE Phase 7)

> For 31 December 2026, playing directly in Safari is the recommended default for iPhone guests. Use this Capacitor wrapper only if you decide to ship a native TestFlight / App Store build later.

1. Install Capacitor: `npm install @capacitor/core @capacitor/ios @capacitor/haptics @capacitor/share @capacitor/status-bar`
2. Add the iOS platform: `npx cap add ios`
3. Add `NSCameraUsageDescription` in `ios/App/App/Info.plist` for in-app doorway QR scanning.
4. Sync & open in Xcode: `npx cap sync ios && npx cap open ios`
5. Distribute via **TestFlight** for friends, or prepare native haptics/share/offline features to satisfy App Store Review Guideline 4.2.
