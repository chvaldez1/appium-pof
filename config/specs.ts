import { resolve } from 'node:path';
import { projectRoot } from '@config/project-paths.ts';

// Absolute paths keep discovery identical through the root and platform configs.
export const e2eSpecs = {
  qaSignIn: resolve(projectRoot, 'appium/tests/native/auth/ios/qa-sign-in.spec.ts'),
  organizerNavigation: resolve(projectRoot, 'appium/tests/native/organizer/ios/organizer-navigation.spec.ts'),
  ipadPointOfSale: resolve(projectRoot, 'appium/tests/native/organizer/ios/ipad-point-of-sale.spec.ts'),
  pointOfSalePurchase: resolve(
    projectRoot,
    'appium/tests/native/organizer/ios/point-of-sale-purchase.spec.ts',
  ),
  publicPurchase: resolve(projectRoot, 'appium/tests/hybrid/checkout/ios/public-purchase.spec.ts'),
  publicLoginPurchase: resolve(projectRoot, 'appium/tests/hybrid/checkout/ios/public-login-purchase.spec.ts'),
} as const;
