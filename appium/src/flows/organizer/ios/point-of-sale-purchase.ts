import { openOrganizerDashboard } from '@flows/organizer/ios/open-dashboard.ts';
import { organizerDashboardPage } from '@screens/native/ios/organizer/dashboard.ts';
import { pointOfSalePage } from '@screens/native/ios/organizer/point-of-sale.ts';
import { pointOfSalePaymentPage } from '@screens/native/ios/organizer/point-of-sale-payment.ts';
import { pointOfSaleDestination } from '@test-data/organizer-navigation.ts';
import { expectedCardTotalText, type PurchaseScenario } from '@test-data/purchase-scenario.ts';
import type { PurchaseCustomer } from '@config/purchase-settings.ts';

export async function preparePointOfSalePurchase(
  customer: Extract<PurchaseCustomer, { mode: 'guest' }>,
  scenario: PurchaseScenario,
): Promise<{ submit: () => Promise<true> }> {
  await openOrganizerDashboard({ allowLogin: true });
  await organizerDashboardPage.open(pointOfSaleDestination);
  await pointOfSalePage.searchForEvent(scenario.eventName);
  console.log(`Point of sale opened ${scenario.eventName} from search.`);
  await pointOfSalePage.addTickets(scenario.ticketName, scenario.quantity);
  console.log(`Point of sale cart contains ${scenario.quantity} ${scenario.ticketName} ticket.`);
  await pointOfSalePage.enterPurchaser(customer.name, customer.email, scenario.quantity);
  const { number, expiry, cvc } = scenario.testCard;
  await pointOfSalePaymentPage.prepareCard(number, expiry, cvc, expectedCardTotalText(scenario));
  return { submit: () => pointOfSalePaymentPage.submit() };
}
