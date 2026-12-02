import assert from 'node:assert/strict';
import { $, browser } from '@wdio/globals';
import { pauseMs, timeoutMs } from '@config/test-settings.ts';
import { expectedCardTotalText, type PurchaseScenario } from '@test-data/purchase-scenario.ts';
import { enterIosText } from '@support/input/ios-text-input.ts';
import type { CheckoutScenario } from '@test-data/fixtures.ts';

class IosGuestCheckoutPage {
  async waitForTotal(
    scenario: Pick<CheckoutScenario, 'expectedCardTotalCents' | 'ticketName'>,
  ): Promise<void> {
    await browser.waitUntil(
      async () => (await browser.getPageSource()).includes(expectedCardTotalText(scenario)),
      {
        timeout: timeoutMs.uiNavigation,
        timeoutMsg: `${scenario.ticketName} card total must be ${expectedCardTotalText(scenario)}.`,
      },
    );
  }

  get continueAsGuest() {
    return $('//XCUIElementTypeButton[@name="Continue as guest"]');
  }

  get fullName() {
    return $('//XCUIElementTypeTextField[@name="Full name"]');
  }

  get email() {
    return $('//XCUIElementTypeTextField[@name="Email address"]');
  }

  get phone() {
    return $('//XCUIElementTypeTextField[@placeholderValue="Phone number"]');
  }

  get continueButton() {
    return $('//XCUIElementTypeButton[@name="Continue"]');
  }

  get confirmButton() {
    return $('//XCUIElementTypeButton[@name="Confirm"]');
  }

  get terms() {
    return $(
      '//XCUIElementTypeStaticText[@name="I accept the"]/parent::XCUIElementTypeOther/preceding-sibling::XCUIElementTypeOther[1]//XCUIElementTypeSwitch',
    );
  }

  get creditCardMethod() {
    return $('//XCUIElementTypeButton[@name="Credit card"]');
  }

  get cardholderName() {
    return $('//XCUIElementTypeTextField[@placeholderValue="Name on card"]');
  }

  get cardNumber() {
    return $('//XCUIElementTypeTextField[@name="Credit or debit card number"]');
  }

  get cardExpiry() {
    return $('//XCUIElementTypeTextField[@name="Credit or debit card expiration date"]');
  }

  get cardCvc() {
    return $('//XCUIElementTypeTextField[@name="Credit or debit card CVC/CVV"]');
  }

  get password() {
    return $('//XCUIElementTypeSecureTextField[@name="Password"]');
  }

  get logIn() {
    return $('//XCUIElementTypeButton[@name="Log in"]');
  }

  async startGuest(): Promise<void> {
    await browser.execute('mobile: swipe', { direction: 'up' });
    await this.continueAsGuest.waitForDisplayed({ timeout: timeoutMs.uiControl });
    await this.continueAsGuest.click();
  }

  async enterGuestDetails(guest: { name: string; email: string; phone: string }): Promise<void> {
    assert.ok(guest.name && guest.email && guest.phone, 'Guest name, email, and phone are required.');
    await this.startGuest();
    await browser.pause(pauseMs.guestForm);
    await enterIosText(await this.fullName, guest.name);
    await enterIosText(await this.email, guest.email);
    // The phone control applies a country mask; native clearValue is not reliable here.
    await this.phone.setValue(guest.phone);
    await this.continueButton.waitForEnabled({ timeout: timeoutMs.uiControl });
    await this.continueButton.click();
    await this.confirmButton.waitForDisplayed({ timeout: timeoutMs.uiControl });
    await this.confirmButton.click();
  }

  async chooseCreditCard(): Promise<void> {
    await this.terms.waitForDisplayed({ timeout: timeoutMs.uiControl });
    await this.terms.click();
    await browser.execute('mobile: swipe', { direction: 'up' });
    await this.creditCardMethod.click();
    await browser.pause(pauseMs.cardMethod);
    await browser.execute('mobile: swipe', { direction: 'up' });
  }

  async fillCard(card: PurchaseScenario['testCard']): Promise<void> {
    await enterIosText(await this.cardholderName, card.nameOnCard);
    await this.cardNumber.setValue(card.number);
    await this.cardExpiry.setValue(card.expiry);
    await this.cardCvc.setValue(card.cvc);
  }

  async signInCustomer(email: string, password: string): Promise<void> {
    await this.email.waitForDisplayed({ timeout: timeoutMs.uiNavigation });
    await enterIosText(await this.email, email);
    await this.password.setValue(password);
    await this.logIn.click();
  }
}

export const iosGuestCheckoutPage = new IosGuestCheckoutPage();
