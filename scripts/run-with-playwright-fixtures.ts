import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { appEnvironment, requireBetaEnvironment } from '@config/environments.ts';
import { requiredSetting } from '@config/local-env.ts';
import { e2eSpecs } from '@config/specs.ts';
import { getPurchaseItems, listPurchaseInvoices } from '@api/purchase-invoices.ts';
import {
  assertPurchaseItem,
  selectVerifiedInvoice,
  waitForIssuedTicket,
} from '@flows/purchase/verify-purchase.ts';
import { adultTicketPurchase, singleDayCheckout } from '@data/purchase-scenario.ts';
import {
  purchaseRunDirectory,
  readPurchaseRunMarker,
  writePurchaseResult,
} from '@support/artifacts/run-artifacts.ts';
import {
  parsePlaywrightAccount,
  resolveGuestDetails,
  resolveOrganizerAccount,
  type AccountValues,
} from '@data/account-source.ts';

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
  if (appEnvironment === 'local') {
    throw new Error(
      'Set PUBLIC_GUEST_EMAIL or PUBLIC_GUEST_EMAIL_BASE, PUBLIC_GUEST_NAME, and PUBLIC_GUEST_PHONE for Local guest discovery.',
    );
  }
  return (customerFixture ??= readFixture('customers', 'customerForSystemGatewayPaymentIntent'));
}
const mode = process.argv[2] ?? 'public';
const buyerSignIn = mode === 'sign-in' || mode === 'beta-sign-in';
const pointOfSale = mode === 'beta-pos';
if (['preflight', 'public', 'recover-public', 'beta-pos', 'beta-sign-in'].includes(mode)) {
  requireBetaEnvironment(mode);
}
const organizerFixture = () => {
  if (appEnvironment === 'local') {
    throw new Error(
      'Set SHOWPASS_ORGANIZER_EMAIL and SHOWPASS_ORGANIZER_PASSWORD for Local Organizer navigation.',
    );
  }
  return readFixture('organizers', adultTicketPurchase.organizerFixture);
};
const organizerAccount = () =>
  pointOfSale ? organizerFixture() : resolveOrganizerAccount(process.env, organizerFixture);
