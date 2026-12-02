const assert = require('node:assert/strict');
const { setTimeout: delay } = require('node:timers/promises');
const { by, element, waitFor } = require('detox');
const { loginButton, welcomeTitle, emailPlaceholder } = require('@test-data/login-screen.json');
const { projectModule } = require('@detox/project.cjs');
/** @type {typeof import('@config/test-settings.ts')} */
const { timeoutMs } = projectModule('@config/test-settings.ts');

/** @param {string} label */
const text = (label) => element(by.text(label));

/** @param {Detox.NativeElement} target */
async function visible(target) {
  try {
    const attributes = await target.getAttributes();
    return 'elements' in attributes ? attributes.elements.some(({ visible }) => visible) : attributes.visible;
  } catch {
    return false;
  }
}

/** @param {Detox.NativeElement} target */
async function tap(target) {
  await waitFor(target).toBeVisible().withTimeout(timeoutMs.uiNavigation);
  await target.tap();
}

/** @param {Detox.NativeElement} target @param {string} label @param {number} [timeout] */
async function waitForHittable(target, label, timeout = timeoutMs.uiNavigation) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const attributes = await target.getAttributes().catch(() => null);
    if (attributes && 'hittable' in attributes && attributes.visible && attributes.hittable) {
      return attributes;
    }
    await delay(250);
  }
  throw new Error(`${label} did not become tappable.`);
}

/** @param {string} placeholder */
async function nativeField(placeholder) {
  const input = element(by.type('UITextField'));
  await waitFor(input).toExist().withTimeout(timeoutMs.uiNavigation);
  const attributes = await input.getAttributes();
  const fields = 'elements' in attributes ? attributes.elements : [attributes];
  const index = fields.findIndex((field) => field.placeholder === placeholder && field.visible);
  assert.ok(index >= 0, `Expected the ${placeholder} input.`);
  return 'elements' in attributes ? input.atIndex(index) : input;
}

/**
 * Detox includes entered text in action descriptions. Keep data out of errors and reports.
 * @param {{replaceText(value: string): Promise<void>}} input
 * @param {string} value
 * @param {string} label
 */
async function fillPrivate(input, value, label) {
  try {
    await input.replaceText(value);
  } catch {
    throw new Error(`Could not enter ${label}.`);
  }
}

/** @param {string} email @param {string} password */
async function submitNativeLogin(email, password) {
  await waitFor(text(welcomeTitle)).toBeVisible().withTimeout(timeoutMs.uiNavigation);
  await fillPrivate(await nativeField(emailPlaceholder), email, 'the sign-in email');
  const passwordInput = await nativeField('Password');
  await fillPrivate(passwordInput, password, 'the password');
  await passwordInput.tapReturnKey();
}

async function openBuyerAccount() {
  const menu = element(by.id('menu-icon-button'));
  if (await visible(menu)) await tap(menu);
  if (await visible(text('Main menu'))) await tap(text('Explore'));
  await tap(text('Account'));
}

async function openSignedOutBuyerLogin() {
  await openBuyerAccount();
  const login = text(loginButton);
  if (await visible(text('Personal info'))) {
    const signOut = text('Sign out');
    if (!(await visible(signOut))) {
      await waitFor(signOut).toBeVisible().whileElement(by.type('UIScrollView')).scroll(280, 'down');
    }
    await signOut.tap();
    await waitFor(text('Are you sure you want to logout of Showpass?'))
      .toBeVisible()
      .withTimeout(timeoutMs.uiNavigation);
    const buttons = await signOut.getAttributes();
    if ('elements' in buttons) {
      const confirmIndex = buttons.elements.findLastIndex(
        (button) => button.visible && (!('hittable' in button) || button.hittable),
      );
      assert.ok(confirmIndex >= 0, 'The Sign out confirmation button is not tappable.');
      await tap(signOut.atIndex(confirmIndex));
    } else {
      await tap(signOut);
    }
    await openBuyerAccount();
  }
  await tap(login);
}

module.exports = {
  text,
  visible,
  tap,
  waitForHittable,
  nativeField,
  fillPrivate,
  submitNativeLogin,
  openBuyerAccount,
  openSignedOutBuyerLogin,
};
