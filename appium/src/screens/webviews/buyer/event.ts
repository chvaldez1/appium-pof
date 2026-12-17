import assert from 'node:assert/strict';
import { $, browser } from '@wdio/globals';
import { timeoutMs } from '@config/test-settings.ts';
import { xpathLiteral } from '@support/selectors/xpath-literal.ts';
import eventWebview from '@test-data/event-webview.json' with { type: 'json' };

class EventWebviewPage {
  get buyTickets() {
    return $(
      `//button[contains(translate(normalize-space(.),"abcdefghijklmnopqrstuvwxyz","ABCDEFGHIJKLMNOPQRSTUVWXYZ"),${xpathLiteral(eventWebview.buyTickets)})]`,
    );
  }

  async waitForEvent(eventUrl: string): Promise<void> {
    const expected = new URL(eventUrl);
    await browser.waitUntil(
      async () => {
        const actual = new URL(await browser.getUrl());
        return actual.origin === expected.origin && actual.pathname === expected.pathname;
      },
      { timeout: timeoutMs.pageLoad, timeoutMsg: 'The expected event URL did not load.' },
    );
    await this.buyTickets.waitForDisplayed({ timeout: timeoutMs.pageLoad });
  }

  async openTicketPicker(): Promise<void> {
    await this.buyTickets.waitForDisplayed({ timeout: timeoutMs.uiNavigation });
    await this.buyTickets.click();
  }

  async reopenCheckout(quantity: number): Promise<void> {
    let checkout = $('[data-testid="cart-summary-footer-checkout-button"]');
    if (!(await checkout.isDisplayed())) {
      await this.openTicketPicker();
      checkout = $('[data-testid="detail-page-modal-checkout"]');
    }
    await checkout.waitForDisplayed({ timeout: timeoutMs.uiNavigation });
    await checkout.scrollIntoView();
    await checkout.waitForEnabled({ timeout: timeoutMs.uiNavigation });
    const checkoutLabel = (await checkout.getText()).trim();
    assert.equal(
      checkoutLabel.match(/\d+$/)?.[0],
      String(quantity),
      'The existing basket has the wrong quantity.',
    );
    await checkout.click();
  }
}

export const eventWebviewPage = new EventWebviewPage();
