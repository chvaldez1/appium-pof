import { browser } from '@wdio/globals';
import { timeoutMs } from '@config/test-settings.ts';
import { iosLoginPage } from '@screens/native/ios/auth/login.ts';
import { buyerBottomBar } from '@screens/native/ios/buyer/bottom-navigation.ts';
import { iosGuestCheckoutPage } from '@screens/native/ios/buyer/checkout.ts';
import { iosEventDetailsPage } from '@screens/native/ios/buyer/event-details.ts';
import { openEventCheckout } from '@flows/buyer/ios/open-event-checkout.ts';
import { openSignedOutBuyerAccount } from '@flows/buyer/ios/open-personal-account.ts';
import type { PurchaseScenario } from '@test-data/purchase-scenario.ts';
import { checkoutLoginWebviewPage } from '@screens/webviews/buyer/checkout-login.ts';
import { eventWebviewPage } from '@screens/webviews/buyer/event.ts';
import { paymentWebviewPage } from '@screens/webviews/buyer/payment.ts';
import { guestCheckoutWebviewPage } from '@screens/webviews/buyer/guest-checkout.ts';
import type { PurchaseCustomer } from '@config/purchase-settings.ts';
import { switchToWebview } from '@support/contexts/switch-to-webview.ts';
import { dismissPresentIosSystemPrompt } from '@support/permissions/ios-system-prompts.ts';

// UI flow only. The spec owns invoice/ticket verification so another platform can reuse it.
export async function preparePublicPurchase(customer: PurchaseCustomer, scenario: PurchaseScenario) {
  if (customer.mode === 'login') {
    await openSignedOutBuyerAccount();
    await buyerBottomBar.open('Explore');
  }
  await openEventCheckout({ scenario });
  const eventUrl = new URL(scenario.eventUrl);
  const { origin } = eventUrl;
  const matchesCheckout = (url: URL) => url.origin === origin && /^\/checkout\/?$/.test(url.pathname);
  const checkout = () =>
    switchToWebview(browser, {
      matchesUrl: matchesCheckout,
      description: 'the Beta checkout',
    });
  await checkout();
  if (customer.mode === 'guest') {
    await guestCheckoutWebviewPage.enterDetails(customer);
  } else {
    await checkoutLoginWebviewPage.openNativeSignIn();
    await browser.switchContext('NATIVE_APP');
    await iosLoginPage.signIn(customer.email, customer.password);
    await browser.waitUntil(
      async () => {
        if (await dismissPresentIosSystemPrompt(browser)) return false;
        return !(await iosLoginPage.welcome.isDisplayed()) && !(await iosLoginPage.password.isDisplayed());
      },
      {
        timeout: timeoutMs.customerLogin,
        timeoutMsg: 'The native Login screen stayed open after submission.',
      },
    );
    const matchesEvent = (url: URL) => url.origin === origin && url.pathname === eventUrl.pathname;
    const checkoutHasAdvanced = async () => {
      const step = await paymentWebviewPage.readCheckoutStep();
      return Boolean(step && step !== 'login');
    };
    let eventDetailsVisible = false;
    await switchToWebview(browser, {
      matchesUrl: (url) => matchesCheckout(url) || (eventDetailsVisible && matchesEvent(url)),
      beforeDiscovery: async () => {
        eventDetailsVisible =
          !(await dismissPresentIosSystemPrompt(browser)) &&
          (await iosEventDetailsPage.buyTickets.isDisplayed());
      },
      isReady: async () => {
        const url = new URL(await browser.getUrl());
        if (matchesEvent(url)) return eventWebviewPage.buyTickets.isDisplayed();
        return matchesCheckout(url) && (await checkoutHasAdvanced());
      },
      description: 'signed-in checkout or the event details after submitting the native login form',
    });
    if (matchesEvent(new URL(await browser.getUrl()))) {
      console.log('Public checkout: reopening the existing basket from the event page.');
      await eventWebviewPage.reopenCheckout(scenario.quantity);
      await switchToWebview(browser, {
        matchesUrl: matchesCheckout,
        beforeDiscovery: () => dismissPresentIosSystemPrompt(browser),
        isReady: checkoutHasAdvanced,
        description: 'signed-in checkout reopened from the event basket',
      });
    }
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
