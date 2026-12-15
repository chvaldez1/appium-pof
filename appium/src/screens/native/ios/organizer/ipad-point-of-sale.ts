import { $, $$, browser } from '@wdio/globals';
import { timeoutMs } from '@config/test-settings.ts';
import { enterIosText } from '@support/input/ios-text-input.ts';
import { xpathLiteral } from '@support/selectors/xpath-literal.ts';

class IpadPointOfSalePage {
  get tickets() {
    return $('~Tickets');
  }

  get cart() {
    return $('~Cart');
  }

  get search() {
    return $('//XCUIElementTypeTextField[@name="Search" or @value="Search"]');
  }

  event(name: string) {
    return $(
      `(//XCUIElementTypeOther[@accessible="true" and contains(@name,${xpathLiteral(` ${name} `)}) and contains(@name," available ")])[last()]`,
    );
  }

  continueWith(quantity: number) {
    return $(`~Continue  |   ${quantity}`);
  }

  cartItem(name: string, quantity: number) {
    return $(`~${quantity}x ${name}`);
  }

  get receiptDelivery() {
    return $('~Receipt delivery');
  }

  get purchaserEmail() {
    return $('//XCUIElementTypeTextField[@name="Email address" or @value="Email address"]');
  }

  get purchaserName() {
    return $('//XCUIElementTypeTextField[@name="Purchaser name" or @value="Purchaser name"]');
  }

  get emailLabel() {
    return $('//XCUIElementTypeStaticText[@name="Email address"]');
  }

  get paymentMethod() {
    return $('~Payment method');
  }

  get cashPreset() {
    return $('~Cash preset');
  }

  get total() {
    return $('//XCUIElementTypeStaticText[@name="Total"]/following-sibling::XCUIElementTypeStaticText[1]');
  }

  get purchaseComplete() {
    return $('~Purchase complete');
  }

  checkout(quantity: number) {
    return $(`~Checkout  |   ${quantity}`);
  }

  async searchForEvent(name: string): Promise<void> {
    await this.tickets.waitForDisplayed({ timeout: timeoutMs.pageLoad });
    await this.cart.waitForDisplayed({ timeout: timeoutMs.uiNavigation });
    const tabs = await this.tickets.getLocation();
    const tabSize = await this.tickets.getSize();
    const cart = await this.cart.getLocation();
    // The unlabeled search icon sits before the calendar and access-code icons in the left pane.
    await browser.execute('mobile: tap', { x: cart.x - 131, y: Math.round(tabs.y + tabSize.height / 2) });
    await this.search.waitForDisplayed({ timeout: timeoutMs.uiControl });
    await enterIosText(this.search, name);
    if (await browser.isKeyboardShown()) {
      await browser.execute('mobile: hideKeyboard', { keys: ['Search', 'search'] });
    }
    const result = this.event(name);
    await result.waitForDisplayed({ timeout: timeoutMs.pageLoad });
    const row = await result.getLocation();
    // The title is above the inventory controls inside the event card.
    await browser.execute('mobile: tap', { x: row.x + 160, y: row.y + 55 });
    try {
      await result.waitForDisplayed({ reverse: true, timeout: timeoutMs.uiControl });
    } catch {
      await result.click();
      await result.waitForDisplayed({ reverse: true, timeout: timeoutMs.uiNavigation });
    }
  }

  async selectTicket(name: string, quantity: number): Promise<void> {
    const title = $(`~${name}`);
    await title.waitForDisplayed({ timeout: timeoutMs.pageLoad });
    const ticket = await title.getLocation();
    const cart = await this.cart.getLocation();
    const inputs = await $$('-ios class chain:**/XCUIElementTypeTextField').map(async (field) => ({
      field,
      location: await field.getLocation(),
    }));
    const input = inputs
      .filter(({ location }) => location.x < cart.x && location.y >= ticket.y)
      .sort((first, second) => first.location.y - second.location.y)[0];
    if (!input) throw new Error(`The iPad quantity field for ${name} was not found.`);
    const size = await input.field.getSize();
    for (let count = 0; count < quantity; count += 1) {
      // QuantitySelector places its 36-point plus button 12 points to the right of the input.
      await browser.execute('mobile: tap', {
        x: Math.round(input.location.x + size.width + 30),
        y: Math.round(input.location.y + size.height / 2),
      });
    }
    await browser.waitUntil(async () => (await input.field.getAttribute('value')) === String(quantity), {
      timeout: timeoutMs.uiControl,
      timeoutMsg: `The ${name} quantity did not update to ${quantity}.`,
    });
  }

  async continueToPayment(quantity: number, name: string, email: string): Promise<void> {
    await this.continueWith(quantity).waitForEnabled({ timeout: timeoutMs.uiNavigation });
    await this.continueWith(quantity).click();
    await this.receiptDelivery.waitForDisplayed({ timeout: timeoutMs.pageLoad });
    const noDeliveryOptions = await $$('~None').filter(async (option) => option.isDisplayed());
    if (noDeliveryOptions.length !== 2) {
      throw new Error('Expected None options for both ticket and receipt delivery.');
    }
    for (const option of noDeliveryOptions) await option.click();
    if (await this.purchaserName.isDisplayed()) await enterIosText(this.purchaserName, name);
    await enterIosText(this.purchaserEmail, email);
    if (await browser.isKeyboardShown()) {
      await this.emailLabel.click();
      await browser.waitUntil(async () => !(await browser.isKeyboardShown()), {
        timeout: timeoutMs.uiControl,
        timeoutMsg: 'The iPad purchaser keyboard did not dismiss.',
      });
    }
    const next = this.continueWith(quantity);
    await next.waitForEnabled({ timeout: timeoutMs.uiNavigation });
    const { x, y } = await next.getLocation();
    const { width, height } = await next.getSize();
    // Tap the visible footer after the keyboard releases focus.
    await browser.execute('mobile: tap', { x: Math.round(x + width / 2), y: Math.round(y + height / 2) });
    await this.paymentMethod.waitForDisplayed({ timeout: timeoutMs.pageLoad });
  }

  async selectCash(): Promise<void> {
    await $('~Cash').click();
    await this.cashPreset.waitForDisplayed({ timeout: timeoutMs.uiNavigation });
  }

  async chooseCashPreset(amount: number): Promise<void> {
    await $(`~$${amount}`).click();
  }

  async submit(quantity: number): Promise<true> {
    await this.checkout(quantity).click();
    await this.purchaseComplete.waitForDisplayed({ timeout: timeoutMs.orderFinalization });
    return true;
  }
}

export const ipadPointOfSalePage = new IpadPointOfSalePage();
