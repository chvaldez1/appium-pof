import { requireBetaEnvironment } from '@config/environments.ts';
import { readPurchaseRunMarker, writePurchaseResult } from '@purchase/artifacts.ts';
import {
  getPurchaseItems,
  listPurchaseInvoices,
  signInForInvoiceReads,
  type OrganizerCredentials,
} from '@purchase/invoices.ts';
import { assertPurchaseItem, selectVerifiedInvoice, waitForIssuedTicket } from '@purchase/verify.ts';
import { adultTicketPurchase, expectedIpadCashSource } from '@test-data/purchase-scenario.ts';

export async function recoverPurchase(
  kind: 'public' | 'pos',
  runTag: string | undefined,
  organizerAccount: () => OrganizerCredentials,
) {
  requireBetaEnvironment('order recovery');
  if (!runTag) throw new Error('Pass the exact appium-<timestamp> purchase run tag.');
  const marker = readPurchaseRunMarker(runTag);
  if (!marker) {
    throw new Error(`No recovery marker exists for ${runTag}; no purchase can be attributed to this run.`);
  }
  const { email, startedAt, cashTotalCents } = marker;
  if (cashTotalCents !== undefined && kind !== 'pos') {
    throw new Error('Recover the iPad cash order with npm run recover:pos.');
  }

  const scenario = adultTicketPurchase;
  const posSource =
    cashTotalCents === undefined ? scenario.expectedMobileBoxOfficeSource : expectedIpadCashSource;
  const expectedSource = kind === 'pos' ? posSource : scenario.expectedPublicSource;
  const request = await signInForInvoiceReads(organizerAccount());
  const invoices = await listPurchaseInvoices(scenario.venueId, email, request);
  const invoice = selectVerifiedInvoice(invoices, {
    email,
    createdAfter: new Date(startedAt),
    expectedSource,
    scenario,
    cashTotalCents,
  });
  if (!invoice) throw new Error('The exact Appium order did not pass invoice verification.');
  assertPurchaseItem(await getPurchaseItems(invoice, request), scenario);
  await waitForIssuedTicket(invoice, scenario, request);

  const result = {
    transactionId: invoice.transaction_id,
    venueId: invoice.venue_id,
    customerTotal: invoice.final_amount,
    source: invoice.purchase_source_platform,
    paymentType: invoice.payment_type,
    cardLast4: invoice.card_last4,
    chargeIdPresent: Boolean(invoice.charge_id),
    refunded: invoice.is_refunded === true,
    adultItems: scenario.expectedLineItems,
    ticketIssued: true,
    uiConfirmed: null,
    verifiedFromApi: true,
  };
  writePurchaseResult(runTag, result);
  return result;
}