if (mode === 'preflight') {
  const organizer = organizerAccount();
  await listPurchaseInvoices(`qa+appium-preflight-${Date.now()}@example.test`, {
    userEmail: organizer.userEmail,
    userPassword: organizer.userPassword,
  });
  console.log('Beta invoice read is available to the Organizer account.');
  process.exit(0);
}
if (mode === 'recover-public') {
  const runTag = process.argv[3];
  if (!runTag) throw new Error('Pass the exact appium-<timestamp> purchase run tag.');
  const marker = readPurchaseRunMarker(runTag);
  if (!marker) {
    throw new Error(`No recovery marker exists for ${runTag}; no purchase can be attributed to this run.`);
  }
  const credentials = organizerAccount();
  const invoices = await listPurchaseInvoices(marker.email, credentials);
  const verified = selectVerifiedInvoice(invoices, {
    email: marker.email,
    createdAfter: new Date(marker.startedAt),
    expectedSource: adultTicketPurchase.expectedPublicSource,
    scenario: adultTicketPurchase,
  });
  if (!verified) throw new Error('The exact Appium order did not pass invoice verification.');
  const items = await getPurchaseItems(verified, credentials);
  assertPurchaseItem(items, adultTicketPurchase);
  await waitForIssuedTicket(verified, credentials, adultTicketPurchase);
  const result = {
    transactionId: verified.transaction_id,
    venueId: verified.venue_id,
    customerTotal: verified.final_amount,
    source: verified.purchase_source_platform,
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
const spec = {
  discovery: e2eSpecs.exploreDiscovery,
  'guest-discovery': e2eSpecs.exploreDiscovery,
  'organizer-navigation': e2eSpecs.organizerNavigation,
  'beta-pos': e2eSpecs.organizerNavigation,
  'beta-sign-in': e2eSpecs.qaSignIn,
  'sign-in': e2eSpecs.qaSignIn,
  public: e2eSpecs.publicPurchase,
}[mode];
if (!spec)
  throw new Error(
    'Choose preflight, public, discovery, guest-discovery, organizer-navigation, beta-pos, sign-in, or recover-public.',
  );
const guestMode = mode === 'guest-discovery' || mode === 'public';
const purchaseMode = mode === 'public';
const navigationMode = mode === 'organizer-navigation' || pointOfSale;
if (mode === 'discovery' || mode === 'guest-discovery') singleDayCheckout();
if (buyerSignIn && appEnvironment === 'local') {
  requiredSetting('SHOWPASS_CUSTOMER_EMAIL', 'Local buyer sign-in');
  requiredSetting('SHOWPASS_CUSTOMER_PASSWORD', 'Local buyer sign-in');
}
const organizer = purchaseMode || navigationMode ? organizerAccount() : undefined;
const runTag = process.env.PUBLIC_RUN_TAG ?? `appium-${Date.now()}`;
const guest =
  guestMode &&
  (appEnvironment === 'beta' || process.env.PUBLIC_GUEST_EMAIL || process.env.PUBLIC_GUEST_EMAIL_BASE)
    ? resolveGuestDetails(process.env, runTag, customer)
    : undefined;
const sessionArtifacts = purchaseMode
  ? purchaseRunDirectory(runTag)
  : mode === 'organizer-navigation'
    ? resolve(process.env.APPIUM_ARTIFACT_DIR ?? 'artifacts/ios-app', 'organizer-navigation', 'runs', runTag)
    : buyerSignIn
      ? (process.env.APPIUM_SESSION_ARTIFACT_DIR ?? resolve('artifacts/ios-app', appEnvironment, 'sign-in'))
      : undefined;
if (purchaseMode) {
  if (!guest || !organizer) throw new Error('Public purchase requires guest and organizer details.');
  console.log(`Purchase run: ${runTag}`);
  console.log(`Recovery marker and JUnit: ${sessionArtifacts}`);
  await listPurchaseInvoices(guest.email, {
    userEmail: organizer.userEmail,
    userPassword: organizer.userPassword,
  });
  console.log('Invoice read preflight passed.');
  console.log(
    'Starting the iPhone Appium test. Watch the booted Simulator; wait for the final pass/fail result here.',
  );
}
if (mode === 'organizer-navigation') console.log(`Organizer navigation JUnit: ${sessionArtifacts}`);
const args = ['run', './wdio.conf.ts', '--spec', spec];
if (pointOfSale) args.push('--mochaOpts.grep', 'opens Point of sale and renders its screen');
const child = spawn(resolve('node_modules', '.bin', 'wdio'), args, {
  cwd: process.cwd(),
  stdio: 'inherit',
  env: {
    ...process.env,
    TARGET: 'ios-app',
    PURCHASE_RUN: navigationMode || buyerSignIn ? '0' : '1',
    ORGANIZER_NAVIGATION_RUN: navigationMode ? '1' : '0',
    RESET_APP: process.env.RESET_APP ?? (navigationMode || buyerSignIn ? '0' : '1'),
    ...(sessionArtifacts ? { APPIUM_SESSION_ARTIFACT_DIR: sessionArtifacts } : {}),
    ...(guestMode ? { PUBLIC_CHECKOUT_MODE: 'guest', PUBLIC_RUN_TAG: runTag } : {}),
    ...(appEnvironment === 'beta' && !guestMode && !navigationMode
      ? {
          SHOWPASS_CUSTOMER_EMAIL: customer().userEmail,
          SHOWPASS_CUSTOMER_PASSWORD: customer().userPassword,
        }
      : {}),
    ...(organizer
      ? {
          SHOWPASS_ORGANIZER_EMAIL: organizer.userEmail,
          SHOWPASS_ORGANIZER_PASSWORD: organizer.userPassword,
        }
      : {}),
    ...(guest
      ? {
          PUBLIC_GUEST_EMAIL: guest.email,
          PUBLIC_GUEST_NAME: guest.name,
          PUBLIC_GUEST_PHONE: guest.phone,
        }
      : {}),
  },
});
child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exitCode = code ?? 1;
});
