import { browser } from '@wdio/globals';
import { iosTicketPickerPage } from '@screens/native/ios/buyer/ticket-picker.ts';
import { iosGuestCheckoutPage } from '@screens/native/ios/buyer/checkout.ts';
import { openEventDetails } from '@flows/buyer/ios/open-event-details.ts';
import type { CheckoutScenario } from '@test-data/fixtures.ts';
import { eventWebviewPage } from '@screens/webviews/buyer/event.ts';
import { timeoutMs } from '@config/test-settings.ts';

export async function openEventCheckout({ scenario }: { scenario: CheckoutScenario }): Promise<void> {
  const webview = await openEventDetails({ scenario });
  console.log('Public checkout: opening the ticket picker.');
  await eventWebviewPage.openTicketPicker();
  await browser.switchContext('NATIVE_APP');
  try {
    await iosTicketPickerPage.waitForOpen();
  } catch {
    // The first tap can land while the Event WebView is still hydrating.
    await browser.switchContext(webview);
    await eventWebviewPage.openTicketPicker();
    await browser.switchContext('NATIVE_APP');
    await iosTicketPickerPage.waitForOpen(timeoutMs.uiNavigation);
  }
  await iosTicketPickerPage.selectTicket(scenario.ticketName, scenario.quantity);
  await iosTicketPickerPage.openCheckout();
  console.log('Public checkout: waiting for checkout.');
  await iosGuestCheckoutPage.waitForTotal(scenario);
}
