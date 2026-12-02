import assert from 'node:assert/strict';
import { getPurchaseItems, listPurchaseInvoices } from '@purchase/invoices.ts';
import {
  assertPurchaseItem,
  assertRateCard,
  waitForIssuedTicket,
  waitForVerifiedInvoice,
} from '@purchase/verify.ts';
import { adultTicketPurchase, type PurchaseScenario } from '@test-data/purchase-scenario.ts';
import { preparePurchaseRun, writePurchaseRunMarker, writePurchaseResult } from '@purchase/artifacts.ts';
import {
  isPurchaseDryRun,
  purchaseRunTag,
  readPublicPurchaseInputs,
  type CheckoutMode,
  type PurchaseCustomer,
} from '@config/purchase-settings.ts';
import { invoiceSearchLookbackMs } from '@config/test-settings.ts';
import { requireBetaEnvironment } from '@config/environments.ts';

type PreparePurchase = (
  customer: PurchaseCustomer,
  scenario: PurchaseScenario,
) => Promise<{ submit: () => Promise<string | undefined> }>;

export async function runPublicPurchase(mode: CheckoutMode, prepare: PreparePurchase): Promise<void> {
  requireBetaEnvironment('the public purchase test');
  const scenario = adultTicketPurchase;
  assertRateCard(scenario);
  const { customer, credentials } = readPublicPurchaseInputs(mode);
  const { email } = customer;
  const createdAfter = new Date(Date.now() - invoiceSearchLookbackMs);
  const existing = await listPurchaseInvoices(email, credentials);
  assert.equal(
    existing.filter((invoice) => invoice.email?.toLowerCase() === email.toLowerCase()).length,
    0,
    'Use a fresh buyer email so this test can identify one new order.',
  );

  const runTag = purchaseRunTag();
  preparePurchaseRun(runTag);
  const prepared = await prepare(customer, scenario);
  if (isPurchaseDryRun()) {
    console.log('Public checkout: dry run complete; payment was not submitted.');
    return;
  }

  // Kept locally even if payment succeeds but later UI/API verification fails.
  writePurchaseRunMarker({ runTag, email, startedAt: createdAfter.toISOString() });
  console.log('Public checkout: submitting one test payment.');
  let transactionId: string | undefined;
  let checkoutError: unknown;
  try {
    transactionId = await prepared.submit();
  } catch (error) {
    checkoutError = error;
  }
  console.log('Public checkout: verifying the saved order and issued ticket.');
  const invoice = await waitForVerifiedInvoice({
    email,
    createdAfter,
    expectedSource: scenario.expectedPublicSource,
    scenario,
    credentials,
  });
  const result = {
    transactionId: invoice.transaction_id,
    venueId: invoice.venue_id,
    customerTotal: invoice.final_amount,
    source: invoice.purchase_source_platform,
    cardLast4: invoice.card_last4,
    chargeIdPresent: Boolean(invoice.charge_id),
    uiConfirmed: transactionId === invoice.transaction_id,
    ticketIssued: false,
  };
  writePurchaseResult(runTag, result);
  assertPurchaseItem(await getPurchaseItems(invoice, credentials), scenario);
  await waitForIssuedTicket(invoice, credentials, scenario);
  result.ticketIssued = true;
  writePurchaseResult(runTag, result);
  if (checkoutError) throw checkoutError;
  assert.equal(
    transactionId,
    invoice.transaction_id,
    'The order shown in the app must match the saved transaction.',
  );
  console.log('Public checkout: order and issued ticket verified.');
}
