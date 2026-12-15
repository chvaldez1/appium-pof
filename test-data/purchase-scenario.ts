import { calgaryBillingAddress, stripeVisaAccepted } from '@test-data/beta/checkout.ts';
import { environments } from '@config/environments.ts';
import { comicConAdult } from '@test-data/beta/single-day-events.ts';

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

// The tablet cash path records the in-person POS source used by the iPad layout.
export const expectedIpadCashSource = 'psp_square_qpos_oauth';

export const centsPerDollar = 100;

export function expectedCardTotalText(scenario: Pick<PurchaseScenario, 'expectedCardTotalCents'>): string {
  return `$${(scenario.expectedCardTotalCents / centsPerDollar).toFixed(2)}`;
}
