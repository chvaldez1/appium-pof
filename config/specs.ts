import { resolve } from 'node:path';
import { projectRoot } from '@config/project-paths.ts';

// Absolute paths keep discovery identical through the root and platform configs.
export const e2eSpecs = {
  appSmoke: resolve(projectRoot, 'appium/tests/native/app-smoke.spec.ts'),
  safariSmoke: resolve(projectRoot, 'appium/tests/mobile-web/safari/safari-smoke.spec.ts'),
  webviewSmoke: resolve(projectRoot, 'appium/tests/hybrid/events/webview-smoke.spec.ts'),
  loginScreen: resolve(projectRoot, 'appium/tests/native/auth/ios/login-screen.spec.ts'),
  qaSignIn: resolve(projectRoot, 'appium/tests/native/auth/ios/qa-sign-in.spec.ts'),
  organizerNavigation: resolve(projectRoot, 'appium/tests/native/organizer/ios/organizer-navigation.spec.ts'),
  buyerNavigation: resolve(projectRoot, 'appium/tests/hybrid/buyer/ios/buyer-navigation.spec.ts'),
  exploreDiscovery: resolve(projectRoot, 'appium/tests/hybrid/checkout/ios/explore-discovery.spec.ts'),
  publicPurchase: resolve(projectRoot, 'appium/tests/hybrid/checkout/ios/public-purchase.spec.ts'),
} as const;

export function defaultSpecForTarget(target: string): string {
  if (target.endsWith('-webview')) return e2eSpecs.webviewSmoke;
  if (target.endsWith('-app')) return e2eSpecs.appSmoke;
  return e2eSpecs.safariSmoke;
}
