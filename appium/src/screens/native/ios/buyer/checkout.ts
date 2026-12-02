import { $, browser } from '@wdio/globals';
import { timeoutMs } from '@config/test-settings.ts';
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

  get email() {
    return $('//XCUIElementTypeTextField[@name="Email address"]');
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
