import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { appEnvironment, requireBetaEnvironment } from '@config/environments.ts';
import { e2eSpecs } from '@config/specs.ts';
import { getPurchaseItems, listPurchaseInvoices, signInForInvoiceReads } from '@purchase/invoices.ts';
import { assertPurchaseItem, selectVerifiedInvoice, waitForIssuedTicket } from '@purchase/verify.ts';
import { adultTicketPurchase, expectedIpadCashSource } from '@test-data/purchase-scenario.ts';
import { purchaseRunDirectory, readPurchaseRunMarker, writePurchaseResult } from '@purchase/artifacts.ts';
import {
  parsePlaywrightAccount,
  resolveGuestDetails,
  resolveOrganizerAccount,
  type AccountValues,
} from '@data/account-source.ts';
import { readPublicPurchaseInputs } from '@config/purchase-settings.ts';

// Local convenience for Playwright account fixtures. Read only literal values;
// do not execute Playwright's module or its imports.
const playwrightRepo =
  process.env.PLAYWRIGHT_REPO_PATH ??
  resolve(process.cwd(), '..', '..', 'Showpass', 'repos', 'showpass-playwright');
function readFixture(group: 'customers' | 'organizers', name: string): AccountValues {
  const grouped = resolve(playwrightRepo, 'test-data/users', `${group}.ts`);
  const fixturePath = existsSync(grouped)
    ? grouped
    : resolve(playwrightRepo, 'fixtures/staticData/venue-users.ts');
  return parsePlaywrightAccount(readFileSync(fixturePath, 'utf8'), name, () => {
    const credentials = readFileSync(resolve(playwrightRepo, 'test-data/users/credentials.ts'), 'utf8');
    const password = credentials.match(/^export const TEST_PASSWORD = (["'])([^"'\n]+)\1;?\s*$/m)?.[2];
    if (!password) throw new Error('Expected a literal TEST_PASSWORD in the Playwright credentials fixture.');
    return password;
  });
}

let customerFixture: AccountValues | undefined;
function customer(): AccountValues {
  return (customerFixture ??= readFixture('customers', 'customerForSystemGatewayPaymentIntent'));
}
const mode = process.argv[2];
if (
  mode !== 'public-guest' &&
  mode !== 'public-login' &&
  mode !== 'native-login' &&
  mode !== 'dashboard' &&
  mode !== 'ipad-pos' &&
  mode !== 'pos-purchase' &&
  mode !== 'recover-public' &&
  mode !== 'recover-pos'
) {
  throw new Error(
    'Choose public-guest, public-login, native-login, dashboard, ipad-pos, pos-purchase, recover-public, or recover-pos.',
  );
}
const organizerAccount = () =>
  resolveOrganizerAccount(process.env, () => {
    requireBetaEnvironment(
      'the Playwright Organizer fixture. For Local, set SHOWPASS_ORGANIZER_EMAIL and SHOWPASS_ORGANIZER_PASSWORD',
    );
    return readFixture('organizers', adultTicketPurchase.organizerFixture);
  });
if (mode === 'recover-public' || mode === 'recover-pos') {
  requireBetaEnvironment('order recovery');
  const runTag = process.argv[3];
  if (!runTag) throw new Error('Pass the exact appium-<timestamp> purchase run tag.');
  const marker = readPurchaseRunMarker(runTag);
  if (!marker) {
    throw new Error(`No recovery marker exists for ${runTag}; no purchase can be attributed to this run.`);
  }
  const { cashTotalCents } = marker;
  if (cashTotalCents !== undefined && mode !== 'recover-pos') {
    throw new Error('Recover the iPad cash order with npm run recover:pos.');
  }
  const expectedSource =
    mode === 'recover-public'
      ? adultTicketPurchase.expectedPublicSource
      : cashTotalCents === undefined
        ? adultTicketPurchase.expectedMobileBoxOfficeSource
        : expectedIpadCashSource;
  const request = await signInForInvoiceReads(organizerAccount());
  const invoices = await listPurchaseInvoices(adultTicketPurchase.venueId, marker.email, request);
  const verified = selectVerifiedInvoice(invoices, {
    email: marker.email,
    createdAfter: new Date(marker.startedAt),
    expectedSource,
    scenario: adultTicketPurchase,
    cashTotalCents,
  });
  if (!verified) throw new Error('The exact Appium order did not pass invoice verification.');
  const items = await getPurchaseItems(verified, request);
  assertPurchaseItem(items, adultTicketPurchase);
  await waitForIssuedTicket(verified, adultTicketPurchase, request);
  const result = {
    transactionId: verified.transaction_id,
    venueId: verified.venue_id,
    customerTotal: verified.final_amount,
    source: verified.purchase_source_platform,
    paymentType: verified.payment_type,
    cardLast4: verified.card_last4,
    chargeIdPresent: Boolean(verified.charge_id),
    refunded: verified.is_refunded === true,
    adultItems: adultTicketPurchase.expectedLineItems,
    ticketIssued: true,
    uiConfirmed: null,
    verifiedFromApi: true,
  };
  writePurchaseResult(runTag, result);
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
}

const runner = process.argv[3] ?? 'appium';
if (runner !== 'appium' && runner !== 'detox') throw new Error('Choose appium or detox.');
if (mode === 'ipad-pos' && runner !== 'appium') throw new Error('The iPad POS test uses Appium.');
const checkoutMode =
  mode === 'public-guest' || mode === 'pos-purchase' || mode === 'ipad-pos'
    ? 'guest'
    : mode === 'public-login'
      ? 'login'
      : undefined;
const runTag = process.env.PUBLIC_RUN_TAG ?? `appium-${Date.now()}`;
const env: NodeJS.ProcessEnv = {
  ...process.env,
  TARGET: 'ios-app',
  PURCHASE_RUN: checkoutMode ? '1' : '0',
  ORGANIZER_NAVIGATION_RUN:
    mode === 'dashboard' || mode === 'pos-purchase' || mode === 'ipad-pos' ? '1' : '0',
};

if (checkoutMode) {
  requireBetaEnvironment('test-mode purchases');
  const organizer = organizerAccount();
  Object.assign(env, {
    SHOWPASS_ORGANIZER_EMAIL: organizer.userEmail,
    SHOWPASS_ORGANIZER_PASSWORD: organizer.userPassword,
    PUBLIC_RUN_TAG: runTag,
    APPIUM_SESSION_ARTIFACT_DIR: purchaseRunDirectory(runTag),
  });
  if (checkoutMode === 'guest') {
    const guest = resolveGuestDetails(process.env, runTag, customer);
    Object.assign(env, {
      PUBLIC_GUEST_EMAIL: guest.email,
      PUBLIC_GUEST_NAME: guest.name,
      PUBLIC_GUEST_PHONE: guest.phone,
    });
  } else if (!env.PUBLIC_CUSTOMER_EMAIL && !env.PUBLIC_CUSTOMER_PASSWORD) {
    const buyer = customer();
    Object.assign(env, {
      PUBLIC_CUSTOMER_EMAIL: buyer.userEmail,
      PUBLIC_CUSTOMER_PASSWORD: buyer.userPassword,
    });
  }
  readPublicPurchaseInputs(checkoutMode, env);
  console.log(`Purchase run: ${runTag}`);
} else if (mode === 'dashboard') {
  const organizer = organizerAccount();
  Object.assign(env, {
    SHOWPASS_ORGANIZER_EMAIL: organizer.userEmail,
    SHOWPASS_ORGANIZER_PASSWORD: organizer.userPassword,
  });
} else {
  if (appEnvironment === 'beta' && !env.SHOWPASS_CUSTOMER_EMAIL && !env.SHOWPASS_CUSTOMER_PASSWORD) {
    const buyer = customer();
    Object.assign(env, {
      SHOWPASS_CUSTOMER_EMAIL: buyer.userEmail,
      SHOWPASS_CUSTOMER_PASSWORD: buyer.userPassword,
    });
  }
  if (!env.SHOWPASS_CUSTOMER_EMAIL || !env.SHOWPASS_CUSTOMER_PASSWORD) {
    throw new Error('Set SHOWPASS_CUSTOMER_EMAIL and SHOWPASS_CUSTOMER_PASSWORD for native sign-in.');
  }
}

const paths = {
  'public-guest': {
    appium: e2eSpecs.publicPurchase,
    detox: 'tests/hybrid/checkout/ios/public-guest.test.cjs',
  },
  'public-login': {
    appium: e2eSpecs.publicLoginPurchase,
    detox: 'tests/hybrid/checkout/ios/public-login.test.cjs',
  },
  'native-login': { appium: e2eSpecs.qaSignIn, detox: 'tests/native/auth/ios/native-sign-in.test.cjs' },
  dashboard: { appium: e2eSpecs.organizerNavigation, detox: 'tests/native/organizer/ios/dashboard.test.cjs' },
  'pos-purchase': {
    appium: e2eSpecs.pointOfSalePurchase,
    detox: 'tests/native/organizer/ios/point-of-sale-purchase.test.cjs',
  },
};
const spec = mode === 'ipad-pos' ? e2eSpecs.ipadPointOfSale : paths[mode][runner];
const child =
  runner === 'appium'
    ? spawn(resolve('node_modules/.bin/wdio'), ['run', './wdio.conf.ts', '--spec', spec], {
        env,
        stdio: 'inherit',
      })
    : spawn('npm', ['--prefix', 'detox', 'run', 'test:spec', '--', spec], { env, stdio: 'inherit' });
child.on('error', (error) => {
  console.error(`Could not start ${runner}: ${error.message}`);
  process.exitCode = 1;
});
child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exitCode = code ?? 1;
});
