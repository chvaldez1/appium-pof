const assert = require('node:assert/strict');
const { by, expect, web } = require('detox');
const { setTimeout: delay } = require('node:timers/promises');
const { openEvent, eventWebView } = require('@detox/event.cjs');
const { fillPrivate } = require('@detox/native.cjs');
const { projectModule } = require('@detox/project.cjs');
const { buyTickets } = require('@test-data/event-webview.json');
/** @type {typeof import('@config/test-settings.ts')} */
const { timeoutMs, pollIntervalMs } = projectModule('@config/test-settings.ts');
/** @type {typeof import('@test-data/purchase-scenario.ts')} */
const { expectedCardTotalText } = projectModule('@test-data/purchase-scenario.ts');
/** @type {typeof import('@purchase/checkout.ts')} */
const { advanceToPayment, checkoutContinue, checkoutProgress, checkoutStep } =
  projectModule('@purchase/checkout.ts');

const page = web(eventWebView);
const html = page.element(by.web.tag('html'));

/** @param {string} selector */
const dom = (selector) => page.element(by.web.cssSelector(selector));
/** @param {string} name */
const testId = (name) => `[data-testid="${name}"]`;

/**
 * @template T
 * @param {() => Promise<T | undefined>} read
 * @param {string} description
 * @param {number} [timeout]
 * @returns {Promise<T>}
 */
async function waitForPage(read, description, timeout = timeoutMs.pageLoad) {
  const deadline = Date.now() + timeout;
  do {
    try {
      const value = await read();
      if (value !== undefined) return value;
    } catch {
      // Views can be replaced during navigation. Retry reads only.
    }
    const remaining = deadline - Date.now();
    if (remaining > 0) await delay(Math.min(remaining, pollIntervalMs.webview));
  } while (Date.now() < deadline);
  throw new Error(`Timed out waiting for ${description}.`);
}

/** @param {string} selector @param {string} [label] */
async function findControl(selector, label = '') {
  const index = await html.runScript(
    (/** @type {HTMLElement} */ root, /** @type {string} */ query, /** @type {string} */ text) =>
      Array.from(root.querySelectorAll(query)).findIndex(
        (element) =>
          element.getClientRects().length > 0 &&
          getComputedStyle(element).visibility === 'visible' &&
          !element.matches(':disabled, [aria-disabled="true"]') &&
          (!text || element.textContent?.trim().toLowerCase() === text.toLowerCase()),
      ),
    [selector, label],
  );
  return index < 0 ? undefined : dom(selector).atIndex(index);
}

/** @param {string} selector @param {string} [label] */
async function control(selector, label) {
  return waitForPage(() => findControl(selector, label), label || selector);
}

/** @param {string} selector @param {string} [label] */
async function press(selector, label) {
  await (await control(selector, label)).tap();
}

/** @param {string} selector @param {string} value @param {string} label */
async function fill(selector, value, label) {
  await fillPrivate(await control(selector), value, label);
}

/** @param {string} origin */
async function waitForCheckout(origin) {
  await waitForPage(async () => {
    const address = new URL(await html.getCurrentUrl());
    if (address.origin === origin && /^\/checkout\/?$/.test(address.pathname)) return true;
    return undefined;
  }, 'the Beta checkout page');
}

/** @param {string} expected */
async function waitForBodyText(expected) {
  await waitForPage(async () => {
    return (await dom('body').getText()).includes(expected) ? true : undefined;
  }, expected);
}

/** @param {string} label @param {string} value */
async function fillCardField(label, value) {
  const field = page.element(by.web.label(label)).asSecured();
  await waitForPage(async () => {
    await expect(field).toExist();
    return true;
  }, label);
  await fillPrivate(field, value, label);
}

/** @param {string} selector @param {string} label */
async function selectAddressOption(selector, label) {
  const select = await control(selector);
  const selected = await select.runScript(
    (/** @type {HTMLSelectElement} */ element, /** @type {string} */ labelText) => {
      const option = Array.from(element.options).find((candidate) => candidate.text.trim() === labelText);
      if (!option) return false;
      element.value = option.value;
      element.dispatchEvent(new Event('change', { bubbles: true }));
      return element.value === option.value;
    },
    [label],
  );
  assert.equal(selected, true, `Could not select ${label} in the billing form.`);
}

/**
 * @param {import('@config/purchase-settings.ts').PurchaseCustomer} customer
 * @param {import('@test-data/purchase-scenario.ts').PurchaseScenario} scenario
 */
