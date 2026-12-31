import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Bundle id lives here and in ios/App/App.xcodeproj (PRODUCT_BUNDLE_IDENTIFIER).
 * Change both if you want a different id. Default: com.leadsourceai.openstring
 */
const config: CapacitorConfig = {
  appId: "com.leadsourceai.openstring",
  appName: "Open String",
  webDir: "out",
  backgroundColor: "#12100e",
  ios: {
    contentInset: "never",
    preferredContentMode: "mobile",
    backgroundColor: "#12100e",
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: "#12100e",
      showSpinner: false,
    },
    StatusBar: {
      overlaysWebView: true,
      style: "DARK",
      backgroundColor: "#12100e",
    },
  },
};

export default config;
