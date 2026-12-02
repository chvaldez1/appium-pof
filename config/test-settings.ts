import iosBuilds from '@config/app-build.json' with { type: 'json' };
import { appEnvironment, environment } from '@config/environments.ts';

export const target = process.env.TARGET || 'desktop-safari';
const legacyLocalIosApps = {
  [iosBuilds.iosLocal.bundleId]: {
    build: iosBuilds.iosLocal,
    appPath: 'apps/Showpass-Local-Simulator.app',
    url: environment.siteURL,
  },
  [iosBuilds.iosSimulatorQa.bundleId]: {
    build: iosBuilds.iosSimulatorQa,
    appPath: 'apps/Showpass-QA-Simulator.app',
    url: 'http://127.0.0.1:8000/',
  },
};
const legacyLocalIosApp =
  appEnvironment === 'local' ? legacyLocalIosApps[process.env.APP_ID ?? ''] : undefined;
export const iosBuild = legacyLocalIosApp?.build ?? environment.iosBuild;
export const iosAppPath =
  (appEnvironment === 'local'
    ? (process.env.LOCAL_APP_PATH ?? (process.env.APP_ENV ? undefined : process.env.APP_PATH))
    : (process.env.BETA_APP_PATH ?? process.env.APP_PATH)) ??
  legacyLocalIosApp?.appPath ??
  environment.iosAppPath;
export const appId =
  process.env.APP_ID ||
  (target.endsWith('-webview')
    ? 'com.example.showpasswebview'
    : target === 'ios-app'
      ? iosBuild.bundleId
      : target === 'android-app'
        ? 'com.showpass.android.beta'
        : '');
const legacyIosURL = target === 'ios-app' ? legacyLocalIosApp?.url : undefined;
export const baseURL = legacyIosURL ?? environment.siteURL;
export const apiURL = legacyIosURL ?? environment.apiURL;

// Milliseconds unless the name explicitly says seconds.
export const timeoutMs = {
  apiRead: 15_000,
  systemPrompt: 5_000,
  uiControl: 10_000,
  uiNavigation: 30_000,
  pageLoad: 60_000,
  customerLogin: 45_000,
  orderFinalization: 90_000,
  webviewDiscovery: 90_000,
  appiumStart: 120_000,
  wdaLaunch: 180_000,
  connectionRetry: 240_000,
  mochaSmoke: 240_000,
  mochaPurchase: 600_000,
  simulatorCommand: 300_000,
  iosMatrixRun: 600_000,
} as const;

export const pauseMs = {
  nativeTextCommit: 500,
  checkoutTransition: 1_500,
  guestForm: 3_000,
  cardMethod: 2_000,
  discoveryCapture: 1_000,
} as const;

export const pollIntervalMs = { invoice: 2_000, webview: 1_500, systemPrompt: 500 } as const;
export const appiumCommandTimeoutSeconds = 180;
export const applicationState = { runningInForeground: 4 } as const;
export const invoiceSearchLookbackMs = 120_000;