async function preparePublicPurchase(customer, scenario) {
  await openEvent(scenario);
  await press('button', buyTickets);

  const quantities = 'input[aria-label="Enter a quantity"]';
  const ticketRow = `[data-testid^=${JSON.stringify(`${scenario.ticketName}-quantity-`)}]`;
  const selectedQuantity = await control(`${ticketRow} ${quantities}`);
  /** @type {() => Promise<number>} */
  const selectedTotal = () =>
    html.runScript(
      (/** @type {HTMLElement} */ root, /** @type {string} */ query) =>
        Array.from(root.querySelectorAll(query))
          .filter((input) => input.getClientRects().length > 0)
          .reduce((sum, input) => sum + Number(/** @type {HTMLInputElement} */ (input).value), 0),
      [quantities],
    );
  assert.equal(await selectedTotal(), 0, 'Start with an empty basket.');
  for (let count = 0; count < scenario.quantity; count += 1) {
    await press(`${ticketRow} [aria-label="Increment item quantity"]`);
  }
  assert.equal(
    await selectedQuantity.runScript((/** @type {HTMLInputElement} */ input) => Number(input.value)),
    scenario.quantity,
  );
  assert.equal(await selectedTotal(), scenario.quantity);
  await press(
    [testId('cart-summary-footer-checkout-button'), testId('cart-summary-footer-open-checkout-button')].join(
      ', ',
    ),
  );
  await waitForCheckout(new URL(scenario.eventUrl).origin);
  await waitForBodyText(expectedCardTotalText(scenario));

  if (customer.mode === 'guest') {
    await press(testId('continue-as-guest-button'));
    await fill(testId('full-name-input'), customer.name, 'the guest name');
    await fill(testId('email-address-input'), customer.email, 'the guest email');
    await fill('input[placeholder="Phone number"]', customer.phone, 'the guest phone');
    await press(testId('submit-guest-form-button'));
    await press(testId('confirm-email-button'));
  } else {
    const email = testId('email-address-input');
    const emailLoginButton = await findControl('button', 'Log in with Email');
    if (emailLoginButton && !(await findControl(email))) await emailLoginButton.tap();
    await fill(email, customer.email, 'the buyer email');
    await fill(testId('password-input'), customer.password, 'the buyer password');
    await press(testId('log-in-button'));
  }

  await advanceToPayment(
    (previous) =>
      waitForPage(
        async () => {
          const id = await html.runScript(
            (/** @type {HTMLElement} */ root, /** @type {string} */ selector) =>
              root.querySelector(selector)?.getAttribute('data-testid') ?? null,
            [checkoutProgress],
          );
          const step = checkoutStep(id);
          return step === previous ? undefined : step;
        },
        `checkout to advance from ${previous}`,
        timeoutMs.customerLogin,
      ),
    () => press(checkoutContinue),
  );

  const terms = await control(testId('checkout-summary-terms-and-conditions'));
  const accepted = await terms.runScript((/** @type {HTMLElement} */ link) => {
    // The terms link and its checkbox are siblings within one event's terms row.
    let row = link.parentElement;
    while (row && row !== link.ownerDocument.body) {
      const checkbox = row.querySelector('input[type="checkbox"]');
      if (checkbox instanceof HTMLInputElement) {
        if (!checkbox.checked && !checkbox.disabled) checkbox.click();
        return checkbox.checked;
      }
      row = row.parentElement;
    }
    return false;
  });
  assert.ok(accepted, 'The event terms checkbox did not become selected.');
  await press('button, label, [role="button"]', 'Credit card');
  await fill(testId('manual-card-entry-name'), scenario.testCard.nameOnCard, 'the cardholder name');
  await fillCardField('Credit or debit card number', scenario.testCard.number);
  await fillCardField('Credit or debit card expiration date', scenario.testCard.expiry);
  await fillCardField('Credit or debit card CVC/CVV', scenario.testCard.cvc);

  await press('button', 'Enter address manually');
  const address = scenario.billingAddress;
  const prefix = '#checkout_billing_address_form_info_home_address_';
  await fill(`${prefix}street_name`, address.street, 'the billing street');
  await fill(`${prefix}unit_number`, address.unit, 'the billing unit');
  await fill(`${prefix}city`, address.city, 'the billing city');
  await selectAddressOption(`${prefix}country`, address.country);
  await selectAddressOption(`${prefix}province`, address.province);
  await fill(`${prefix}postal`, address.postal, 'the billing postal code');

  await waitForBodyText(`${expectedCardTotalText(scenario)} CAD`);
  const submit = await control(testId('checkout-summary-complete-transaction'));
  return {
    async submit() {
      await submit.tap();
      return waitForPage(
        async () => {
          const status = await dom(testId('order-status')).getText();
          if (!/order confirmed/i.test(status)) return undefined;
          const id = (await dom(testId('order-status-transaction-id')).getText()).trim();
          return id || undefined;
        },
        'the order confirmation',
        timeoutMs.orderFinalization,
      );
    },
  };
}

module.exports = { preparePublicPurchase };
