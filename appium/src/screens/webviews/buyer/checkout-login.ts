import { $ } from '@wdio/globals';
import { timeoutMs } from '@config/test-settings.ts';
import { checkoutLoginSelectors } from '@purchase/checkout.ts';

class CheckoutLoginWebviewPage {
  get loginButton() {
    return $(checkoutLoginSelectors.submit);
  }

  async openNativeSignIn(): Promise<void> {
    await this.loginButton.waitForDisplayed({ timeout: timeoutMs.uiNavigation });
    await this.loginButton.scrollIntoView();
    await this.loginButton.click();
  }
}

export const checkoutLoginWebviewPage = new CheckoutLoginWebviewPage();
