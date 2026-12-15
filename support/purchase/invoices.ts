import assert from 'node:assert/strict';
import { apiURL, timeoutMs } from '@config/test-settings.ts';

export type OrganizerCredentials = { userEmail: string; userPassword: string };
export type InvoiceRequest = (url: URL, options: RequestInit) => Promise<Response>;

export interface PurchaseInvoice {
  id: number;
  transaction_id: string;
  email: string;
  created: string;
  amount_paid: string | number; // Organizer settlement amount.
  final_amount: string | number;
  items_total_amount: string | number;
  payment_type?: number;
  card_last4: string | null;
  charge_id?: string | null;
  is_refunded?: boolean;
  purchase_source_platform: string;
  venue_id: number;
  venue: number;
}

export interface PurchaseInvoiceItem {
  id: number;
  description: string;
  quantity: number;
  event: { name: string } | null;
  is_voided: boolean | null;
}

function invoiceUrl(path: string): URL {
  return new URL(`/api/venue/${path}`, apiURL);
}

export async function signInForInvoiceReads(
  credentials: OrganizerCredentials,
  request: InvoiceRequest = fetch,
): Promise<InvoiceRequest> {
  assert.ok(credentials.userEmail && credentials.userPassword, 'Organizer credentials are required.');
  const loginUrl = new URL('/api/auth/login/', apiURL);
  const { origin } = loginUrl;
  const response = await request(loginUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: origin,
      Referer: `${origin}/manage/box-office/transactions/`,
    },
    body: JSON.stringify({ email: credentials.userEmail, password: credentials.userPassword }),
    redirect: 'error',
    signal: AbortSignal.timeout(timeoutMs.apiRead),
  });
  if (!response.ok)
    throw new Error(`Organizer sign-in for invoice verification failed (HTTP ${response.status}).`);
  const sessionCookie = response.headers
    .getSetCookie()
    .map((header) => header.split(';', 1)[0])
    .find((cookie) => cookie.startsWith('sessionid='));
  await response.body?.cancel();
  assert.ok(
    sessionCookie && sessionCookie !== 'sessionid=',
    'Organizer sign-in did not set a session cookie.',
  );

  return (url, options) => {
    assert.equal(url.origin, origin, 'Invoice reads must use the organizer sign-in origin.');
    const headers = new Headers(options.headers);
    headers.set('Cookie', sessionCookie);
    return request(url, { ...options, headers, redirect: 'error' });
  };
}

async function readJson(url: URL, request: InvoiceRequest): Promise<unknown> {
  const response = await request(url, {
    method: 'GET',
    signal: AbortSignal.timeout(timeoutMs.apiRead),
  });
  if (!response.ok) throw new Error(`Invoice read failed (HTTP ${response.status}) at ${url.pathname}.`);
  return response.json();
}

function resultsOf<T>(data: unknown): T[] {
  assert.ok(
    data && typeof data === 'object' && 'results' in data && Array.isArray(data.results),
    'Invoice API returned an unexpected list shape.',
  );
  return data.results as T[];
}

export async function listPurchaseInvoices(
  venueId: number,
  email: string,
  request: InvoiceRequest,
): Promise<PurchaseInvoice[]> {
  const url = invoiceUrl(`${venueId}/financials/invoices/`);
  url.searchParams.set('email', email);
  return resultsOf<PurchaseInvoice>(await readJson(url, request));
}

export async function getPurchaseItems(
  invoice: PurchaseInvoice,
  request: InvoiceRequest,
): Promise<PurchaseInvoiceItem[]> {
  const url = invoiceUrl(`${invoice.venue_id}/financials/invoices/items/`);
  url.searchParams.set('invoice', String(invoice.id));
  return resultsOf<PurchaseInvoiceItem>(await readJson(url, request));
}

export async function getPurchaseTicketStatus(
  invoice: PurchaseInvoice,
  request: InvoiceRequest,
): Promise<{ ready: boolean; items: Array<{ event_name?: string; barcode_string?: string }> }> {
  return (await readJson(
    invoiceUrl(`${invoice.venue_id}/financials/invoices/${invoice.transaction_id}/tickets/`),
    request,
  )) as { ready: boolean; items: Array<{ event_name?: string; barcode_string?: string }> };
}
