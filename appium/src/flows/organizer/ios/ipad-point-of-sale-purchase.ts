import assert from 'node:assert/strict';
import { expect } from '@wdio/globals';
import type { PurchaseCustomer } from '@config/purchase-settings.ts';
import { timeoutMs } from '@config/test-settings.ts';
import { openOrganizerDashboard } from '@flows/organizer/ios/open-dashboard.ts';
import { organizerDashboardPage } from '@screens/native/ios/organizer/dashboard.ts';
import { ipadPointOfSalePage } from '@screens/native/ios/organizer/ipad-point-of-sale.ts';
import { pointOfSaleDestination } from '@test-data/organizer-navigation.ts';
import { centsPerDollar, type PurchaseScenario } from '@test-data/purchase-scenario.ts';

export async function prepareIpadPointOfSalePurchase(
  customer: Extract<PurchaseCustomer, { mode: 'guest' }>,
  { eventName, ticketName, quantity }: PurchaseScenario,
): Promise<{ cashTotalCents: number; submit: () => Promise<true> }> {
  await openOrganizerDashboard({ allowLogin: true });
  await organizerDashboardPage.open(pointOfSaleDestination);
  await ipadPointOfSalePage.searchForEvent(eventName);
  await ipadPointOfSalePage.selectTicket(ticketName, quantity);
  await expect(ipadPointOfSalePage.cartItem(ticketName, quantity)).toBeDisplayed({
    wait: timeoutMs.uiNavigation,
  });
  console.log(`iPad Point of sale cart contains ${quantity} ${ticketName} ticket.`);
  await ipadPointOfSalePage.continueToPayment(quantity, customer.name, customer.email);
  await ipadPointOfSalePage.selectCash();
  await expect(ipadPointOfSalePage.checkout(quantity)).toBeDisabled({ wait: timeoutMs.uiControl });
  const cashTenderDollars = 30;
  await ipadPointOfSalePage.chooseCashPreset(cashTenderDollars);
  await expect(ipadPointOfSalePage.checkout(quantity)).toBeEnabled({ wait: timeoutMs.uiNavigation });
  const total = await ipadPointOfSalePage.total.getText();
  assert.match(total, /^\$\d+\.\d{2}$/, 'Expected a cash checkout total in dollars.');
  const cashTotalCents = Math.round(Number(total.slice(1)) * centsPerDollar);
  assert.ok(cashTotalCents > 0 && cashTotalCents <= cashTenderDollars * centsPerDollar);
  console.log(`iPad Point of sale cash total ${total}.`);
  return { cashTotalCents, submit: () => ipadPointOfSalePage.submit(quantity) };
}
