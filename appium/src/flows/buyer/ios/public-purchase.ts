import { browser } from '@wdio/globals';
import { iosGuestCheckoutPage } from '@screens/native/ios/buyer/checkout.ts';
import { openEventCheckout } from '@flows/buyer/ios/open-event-checkout.ts';
import type { PurchaseScenario } from '@test-data/purchase-scenario.ts';
import { paymentWebviewPage } from '@screens/webviews/buyer/payment.ts';
import { guestCheckoutWebviewPage } from '@screens/webviews/buyer/guest-checkout.ts';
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
  if (customer.mode === 'guest') {
    await guestCheckoutWebviewPage.enterDetails(customer);
  } else {
    await browser.switchContext('NATIVE_APP');
    await iosGuestCheckoutPage.signInCustomer(customer.email, customer.password);
    await checkout();
  }
  await paymentWebviewPage.advanceToPayment();
  await paymentWebviewPage.chooseCreditCard();
  await browser.switchContext('NATIVE_APP');
  await iosGuestCheckoutPage.fillCard(scenario.testCard);

  await checkout();
  console.log('Public checkout: checking the total before payment.');
  const payment = await paymentWebviewPage.prepare(scenario);
  return {
    async submit() {
      await payment.submitOnce();
      let transactionId: string | undefined;
      await switchToWebview(browser, {
        matchesUrl: (url) => url.origin === origin && /^\/checkout(?:\/confirmation)?\/?$/.test(url.pathname),
        isReady: async () => {
          transactionId = await paymentWebviewPage.readConfirmedTransactionId();
          return Boolean(transactionId);
        },
        description: 'the order confirmation',
      });
      return transactionId;
    },
  };
}
