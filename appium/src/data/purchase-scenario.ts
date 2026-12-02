import { calgaryBillingAddress, stripeVisaAccepted } from '@data/static/checkout.ts';
import { appEnvironment, environments } from '@config/environments.ts';
import { baseURL } from '@config/test-settings.ts';
import { comicConAdult } from '@test-data/beta/single-day-events.ts';
import { loadTestData } from '@test-data/fixtures.ts';

export interface PurchaseScenario {
  eventUrl: string;
  eventName: string;
  venueId: number;
  ticketName: string;
  quantity: number;
  expectedOrders: 1;
  expectedLineItems: number;
  organizerFixture: string;
  testCard: {
    nameOnCard: string;
    number: string;
    expiry: string;
    cvc: string;
  };
  billingAddress: {
    street: string;
    unit: string;
    city: string;
    country: string;
    province: string;
    postal: string;
  };
  expectedPublicSource: string;
  expectedMobileBoxOfficeSource: string;
  cardRateCents: Record<string, number>;
  expectedCardTotalCents: number;
}

export type CheckoutScenario = Pick<
  PurchaseScenario,
  'eventName' | 'eventUrl' | 'ticketName' | 'quantity' | 'expectedCardTotalCents'
>;

export function singleDayCheckout(): CheckoutScenario {
  const { slug, eventName, ticketName, expectedCardTotalCents } =
    loadTestData(appEnvironment).events.singleDay;
  return {
    eventUrl: new URL(`${slug}/`, baseURL).href,
    eventName,
    ticketName,
    quantity: 1,
    expectedCardTotalCents,
  };
}

// Compose fixed product and checkout inputs; platform UI stays elsewhere.
export const adultTicketPurchase = {
  ...comicConAdult,
  eventUrl: new URL(`${comicConAdult.slug}/`, environments.beta.siteURL).href,
  expectedOrders: 1,
  expectedLineItems: 1,
  organizerFixture: 'organizationForSystemGatewayPaymentIntent',
  testCard: stripeVisaAccepted,
  billingAddress: calgaryBillingAddress,
  // The native app's embedded checkout records Mobile, even though its UI is a WebView.
  expectedPublicSource: 'psp_mobile',
  expectedMobileBoxOfficeSource: 'psp_mobile_box_office',
} satisfies PurchaseScenario;

export const centsPerDollar = 100;

export function expectedCardTotalText(scenario: Pick<CheckoutScenario, 'expectedCardTotalCents'>): string {
  return `$${(scenario.expectedCardTotalCents / centsPerDollar).toFixed(2)}`;
}
