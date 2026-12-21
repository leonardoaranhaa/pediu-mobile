// @ts-check
// Plain CommonJS on purpose. The EAS build worker could not read the previous
// TypeScript version of this file (a type-only line broke its loader), so keep
// it free of anything a config reader would have to transpile.

// Load environment variables with proper priority (system > .env)
require("./scripts/load-env.js");
const fs = require("fs");
const { assertProductionApiBaseUrl } = require("./scripts/production-build-config.js");

assertProductionApiBaseUrl(process.env);

// Keep this build-time value local; the runtime OAuth client uses the shared
// constant in constants/oauth-scheme.ts.
const PEDIU_OAUTH_SCHEME = "pediupediu";

// App identifier for both stores (Android package and iOS bundle ID). It is
// permanent once the app is registered on Google Play or the App Store.
const rawBundleId = "com.baluarte.pediu";
// Firebase (FCM HTTP v1) config for Android push. On EAS it comes from the
// GOOGLE_SERVICES_JSON file variable of the build environment; locally, from a
// google-services.json next to this file (git-ignored). Without either, the app
// still builds and simply cannot receive push on Android.
const googleServicesCandidate =
  process.env.GOOGLE_SERVICES_JSON ||
  (fs.existsSync("./google-services.json") ? "./google-services.json" : undefined);

const bundleId = rawBundleId
  .replace(/[-_]/g, ".")
  .replace(/[^a-zA-Z0-9.]/g, "")
  .replace(/\.+/g, ".")
  .replace(/^\.+|\.+$/g, "")
  .toLowerCase();
// Sentry: the plugin uploads source maps during EAS builds when SENTRY_ORG,
// SENTRY_PROJECT and SENTRY_AUTH_TOKEN are set there. Without them the app
// builds the same and the SDK stays off unless EXPO_PUBLIC_SENTRY_DSN is set.
/** @type {any[]} */
const sentryPlugin =
  process.env.SENTRY_ORG && process.env.SENTRY_PROJECT
    ? [
        [
          "@sentry/react-native/expo",
          {
            url: "https://sentry.io/",
            organization: process.env.SENTRY_ORG,
            project: process.env.SENTRY_PROJECT,
          },
        ],
      ]
    : [];

const EAS_PROJECT_ID = "917e88e4-d115-46b5-83b5-11f10348523a";


// A google-services.json made for another package (for example the old
// space.manus.pediu.mobile) makes the Android build fail. Use the file only when
// it lists this app's package; otherwise build without push and say why.
/**
 * @param {string} file
 * @param {string} pkg
 */
function googleServicesMatches(file, pkg) {
  try {
    const json = JSON.parse(fs.readFileSync(file, "utf8"));
    return (json.client ?? []).some(
      (/** @type {any} */ c) => c?.client_info?.android_client_info?.package_name === pkg,
    );
  } catch {
    return false;
  }
}
const googleServicesFile =
  googleServicesCandidate && googleServicesMatches(googleServicesCandidate, bundleId)
    ? googleServicesCandidate
    : undefined;
if (googleServicesCandidate && !googleServicesFile) {
  console.warn(
    `[app.config] google-services.json does not list the package ${bundleId}; building without Android push.`,
  );
}
/** @type {import("expo/config").ExpoConfig} */
const config = {
  name: "Pediu",
  slug: "pediu-mobile",
  owner: "leonardoaranhaa",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/images/icon.png",
  scheme: PEDIU_OAUTH_SCHEME,
  userInterfaceStyle: "light",
  newArchEnabled: true,
  ios: {
    supportsTablet: true,
    bundleIdentifier: bundleId,
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    ...(googleServicesFile ? { googleServicesFile } : {}),
    adaptiveIcon: {
      backgroundColor: "#E20D2A",
      foregroundImage: "./assets/images/android-icon-foreground.png",
      backgroundImage: "./assets/images/android-icon-background.png",
      monochromeImage: "./assets/images/android-icon-monochrome.png",
    },
    edgeToEdgeEnabled: true,
    softwareKeyboardLayoutMode: "resize",
    predictiveBackGestureEnabled: false,
    package: bundleId,
    versionCode: 12,
    permissions: ["POST_NOTIFICATIONS"],
    intentFilters: [
      {
        action: "VIEW",
        autoVerify: true,
        data: [{ scheme: PEDIU_OAUTH_SCHEME, host: "*" }],
        category: ["BROWSABLE", "DEFAULT"],
      },
    ],
  },
  androidStatusBar: {
    barStyle: "dark-content",
    backgroundColor: "#00000000",
    translucent: true,
  },
  androidNavigationBar: {
    barStyle: "dark-content",
    backgroundColor: "#FFF4E8",
    enforceContrast: false,
  },
  web: {
    bundler: "metro",
    output: "static",
    favicon: "./assets/images/favicon.png",
  },
  // EAS Update: JavaScript-only fixes reach installed apps over the air. A
  // build only takes updates published for its own app version.
  runtimeVersion: { policy: "appVersion" },
  updates: {
    url: `https://u.expo.dev/${EAS_PROJECT_ID}`,
    checkAutomatically: "ON_LOAD",
    fallbackToCacheTimeout: 0,
  },
  plugins: [
    "expo-router",
    "expo-asset",
    [
      "expo-audio",
      {
        microphonePermission:
          "Permita que o Pediu use seu microfone para fazer pedidos por voz.",
      },
    ],
    [
      "expo-location",
      {
        locationWhenInUsePermission:
          "Permita que o Pediu use sua localização para encontrar lojas e acompanhar entregas.",
      },
    ],
    ["expo-notifications", { color: "#E20D2A" }],
    [
      "expo-image-picker",
      {
        photosPermission:
          "Permita que o Pediu use suas fotos para o cardápio e o cadastro do entregador.",
        cameraPermission:
          "Permita que o Pediu use a câmera para a foto da entrega e dos documentos.",
      },
    ],
    "expo-font",
    [
      "expo-video",
      { supportsBackgroundPlayback: true, supportsPictureInPicture: true },
    ],
    "expo-web-browser",
    [
      "expo-splash-screen",
      {
        // Brand red with the cream wordmark, same as the app icon.
        // components/boot-splash.tsx copies this exactly for the in-app hand-off.
        image: "./assets/images/splash-icon.png",
        imageWidth: 200,
        resizeMode: "contain",
        backgroundColor: "#E20D2A",
      },
    ],
    [
      "expo-build-properties",
      {
        android: {
          buildArchs: ["armeabi-v7a", "arm64-v8a"],
          minSdkVersion: 24,
        },
      },
    ],
    ...sentryPlugin,
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
  extra: {
    eas: { projectId: EAS_PROJECT_ID },
  },
};

module.exports = config;
