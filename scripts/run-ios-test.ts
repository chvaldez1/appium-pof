import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { appEnvironment, requireBetaEnvironment } from '@config/environments.ts';
import { purchaseRunTag, readPublicPurchaseInputs, type CheckoutMode } from '@config/purchase-settings.ts';
import { e2eSpecs } from '@config/specs.ts';
import {
  readPlaywrightAccount,
  resolveGuestDetails,
  resolveOrganizerAccount,
  type AccountValues,
} from '@data/account-source.ts';
import { purchaseRunDirectory } from '@purchase/artifacts.ts';
import { recoverPurchase } from '@purchase/recover.ts';
import { adultTicketPurchase } from '@test-data/purchase-scenario.ts';

type IosScenario = {
  appium: string;
  detox?: string;
  checkoutMode?: CheckoutMode;
  organizerNavigation?: boolean;
};

const scenarios: Record<string, IosScenario> = {
  'native-login': {
    appium: e2eSpecs.qaSignIn,
    detox: 'tests/native/auth/ios/native-sign-in.test.cjs',
  },
  dashboard: {
    appium: e2eSpecs.organizerNavigation,
    detox: 'tests/native/organizer/ios/dashboard.test.cjs',
    organizerNavigation: true,
  },
  'public-guest': {
    appium: e2eSpecs.publicPurchase,
    detox: 'tests/hybrid/checkout/ios/public-guest.test.cjs',
    checkoutMode: 'guest',
  },
  'public-login': {
    appium: e2eSpecs.publicLoginPurchase,
    detox: 'tests/hybrid/checkout/ios/public-login.test.cjs',
    checkoutMode: 'login',
  },
  'pos-purchase': {
    appium: e2eSpecs.pointOfSalePurchase,
    detox: 'tests/native/organizer/ios/point-of-sale-purchase.test.cjs',
    checkoutMode: 'guest',
    organizerNavigation: true,
  },
  'ipad-pos': {
    appium: e2eSpecs.ipadPointOfSale,
    checkoutMode: 'guest',
    organizerNavigation: true,
  },
};

let customerFixture: AccountValues | undefined;
function buyerFixture(): AccountValues {
  return (customerFixture ??= readPlaywrightAccount('customers', 'customerForSystemGatewayPaymentIntent'));
}

function organizerAccount() {
  return resolveOrganizerAccount(process.env, () => {
    requireBetaEnvironment(
      'the Playwright Organizer fixture. For Local, set SHOWPASS_ORGANIZER_EMAIL and SHOWPASS_ORGANIZER_PASSWORD',
    );
    return readPlaywrightAccount('organizers', adultTicketPurchase.organizerFixture);
  });
}

function configurePurchase(env: NodeJS.ProcessEnv, checkoutMode: CheckoutMode): void {
  requireBetaEnvironment('test-mode purchases');
  const organizer = organizerAccount();
  const runTag = purchaseRunTag(env);
  Object.assign(env, {
    SHOWPASS_ORGANIZER_EMAIL: organizer.userEmail,
    SHOWPASS_ORGANIZER_PASSWORD: organizer.userPassword,
    PUBLIC_RUN_TAG: runTag,
    APPIUM_SESSION_ARTIFACT_DIR: purchaseRunDirectory(runTag),
  });

  if (checkoutMode === 'guest') {
    const guest = resolveGuestDetails(env, runTag, buyerFixture);
    Object.assign(env, {
      PUBLIC_GUEST_EMAIL: guest.email,
      PUBLIC_GUEST_NAME: guest.name,
      PUBLIC_GUEST_PHONE: guest.phone,
    });
  } else if (!env.PUBLIC_CUSTOMER_EMAIL && !env.PUBLIC_CUSTOMER_PASSWORD) {
    const buyer = buyerFixture();
    Object.assign(env, {
      PUBLIC_CUSTOMER_EMAIL: buyer.userEmail,
      PUBLIC_CUSTOMER_PASSWORD: buyer.userPassword,
    });
  }
  readPublicPurchaseInputs(checkoutMode, env);
  console.log(`Purchase run: ${runTag}`);
}

function testEnvironment(scenario: IosScenario): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    TARGET: 'ios-app',
    PURCHASE_RUN: scenario.checkoutMode ? '1' : '0',
    ORGANIZER_NAVIGATION_RUN: scenario.organizerNavigation ? '1' : '0',
  };
  if (scenario.checkoutMode) {
    configurePurchase(env, scenario.checkoutMode);
  } else if (scenario.organizerNavigation) {
    const organizer = organizerAccount();
    env.SHOWPASS_ORGANIZER_EMAIL = organizer.userEmail;
    env.SHOWPASS_ORGANIZER_PASSWORD = organizer.userPassword;
  } else {
    if (appEnvironment === 'beta' && !env.SHOWPASS_CUSTOMER_EMAIL && !env.SHOWPASS_CUSTOMER_PASSWORD) {
      const buyer = buyerFixture();
      env.SHOWPASS_CUSTOMER_EMAIL = buyer.userEmail;
      env.SHOWPASS_CUSTOMER_PASSWORD = buyer.userPassword;
    }
    if (!env.SHOWPASS_CUSTOMER_EMAIL || !env.SHOWPASS_CUSTOMER_PASSWORD) {
      throw new Error('Set SHOWPASS_CUSTOMER_EMAIL and SHOWPASS_CUSTOMER_PASSWORD for native sign-in.');
    }
  }
  return env;
}

function runTest(command: string, runner: string): void {
  if (!Object.hasOwn(scenarios, command)) {
    throw new Error(`Choose a test (${Object.keys(scenarios).join(', ')}) or recover-public or recover-pos.`);
  }
  if (runner !== 'appium' && runner !== 'detox') throw new Error('Choose appium or detox.');
  const scenario = scenarios[command];
  const spec = scenario[runner];
  if (!spec) throw new Error(`The ${command} test uses Appium.`);

  const options = { env: testEnvironment(scenario), stdio: 'inherit' } as const;
  const child =
    runner === 'appium'
      ? spawn(resolve('node_modules/.bin/wdio'), ['run', './wdio.conf.ts', '--spec', spec], options)
      : spawn('npm', ['--prefix', 'detox', 'run', 'test:spec', '--', spec], options);
  child.on('error', (error) => {
    console.error(`Could not start ${runner}: ${error.message}`);
    process.exitCode = 1;
  });
  child.on('exit', (code, signal) => {
    if (signal) process.kill(process.pid, signal);
    else process.exitCode = code ?? 1;
  });
}

const [command = '', option] = process.argv.slice(2);
if (command === 'recover-public' || command === 'recover-pos') {
  const result = await recoverPurchase(
    command === 'recover-public' ? 'public' : 'pos',
    option,
    organizerAccount,
  );
  console.log(JSON.stringify(result, null, 2));
} else {
  runTest(command, option ?? 'appium');
}
