import assert from 'node:assert/strict';
import { $, browser } from '@wdio/globals';
import { timeoutMs } from '@config/test-settings.ts';
import { guestCheckoutSelectors } from '@purchase/checkout.ts';

class GuestCheckoutWebviewPage {
  get start() {
    return $(guestCheckoutSelectors.start);
  }

  get continueButton() {
    return $(guestCheckoutSelectors.continue);
  }

  get confirmEmail() {
    return $(guestCheckoutSelectors.confirmEmail);
  }

  async enterDetails(guest: { name: string; email: string; phone: string }): Promise<void> {
    await this.start.waitForDisplayed({ timeout: timeoutMs.uiNavigation });
    await this.start.scrollIntoView();
    await this.start.click();

    for (const field of ['name', 'email', 'phone'] as const) {
      const input = $(guestCheckoutSelectors[field]);
      await input.waitForDisplayed({ timeout: timeoutMs.uiControl });
      await input.scrollIntoView();
      await input.setValue(guest[field]);
    }

    await this.continueButton.scrollIntoView();
    await this.continueButton.waitForEnabled({ timeout: timeoutMs.uiControl });
    await this.continueButton.click();
    await this.confirmEmail.waitForDisplayed({ timeout: timeoutMs.uiControl });
    const confirmed = await browser.execute((selector) => {
      const button = document.querySelector<HTMLButtonElement>(selector);
      if (!button || button.disabled) return false;
      button.click();
      return true;
    }, guestCheckoutSelectors.confirmEmail);
    assert.ok(confirmed, 'The guest email confirmation button was unavailable.');
  }
}

export const guestCheckoutWebviewPage = new GuestCheckoutWebviewPage();
