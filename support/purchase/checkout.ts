export const checkoutProgress = '#checkout-progress-bar [aria-current="step"]';
export const checkoutContinue = '[data-testid="checkout-summary-continue"]';
export const checkoutTermsLink = '[data-testid="checkout-summary-terms-and-conditions"]';
export const checkoutTermsCheckbox =
  '//*[@data-testid="checkout-summary-terms-and-conditions"]/ancestor::*[.//input[@type="checkbox"]][1]//input[@type="checkbox"]';
export const checkoutCardholder = '[data-testid="manual-card-entry-name"]';
export const checkoutCardMethod = 'Credit card';
export const refundProtectionSection = '#checkout-section-refundProtection';
export const guestCheckoutSelectors = {
  start: '[data-testid="continue-as-guest-button"]',
  name: '[data-testid="full-name-input"]',
  email: '[data-testid="email-address-input"]',
  phone: 'input[placeholder="Phone number"]',
  continue: '[data-testid="submit-guest-form-button"]',
  confirmEmail: '[data-testid="confirm-email-button"]',
} as const;
export const checkoutLoginSelectors = {
  emailOption: 'Log in with Email',
  email: '[data-testid="email-address-input"]',
  password: '[data-testid="password-input"]',
  submit: '[data-testid="log-in-button"]',
} as const;

export function refundProtectionOptOut(
  root: ParentNode | null,
  sectionSelector: string,
  select: boolean | 'element',
): HTMLElement | 'available' | 'selected' | 'waiting' {
  const section = (root ?? document).querySelector(sectionSelector);
  if (!section) return 'waiting';
  // The provider puts its controls in shadow DOM, which Playwright locators traverse automatically.
  const roots: ParentNode[] = [section];
  for (const scope of roots) {
    const option = scope.querySelector<HTMLElement>('[data-testid="tg-button-opt-out"]');
    if (
      option?.getClientRects().length &&
      getComputedStyle(option).visibility === 'visible' &&
      !option.matches(':disabled, [aria-disabled="true"]')
    ) {
      if (select === 'element') return option;
      if (!select) return 'available';
      option.scrollIntoView({ block: 'center' });
      option.click();
      return 'selected';
    }
    for (const element of scope.querySelectorAll('*')) {
      if (element.shadowRoot) roots.push(element.shadowRoot);
    }
  }
  return 'waiting';
}

export function checkoutStep(testId: string | null | undefined): string | undefined {
  return /^progress-indicator-desktop-(.+)$/.exec(testId ?? '')?.[1];
}

export async function advanceToPayment(
  waitForStepAfter: (previous: string) => Promise<string>,
  continueCheckout: () => Promise<void>,
): Promise<void> {
  let previous = 'login';
  const visited = new Set<string>();
  for (;;) {
    const step = await waitForStepAfter(previous);
    if (step === 'payment') return;
    if ((step !== 'review' && step !== 'addons') || visited.has(step)) {
      throw new Error(`Unexpected checkout step ${step} before payment.`);
    }
    visited.add(step);
    await continueCheckout();
    previous = step;
  }
}
