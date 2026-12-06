// Optional post-NYE Phase 7 Capacitor configuration (requires @capacitor/core + @capacitor/ios)
const config = {
  appId: "com.nyeescape.app",
  appName: "NYE Escape",
  webDir: "out",
  server: {
    url: "https://nye-escape.netlify.app",
    cleartext: false,
  },
  ios: {
    contentInset: "automatic",
    backgroundColor: "#0C0E13",
  },
};

export default config;
