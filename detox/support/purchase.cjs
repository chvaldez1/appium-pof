const assert = require('node:assert/strict');
const { by, element, expect, waitFor, web } = require('detox');
const { setTimeout: delay } = require('node:timers/promises');
const { openEvent, eventWebView } = require('@detox/event.cjs');
const { submitNativeLogin } = require('@detox/native.cjs');
const { projectModule } = require('@detox/project.cjs');
const { buyTickets } = require('@test-data/event-webview.json');
/** @type {typeof import('@config/test-settings.ts')} */
const { timeoutMs, pollIntervalMs } = projectModule('@config/test-settings.ts');
/** @type {typeof import('@test-data/purchase-scenario.ts')} */
const { expectedCardTotalText } = projectModule('@test-data/purchase-scenario.ts');
/** @type {typeof import('@purchase/checkout.ts')} */
const {
  advanceToPayment,
  checkoutCardholder,
  checkoutCardMethod,
  checkoutContinue,
  checkoutProgress,
  checkoutStep,
  checkoutTermsCheckbox,
  checkoutTermsLink,
  guestCheckoutSelectors,
  checkoutLoginSelectors,
  refundProtectionOptOut,
  refundProtectionSection,
} = projectModule('@purchase/checkout.ts');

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
  let lastError;
  do {
    try {
      const value = await read();
      if (value !== undefined) return value;
    } catch (error) {
      // Views can be replaced during navigation. Retry reads only.
      lastError = error;
    }
    const remaining = deadline - Date.now();
    if (remaining > 0) await delay(Math.min(remaining, pollIntervalMs.webview));
  } while (Date.now() < deadline);
  throw new Error(`Timed out waiting for ${description}.`, { cause: lastError });
}

