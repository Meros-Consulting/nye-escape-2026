# Android Play Store Packaging (Optional — Post-NYE Phase 7)

This wraps the live HTTPS Netlify PWA as a **Trusted Web Activity (TWA)** using Bubblewrap.

1. Install Bubblewrap: `npm install -g @bubblewrap/cli`
2. Initialize from your live HTTPS manifest:
   ```bash
   bubblewrap init --manifest=https://<your-domain>/manifest.webmanifest
   ```
3. Build signed Android App Bundle (`.aab`):
   ```bash
   bubblewrap build
   ```
4. Copy the SHA-256 fingerprint from Google Play Console (*App Integrity → App Signing*) into `public/.well-known/assetlinks.json` and redeploy so the Chrome URL bar is hidden.
