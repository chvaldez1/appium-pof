import '@config/local-env.ts';
import assert from 'node:assert/strict';
import type { OrganizerCredentials } from '@purchase/invoices.ts';

export type CheckoutMode = 'guest' | 'login';
export type PurchaseCustomer =
  | { mode: 'guest'; email: string; name: string; phone: string }
  | { mode: 'login'; email: string; password: string };

export function isPurchaseDryRun(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.DRY_RUN === '1';
}

export function purchaseRunTag(env: NodeJS.ProcessEnv = process.env): string {
  return env.PUBLIC_RUN_TAG ?? `appium-${Date.now()}`;
}

// The launcher resolves fixture data before starting the WebdriverIO process.
export function readPublicPurchaseInputs(
  mode: CheckoutMode,
  env: NodeJS.ProcessEnv = process.env,
): {
  customer: PurchaseCustomer;
  credentials: OrganizerCredentials;
} {
  const organizerEmail = env.SHOWPASS_ORGANIZER_EMAIL;
  const organizerPassword = env.SHOWPASS_ORGANIZER_PASSWORD;
  assert.ok(
    organizerEmail && organizerPassword,
    'Set SHOWPASS_ORGANIZER_EMAIL and SHOWPASS_ORGANIZER_PASSWORD for order verification.',
  );
  const credentials = { userEmail: organizerEmail, userPassword: organizerPassword };
  if (mode === 'login') {
    const email = env.PUBLIC_CUSTOMER_EMAIL;
    const password = env.PUBLIC_CUSTOMER_PASSWORD;
    assert.ok(
      email && password,
      'Set PUBLIC_CUSTOMER_EMAIL and PUBLIC_CUSTOMER_PASSWORD for a fresh Beta buyer.',
    );
    return { customer: { mode, email, password }, credentials };
  }
  const email = env.PUBLIC_GUEST_EMAIL;
  const name = env.PUBLIC_GUEST_NAME;
  const phone = env.PUBLIC_GUEST_PHONE;
  assert.ok(email && name && phone, 'Set PUBLIC_GUEST_EMAIL, PUBLIC_GUEST_NAME, and PUBLIC_GUEST_PHONE.');
  return { customer: { mode, email, name, phone }, credentials };
}
