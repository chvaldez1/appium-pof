import { browser } from '@wdio/globals';
import { iosGuestCheckoutPage } from '@screens/native/ios/buyer/checkout.ts';
import { openEventCheckout } from '@flows/buyer/ios/open-event-checkout.ts';
import type { PurchaseScenario } from '@test-data/purchase-scenario.ts';
import { paymentWebviewPage } from '@screens/webviews/buyer/payment.ts';
import type { PurchaseCustomer } from '@config/purchase-settings.ts';
import { switchToWebview } from '@support/contexts/switch-to-webview.ts';

// UI flow only. The spec owns invoice/ticket verification so another platform can reuse it.
export async function preparePublicPurchase(customer: PurchaseCustomer, scenario: PurchaseScenario) {
  await openEventCheckout({ scenario });
  const origin = new URL(scenario.eventUrl).origin;
  const checkout = () =>
    switchToWebview(browser, {
      matchesUrl: (url) => url.origin === origin && /^\/checkout\/?$/.test(url.pathname),
      description: 'the Beta checkout',
    });
  await checkout();
  await browser.switchContext('NATIVE_APP');
  if (customer.mode === 'guest') {
    await iosGuestCheckoutPage.enterGuestDetails(customer);
  } else {
    await iosGuestCheckoutPage.signInCustomer(customer.email, customer.password);
  }
  await checkout();
  await paymentWebviewPage.advanceToPayment();
  await browser.switchContext('NATIVE_APP');
  await iosGuestCheckoutPage.chooseCreditCard();
  await iosGuestCheckoutPage.fillCard(scenario.testCard);

  await checkout();
  console.log('Public checkout: checking the total before payment.');
  const payment = await paymentWebviewPage.prepare(scenario);
  return {
    async submit() {
      const { transactionId, checkoutError } = await payment.submitOnce();
      if (checkoutError) throw checkoutError;
      return transactionId;
    },
  };
}
