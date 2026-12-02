import { $, $$, browser } from '@wdio/globals';
import { timeoutMs } from '@config/test-settings.ts';
import { enterIosText } from '@support/input/ios-text-input.ts';
import { xpathLiteral } from '@support/selectors/xpath-literal.ts';

class PointOfSalePage {
  get title() {
    return $('~Point of sale');
  }

  get search() {
    return $('//XCUIElementTypeTextField[@name="Search" or @value="Search"]');
  }

  get searchKey() {
    return $('//XCUIElementTypeKeyboard//XCUIElementTypeButton[@name="Search"]');
  }

  event(name: string) {
    return $(
      `(//XCUIElementTypeOther[@accessible="true" and contains(@name,${xpathLiteral(` ${name} `)}) and contains(@name," available ")])[last()]`,
    );
  }

  ticket(name: string) {
    return $(`~${name}`);
  }

  get addToCart() {
    return $('~Add to cart');
  }

  continueWith(quantity: number) {
    return $(`~Continue  |   ${quantity}`);
  }

  get cartReview() {
    return $('~Cart review');
  }

  get purchaserInfo() {
    return $('~Purchaser info');
  }

  get purchaserName() {
    return $('//XCUIElementTypeTextField[@name="Purchaser name" or @value="Purchaser name"]');
  }

  get purchaserEmail() {
    return $('//XCUIElementTypeTextField[@name="Email address" or @value="Email address"]');
  }

  get acceptTerms() {
    return $('~Accept terms');
  }

  async searchForEvent(name: string): Promise<void> {
    await this.title.waitForDisplayed();
    const location = await this.title.getLocation();
    const size = await this.title.getSize();
    const window = await browser.getWindowSize();
    // The unlabeled search icon is 60 points from the right edge of the iPhone header.
    await browser.execute('mobile: tap', {
      x: window.width - 60,
      y: Math.round(location.y + size.height / 2),
    });
    await this.search.waitForDisplayed({ timeout: timeoutMs.uiControl });
    await enterIosText(this.search, name);
    if (await this.searchKey.isDisplayed()) {
      await this.searchKey.click();
      await browser.waitUntil(async () => !(await browser.isKeyboardShown()), {
        timeout: timeoutMs.uiControl,
        timeoutMsg: 'The Point of sale search keyboard did not dismiss.',
      });
    }
    const result = this.event(name);
    await result.waitForDisplayed({ timeout: timeoutMs.pageLoad });
    const row = await result.getLocation();
    // Open the event at its title, above the inventory controls and left of the share link.
    await browser.execute('mobile: tap', { x: row.x + 125, y: row.y + 45 });
    try {
      await this.addToCart.waitForDisplayed({ timeout: timeoutMs.uiControl });
    } catch (error) {
      if (!(await result.isDisplayed())) throw error;
      // The list can consume the first tap while the search input is losing focus.
      await result.click();
    }
    await this.addToCart.waitForDisplayed({ timeout: timeoutMs.uiNavigation });
    await $(`~${name}`).waitForDisplayed({ timeout: timeoutMs.uiControl });
  }

  async addTickets(name: string, quantity: number): Promise<void> {
    const ticket = this.ticket(name);
    await ticket.waitForDisplayed({ timeout: timeoutMs.uiControl });
    const ticketLocation = await ticket.getLocation();
    // Each ticket card puts its quantity field below its title. The inputs have no accessibility identifiers.
    const inputs = await $$('-ios class chain:**/XCUIElementTypeTextField').map(async (field) => ({
      field,
      y: (await field.getLocation()).y,
    }));
    const field = inputs
      .filter(({ y }) => y > ticketLocation.y)
      .sort((left, right) => left.y - right.y)[0]?.field;
    if (!field) throw new Error(`The quantity field for ${name} was not found.`);
    const location = await field.getLocation();
    const size = await field.getSize();
    for (let count = 0; count < quantity; count += 1) {
      // The unlabeled 36-point plus button sits 12 points to the right of the quantity input.
      await browser.execute('mobile: tap', {
        x: Math.round(location.x + size.width + 30),
        y: Math.round(location.y + size.height / 2),
      });
    }
    await browser.waitUntil(async () => (await field.getAttribute('value')) === String(quantity), {
      timeout: timeoutMs.uiControl,
      timeoutMsg: `The ${name} quantity did not update to ${quantity}.`,
    });
    await this.addToCart.click();
    await this.continueWith(quantity).click();
    await this.cartReview.waitForDisplayed();
    await $(`~${quantity}x ${name}`).waitForDisplayed({ timeout: timeoutMs.uiControl });
    await this.continueWith(quantity).click();
    await this.purchaserInfo.waitForDisplayed();
  }

  async enterPurchaser(name: string, email: string, quantity: number): Promise<void> {
    await this.purchaserName.waitForDisplayed({ timeout: timeoutMs.pageLoad });
    await enterIosText(this.purchaserName, name);
    await enterIosText(this.purchaserEmail, email);
    if (await browser.isKeyboardShown()) {
      await $('//XCUIElementTypeStaticText[@name="Email address"]').click();
      await browser.waitUntil(async () => !(await browser.isKeyboardShown()), {
        timeout: timeoutMs.uiControl,
        timeoutMsg: 'The purchaser form keyboard did not dismiss.',
      });
    }
    if (await this.acceptTerms.isExisting()) {
      await this.acceptTerms.scrollIntoView({
        direction: 'up',
        maxScrolls: 4,
        scrollableElement: await $('//XCUIElementTypeScrollView[@visible="true"]'),
      });
      await this.acceptTerms.click();
      await $('~Accepted').waitForDisplayed({ timeout: timeoutMs.uiControl });
    }
    await this.continueWith(quantity).click();
  }
}

export const pointOfSalePage = new PointOfSalePage();
