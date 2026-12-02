const assert = require('node:assert/strict');
const { by, element, waitFor } = require('detox');
const { projectModule } = require('@detox/project.cjs');
const {
  openSignedOutBuyerLogin,
  submitNativeLogin,
  nativeField,
  fillPrivate,
  tap,
  text,
  visible,
  waitForHittable,
} = require('@detox/native.cjs');
const { openDashboard, openOrganizerDestination } = require('@detox/organizer.cjs');

/** @type {typeof import('@config/local-env.ts')} */
const { requiredSetting } = projectModule('@config/local-env.ts');
/** @type {typeof import('@config/test-settings.ts')} */
const { timeoutMs } = projectModule('@config/test-settings.ts');
/** @type {typeof import('@test-data/organizer-navigation.ts')} */
const { pointOfSaleDestination } = projectModule('@test-data/organizer-navigation.ts');
/** @type {typeof import('@test-data/purchase-scenario.ts')} */
const { expectedCardTotalText } = projectModule('@test-data/purchase-scenario.ts');

const window = element(by.type('UIWindow')).atIndex(0);
const addToCart = text('Add to cart');
const continueButton = element(by.text(/^Continue\s*\|\s*$/));
const processOrder = text('Process order');

/** @param {Detox.NativeElement} target */
async function iosAttributes(target) {
  const attributes = await target.getAttributes();
  assert.ok('frame' in attributes, 'Expected one iOS element.');
  return attributes;
}

/** @param {Detox.NativeMatcher} anchor @param {number} x @param {number} y */
async function tapBeside(anchor, x, y) {
  const views = element(by.type('RCTViewComponentView').withDescendant(anchor));
  const attributes = await views.getAttributes();
  const matches = 'elements' in attributes ? attributes.elements : [attributes];
  const view = matches
    .flatMap((item, index) => {
      if (!('frame' in item) || !item.visible) return [];
      const frame = item.frame;
      return x >= frame.x && x < frame.x + frame.width && y >= frame.y && y < frame.y + frame.height
        ? [{ frame, index }]
        : [];
    })
    .sort((left, right) => left.frame.width * left.frame.height - right.frame.width * right.frame.height)[0];
  assert.ok(view, 'Expected a native container for the Point of sale control.');
  await views.atIndex(view.index).tap({ x: Math.round(x - view.frame.x), y: Math.round(y - view.frame.y) });
}

/** @param {string} name */
async function searchForEvent(name) {
  const { frame: header } = await iosAttributes(text(pointOfSaleDestination.screen));
  const { frame: screen } = await iosAttributes(window);
  // The search icon has no identifier. Tap the header to the left of the calendar.
  await tapBeside(
    by.text(pointOfSaleDestination.screen),
    screen.x + screen.width - 60,
    header.y + header.height / 2,
  );
  const search = await nativeField('Search');
  await search.replaceText(name);
  await waitFor(search).toHaveText(name).withTimeout(timeoutMs.uiControl);
  await search.tapReturnKey();
  const event = element(by.text(name).withAncestor(by.type('UIScrollView')));
  await tap(event);
  try {
    await waitFor(addToCart).toBeVisible().withTimeout(timeoutMs.uiControl);
  } catch (error) {
    if (!(await visible(event))) throw error;
    await tap(event);
  }
  await waitFor(addToCart).toBeVisible().withTimeout(timeoutMs.uiNavigation);
  const sheetTitle = element(by.text(name).and(by.type('RCTParagraphComponentView')));
  assert.ok(await visible(sheetTitle), `Expected the ${name} ticket sheet.`);
}

/** @param {string} name @param {number} quantity */
async function addTickets(name, quantity) {
  const title = text(name);
  await waitFor(title).toBeVisible().withTimeout(timeoutMs.uiNavigation);
  const { frame: ticket } = await iosAttributes(title);
  const inputs = element(by.type('UITextField'));
  const attributes = await inputs.getAttributes();
  const fields = 'elements' in attributes ? attributes.elements : [attributes];
  const field = fields
    .flatMap((item, index) =>
      'frame' in item && item.visible && item.frame.y > ticket.y ? [{ frame: item.frame, index }] : [],
    )
    .sort((left, right) => left.frame.y - right.frame.y)[0];
  assert.ok(field, `Expected a quantity field for ${name}.`);
  for (let count = 0; count < quantity; count += 1) {
    // The unlabeled 36-point plus control sits 12 points to the right of its quantity field.
    await tapBeside(
      by.text(name),
      field.frame.x + field.frame.width + 30,
      field.frame.y + field.frame.height / 2,
    );
  }
  await waitFor(inputs.atIndex(field.index)).toHaveText(String(quantity)).withTimeout(timeoutMs.uiControl);
  await tap(addToCart);
  await tap(continueButton);
  await waitFor(text('Cart review')).toBeVisible().withTimeout(timeoutMs.uiNavigation);
  await waitFor(text(`${quantity}x ${name}`))
    .toBeVisible()
    .withTimeout(timeoutMs.uiControl);
  await tap(continueButton);
}

