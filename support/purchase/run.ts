import assert from 'node:assert/strict';
import { getPurchaseItems, listPurchaseInvoices, signInForInvoiceReads } from '@purchase/invoices.ts';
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

type PreparePointOfSalePurchase = (
  customer: Extract<PurchaseCustomer, { mode: 'guest' }>,
  scenario: PurchaseScenario,
) => Promise<{ submit: () => Promise<true>; cashTotalCents?: number }>;

export async function runPublicPurchase(mode: CheckoutMode, prepare: PreparePurchase): Promise<void> {
  await runPurchase(mode, 'Public checkout', adultTicketPurchase.expectedPublicSource, prepare);
}

export async function runPointOfSalePurchase(
  prepare: PreparePointOfSalePurchase,
  expectedSource: string = adultTicketPurchase.expectedMobileBoxOfficeSource,
): Promise<void> {
  await runPurchase('guest', 'Mobile Point of Sale', expectedSource, (customer, scenario) => {
    assert.equal(customer.mode, 'guest');
    return prepare(customer, scenario);
  });
}

async function runPurchase(
  mode: CheckoutMode,
  label: string,
  expectedSource: string,
  prepare: (
    customer: PurchaseCustomer,
    scenario: PurchaseScenario,
  ) => Promise<{ submit: () => Promise<string | true | undefined>; cashTotalCents?: number }>,
): Promise<void> {
  requireBetaEnvironment(label);
  const scenario = adultTicketPurchase;
  assertRateCard(scenario);
  const { customer, credentials } = readPublicPurchaseInputs(mode);
  const { email } = customer;
  const createdAfter = new Date(Date.now() - invoiceSearchLookbackMs);
  const request = await signInForInvoiceReads(credentials);
  const existing = await listPurchaseInvoices(scenario.venueId, email, request);
  assert.equal(
    existing.filter((invoice) => invoice.email?.toLowerCase() === email.toLowerCase()).length,
    0,
    'Use a fresh buyer email so this test can identify one new order.',
  );

  const runTag = purchaseRunTag();
  preparePurchaseRun(runTag);
  const prepared = await prepare(customer, scenario);
  if (isPurchaseDryRun()) {
    console.log(`${label}: dry run complete; payment was not submitted.`);
    return;
  }

  // Kept locally even if payment succeeds but later UI/API verification fails.
  const { cashTotalCents } = prepared;
  writePurchaseRunMarker({ runTag, email, startedAt: createdAfter.toISOString(), cashTotalCents });
  console.log(`${label}: submitting one test payment.`);
  let confirmation: string | true | undefined;
  let checkoutError: unknown;
  try {
    confirmation = await prepared.submit();
  } catch (error) {
    checkoutError = error;
  }
  console.log(`${label}: verifying the saved order and issued ticket.`);
  const invoice = await waitForVerifiedInvoice({
    email,
    createdAfter,
    expectedSource,
    scenario,
    cashTotalCents,
    request,
  });
  const result = {
    transactionId: invoice.transaction_id,
    venueId: invoice.venue_id,
    customerTotal: invoice.final_amount,
    source: invoice.purchase_source_platform,
    paymentType: invoice.payment_type,
    cardLast4: invoice.card_last4,
    chargeIdPresent: Boolean(invoice.charge_id),
    uiConfirmed: confirmation === true || confirmation === invoice.transaction_id,
    ticketIssued: false,
  };
  writePurchaseResult(runTag, result);
  assertPurchaseItem(await getPurchaseItems(invoice, request), scenario);
  await waitForIssuedTicket(invoice, scenario, request);
  result.ticketIssued = true;
  writePurchaseResult(runTag, result);
  if (checkoutError) throw checkoutError;
  assert.ok(result.uiConfirmed, 'The app must confirm the saved order.');
  console.log(`${label}: order and issued ticket verified.`);
}
