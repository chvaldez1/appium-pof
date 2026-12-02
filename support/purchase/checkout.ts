export const checkoutProgress = '#checkout-progress-bar [aria-current="step"]';
export const checkoutContinue = '[data-testid="checkout-summary-continue"]';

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
