import type { CapacitorConfig } from "@capacitor/cli";

const serverUrl = process.env.CAPACITOR_SERVER_URL?.trim();

const config: CapacitorConfig = {
  appId: "com.nyeescape.app",
  appName: "NYE Escape",
  // Local fallback shell bundled inside the native binary (offline.html + icons)
  webDir: "public",
  ...(serverUrl
    ? {
        server: {
          url: serverUrl,
          cleartext: false,
          errorPath: "offline.html",
        },
      }
    : {}),
  ios: {
    contentInset: "automatic",
    backgroundColor: "#0C0E13",
    preferredContentMode: "mobile",
  },
  android: {
    backgroundColor: "#0C0E13",
    allowMixedContent: false,
  },
  plugins: {
    StatusBar: {
      style: "DARK",
      backgroundColor: "#0C0E13",
      overlaysWebView: false,
    },
  },
};

export default config;
