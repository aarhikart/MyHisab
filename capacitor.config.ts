// Capacitor configuration for packaging MyHisab as a native Android APK.
// Because MyHisab uses Next.js API routes + MongoDB Atlas server-side,
// Capacitor loads your deployed HTTPS Next.js server URL (set CAPACITOR_SERVER_URL).
// See README.md for step-by-step APK build instructions.

const serverUrl = process.env.CAPACITOR_SERVER_URL || "https://your-myhisab-domain.com";

const config = {
  appId: "com.myhisab.app",
  appName: "MyHisab",
  webDir: "public",
  server: {
    url: serverUrl,
    cleartext: serverUrl.startsWith("http://"),
    androidScheme: "https",
  },
  android: {
    allowMixedContent: false,
    backgroundColor: "#0B5D3E",
  },
};

export default config;