/** @param {string} selector @param {string} [label] */
async function findControl(selector, label = '') {
  const index = await html.runScript(
    (/** @type {HTMLElement} */ root, /** @type {string} */ query, /** @type {string} */ text) =>
      String(
        Array.from(root.querySelectorAll(query)).findIndex(
          (element) =>
            element.getClientRects().length > 0 &&
            getComputedStyle(element).visibility === 'visible' &&
            !element.matches(':disabled, [aria-disabled="true"]') &&
            (!text || element.textContent?.trim().toLowerCase() === text.toLowerCase()),
        ),
      ),
    [selector, label],
  );
  const position = Number(index);
  assert.ok(Number.isInteger(position), 'Detox WebView script did not return a control index.');
  return position < 0 ? undefined : dom(selector).atIndex(position);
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
  const input = await control(selector);
  try {
    const status = await input.runScript(
      (/** @type {HTMLInputElement} */ field, /** @type {string} */ text) => {
        const valueDescriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
        if (!valueDescriptor?.set) return 'unsupported';
        field.focus();
        valueDescriptor.set.call(field, text);
        field.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
        field.blur();
        return field.value.trim() ? 'filled' : 'empty';
      },
      [value],
    );
    assert.equal(status, 'filled');
  } catch {
    throw new Error(`Could not enter ${label}.`);
  }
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

/** @param {'cardNumber' | 'cardExpiry' | 'cardCvc'} name @param {string} label @param {string} value */
async function fillCardField(name, label, value) {
  await (await control(testId(`stripe-element-${name}`))).scrollToView();
  const field = page.element(by.web.label(label)).asSecured();
  await waitForPage(async () => {
    await expect(field).toExist();
    return true;
  }, label);
  try {
    await field.tap();
  } catch {
    throw new Error(`Detox could not focus the secure field for ${label}.`);
  }
  try {
    await field.typeText(value, false);
  } catch {
    throw new Error(`Detox could not type into the secure field for ${label}.`);
  }
}

/** @param {string} selector @param {string} label */
async function selectAddressOption(selector, label) {
  const select = await control(selector);
  const selected = await select.runScript(
    (/** @type {HTMLSelectElement} */ element, /** @type {string} */ labelText) => {
      const option = Array.from(element.options).find((candidate) => candidate.text.trim() === labelText);
      if (!option) return 'option missing';
      element.value = option.value;
      element.dispatchEvent(new Event('change', { bubbles: true }));
      return element.selectedOptions[0]?.text.trim() || 'no option selected';
    },
    [label],
  );
  assert.equal(selected, label, `Could not select ${label} in the billing form.`);
}

/** @param {import('@test-data/purchase-scenario.ts').PurchaseScenario} scenario */
async function openCheckout(scenario) {
  await openEvent(scenario);
  await press('button', buyTickets);

  const quantities = 'input[aria-label="Enter a quantity"]';
  const ticketRow = `[data-testid^=${JSON.stringify(`${scenario.ticketName}-quantity-`)}]`;
  const selectedQuantity = await control(`${ticketRow} ${quantities}`);
  /** @type {() => Promise<number>} */
  const selectedTotal = async () => {
    // Detox's iOS bridge omits a bare zero. Read quantity as text to preserve an empty basket.
    const total = await html.runScript(
      (/** @type {HTMLElement} */ root, /** @type {string} */ query) =>
        String(
          Array.from(root.querySelectorAll(query))
            .filter((input) => input.getClientRects().length > 0)
            .reduce((sum, input) => sum + Number(/** @type {HTMLInputElement} */ (input).value), 0),
        ),
      [quantities],
    );
    const quantity = Number(total);
    assert.ok(Number.isSafeInteger(quantity), 'Detox WebView did not return the basket quantity.');
    return quantity;
  };
  assert.equal(await selectedTotal(), 0, 'Start with an empty basket.');
  for (let count = 0; count < scenario.quantity; count += 1) {
    await press(`${ticketRow} [aria-label="Increment item quantity"]`);
  }
  assert.equal(
    Number(await selectedQuantity.runScript((/** @type {HTMLInputElement} */ input) => input.value)),
    scenario.quantity,
  );
  assert.equal(await selectedTotal(), scenario.quantity);
  await press(
    [
      testId('detail-page-modal-checkout'),
      testId('cart-summary-footer-checkout-button'),
      testId('cart-summary-footer-open-checkout-button'),
    ].join(', '),
  );
  await waitForCheckout(new URL(scenario.eventUrl).origin);
  await waitForBodyText(expectedCardTotalText(scenario));
}

/** @param {import('@config/purchase-settings.ts').PurchaseCustomer} customer */
async function identifyBuyer(customer) {
  if (customer.mode === 'guest') {
    await press(guestCheckoutSelectors.start);
    await fill(guestCheckoutSelectors.name, customer.name, 'the guest name');
    await fill(guestCheckoutSelectors.email, customer.email, 'the guest email');
    await fill(guestCheckoutSelectors.phone, customer.phone, 'the guest phone');
    await press(guestCheckoutSelectors.continue);
    const confirmEmail = await control(guestCheckoutSelectors.confirmEmail);
    await confirmEmail.runScript((/** @type {HTMLButtonElement} */ button) => button.click());
    return;
  }

  const emailLoginButton = await findControl('button', checkoutLoginSelectors.emailOption);
  const emailField = await findControl(checkoutLoginSelectors.email);
  if (emailField || emailLoginButton) {
    if (emailLoginButton && !emailField) await emailLoginButton.tap();
    await fill(checkoutLoginSelectors.email, customer.email, 'the buyer email');
    await fill(checkoutLoginSelectors.password, customer.password, 'the buyer password');
    await press(checkoutLoginSelectors.submit);
  } else {
    await press(checkoutLoginSelectors.submit);
    await submitNativeLogin(customer.email, customer.password);
    await waitFor(element(eventWebView)).toBeVisible().withTimeout(timeoutMs.customerLogin);
  }
}

/** @param {import('@test-data/purchase-scenario.ts').PurchaseScenario} scenario */
async function preparePayment(scenario) {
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

  await control(checkoutTermsLink);
  const termsCheckbox = page.element(by.web.xpath(checkoutTermsCheckbox));
  const termsAccepted = async () =>
    (await termsCheckbox.runScript((/** @type {HTMLInputElement} */ input) =>
      input.checked ? 'checked' : 'unchecked',
    )) === 'checked';
  if (!(await termsAccepted())) {
    const termsLabel = page.element(by.web.xpath(`${checkoutTermsCheckbox}/parent::*`));
    await termsLabel.runScript((/** @type {HTMLElement} */ label) => label.click());
    await waitForPage(
      async () => ((await termsAccepted()) ? true : undefined),
      'the event terms to be accepted',
    );
  }
  const protectionSection = await findControl(refundProtectionSection);
  if (protectionSection) await protectionSection.scrollToView();

  const paymentReadiness = await waitForPage(async () => {
    if (
      (await findControl(checkoutCardholder)) ||
      (await findControl('button, label, [role="button"]', checkoutCardMethod))
    ) {
      return 'card-ready';
    }
    const choice = await html.runScript(refundProtectionOptOut, [refundProtectionSection, false]);
    return choice === 'available' ? 'offer-ready' : undefined;
  }, 'the payment method or the option to decline Refund Protection');
  if (paymentReadiness === 'offer-ready') {
    assert.equal(
      await html.runScript(refundProtectionOptOut, [refundProtectionSection, true]),
      'selected',
      'The Refund Protection decline option was no longer available.',
    );
  }
  if (!(await findControl(checkoutCardholder))) {
    await press('button, label, [role="button"]', checkoutCardMethod);
  }
  await fill(checkoutCardholder, scenario.testCard.nameOnCard, 'the cardholder name');
  await fillCardField('cardNumber', 'Credit or debit card number', scenario.testCard.number);
  await fillCardField('cardExpiry', 'Credit or debit card expiration date', scenario.testCard.expiry);
  await fillCardField('cardCvc', 'Credit or debit card CVC/CVV', scenario.testCard.cvc);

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
}

/**
 * @param {import('@config/purchase-settings.ts').PurchaseCustomer} customer
 * @param {import('@test-data/purchase-scenario.ts').PurchaseScenario} scenario
 */
async function preparePublicPurchase(customer, scenario) {
  await openCheckout(scenario);
  await identifyBuyer(customer);
  await preparePayment(scenario);

  const submit = await control(testId('checkout-summary-complete-transaction'));
  await submit.scrollToView();
  return {
    async submit() {
      await submit.runScript((/** @type {HTMLButtonElement} */ button) => button.click());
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