/** @param {string} name @param {string} email */
async function enterPurchaser(name, email) {
  await waitFor(text('Purchaser info')).toBeVisible().withTimeout(timeoutMs.uiNavigation);
  await fillPrivate(await nativeField('Purchaser name'), name, 'the purchaser name');
  await fillPrivate(await nativeField('Email address'), email, 'the purchaser email');
  await tap(text('Email address'));
  const terms = text('Accept terms');
  if (!(await visible(terms))) {
    const purchaserForm = by.type('UIScrollView').withDescendant(by.text('Accept terms'));
    await waitFor(terms).toBeVisible().whileElement(purchaserForm).scroll(250, 'down');
  }
  await tap(terms);
  await waitFor(text('Accepted')).toBeVisible().withTimeout(timeoutMs.uiControl);
  await tap(continueButton);
}

/** @param {Detox.NativeElement} input @param {string} value @param {string} label */
async function typeCardField(input, value, label) {
  await waitFor(input).toBeVisible(25).withTimeout(timeoutMs.uiControl);
  try {
    await input.typeText(value);
  } catch (error) {
    // The driver can include typed digits in its error. Keep only a redacted first line.
    const message = error instanceof Error ? error.message.split('\n')[0].replace(/\d/g, '#') : '';
    throw new Error(`Could not enter the Stripe ${label}. ${message}`);
  }
}

/** @param {import('@test-data/purchase-scenario.ts').PurchaseScenario} scenario */
async function prepareCard(scenario) {
  const method = text('Payment method');
  await waitFor(method).toBeVisible().withTimeout(timeoutMs.pageLoad);
  const cardNumber = element(by.label(/^card number$/i));
  if (!(await visible(cardNumber))) await tap(text('Card'));
  await waitFor(cardNumber).toBeVisible().withTimeout(timeoutMs.uiNavigation);
  await waitFor(text(expectedCardTotalText(scenario)))
    .toBeVisible()
    .withTimeout(timeoutMs.uiControl);
  const { number, expiry, cvc } = scenario.testCard;
  await typeCardField(cardNumber, number, 'card number');
  await typeCardField(element(by.label(/^expiration date$/i)), expiry.replace('/', ''), 'expiry');
  await typeCardField(await nativeField('CVC'), cvc, 'security code');
  await tap(method);
  await waitFor(processOrder).toBeVisible().withTimeout(timeoutMs.uiNavigation);
  const { enabled } = await waitForHittable(processOrder, 'Process order', timeoutMs.uiControl);
  assert.ok(enabled, 'Process order must be enabled after card entry.');
}

/**
 * @param {Extract<import('@config/purchase-settings.ts').PurchaseCustomer, {mode: 'guest'}>} customer
 * @param {import('@test-data/purchase-scenario.ts').PurchaseScenario} scenario
 * @returns {Promise<{submit: () => Promise<true>}>}
 */
async function preparePointOfSalePurchase(customer, scenario) {
  await openSignedOutBuyerLogin();
  const started = performance.now();
  await submitNativeLogin(
    requiredSetting('SHOWPASS_ORGANIZER_EMAIL', 'Point of sale'),
    requiredSetting('SHOWPASS_ORGANIZER_PASSWORD', 'Point of sale'),
  );
  await openDashboard();
  const dashboardReady = performance.now();
  process.stdout.write(
    `Organizer dashboard reached in ${((dashboardReady - started) / 1000).toFixed(1)}s from credential entry.\n`,
  );
  await openOrganizerDestination(pointOfSaleDestination);
  await searchForEvent(scenario.eventName);
  console.log(`Point of sale opened ${scenario.eventName} from search.`);
  await addTickets(scenario.ticketName, scenario.quantity);
  console.log(`Point of sale cart contains ${scenario.quantity} ${scenario.ticketName} ticket.`);
  await enterPurchaser(customer.name, customer.email);
  await prepareCard(scenario);
  process.stdout.write(
    `Process order ready ${((performance.now() - dashboardReady) / 1000).toFixed(1)}s after reaching the Dashboard.\n`,
  );
  return {
    async submit() {
      await processOrder.tap();
      await waitFor(text('Purchase was successful')).toBeVisible().withTimeout(timeoutMs.orderFinalization);
      return true;
    },
  };
}

module.exports = { preparePointOfSalePurchase };
