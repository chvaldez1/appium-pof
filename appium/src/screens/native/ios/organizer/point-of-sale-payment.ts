import { $, browser, expect } from '@wdio/globals';
import { timeoutMs } from '@config/test-settings.ts';

class PointOfSalePaymentPage {
  get method() {
    return $('~Payment method');
  }

  get card() {
    return $('~Card');
  }

  get cardNumber() {
    return $('//XCUIElementTypeTextField[@name="card number" or @label="card number"]');
  }

  get expiry() {
    return $('//XCUIElementTypeTextField[@name="expiration date" or @value="MM/YY"]');
  }

  get cvc() {
    return $('//*[@name="CVC" and (self::XCUIElementTypeTextField or self::XCUIElementTypeSecureTextField)]');
  }

  get keyboard() {
    return $('//XCUIElementTypeKeyboard');
  }

  get keyboardDone() {
    return $('//XCUIElementTypeKeyboard//*[@name="Done" or @name="done"]');
  }

  get processOrder() {
    return $('~Process order');
  }

  get success() {
    return $('~Purchase was successful');
  }

  async prepareCard(number: string, expiry: string, cvc: string, expectedTotal: string): Promise<void> {
    await this.method.waitForDisplayed({ timeout: timeoutMs.pageLoad });
    if (!(await this.cardNumber.isDisplayed())) {
      await this.card.click();
    }
    await this.cardNumber.waitForDisplayed({
      timeout: timeoutMs.uiNavigation,
      timeoutMsg: 'The Mobile Point of Sale manual card form did not open.',
    });
    await expect($(`~${expectedTotal}`)).toBeDisplayed();
    await this.cardNumber.click();
    try {
      await this.cardNumber.addValue(number);
      await this.expiry.waitForDisplayed({ timeout: timeoutMs.uiControl });
      await this.expiry.addValue(expiry.replace('/', ''));
      await this.cvc.waitForDisplayed({ timeout: timeoutMs.uiControl });
      await this.cvc.addValue(cvc);
    } catch {
      // Driver errors from card input can include the value sent to the field.
      throw new Error('Stripe card entry did not complete.');
    }
    if (await this.keyboard.isDisplayed()) {
      if (await this.keyboardDone.isDisplayed()) {
        await this.keyboardDone.click();
      } else {
        await this.method.click();
      }
      await this.keyboard.waitForDisplayed({
        reverse: true,
        timeout: timeoutMs.uiControl,
        timeoutMsg: 'The card keyboard did not close before Process order.',
      });
    }
    const canTapProcessOrder = async () => (await this.processOrder.getAttribute('hittable')) === 'true';
    await browser.waitUntil(canTapProcessOrder, {
      timeout: timeoutMs.uiControl,
      timeoutMsg: 'Process order did not become tappable after card entry.',
    });
    await expect(this.processOrder).toBeEnabled();
  }

  async submit(): Promise<true> {
    console.log('Point of sale: tapping Process order.');
    await this.processOrder.click();
    let paymentError = false;
    await browser.waitUntil(
      async () => {
        if (await this.success.isDisplayed()) return true;
        const alert = await browser.getAlertText().catch(() => '');
        paymentError = /^error\b/i.test(alert.trim());
        return paymentError;
      },
      {
        timeout: timeoutMs.orderFinalization,
        timeoutMsg: 'Point of sale did not show the purchase confirmation.',
      },
    );
    if (paymentError) {
      console.log('Point of sale: Showpass displayed a payment error after Process order.');
      throw new Error('Point of sale reported a payment error. Verify the saved order before retrying.');
    }
    return true;
  }
}

export const pointOfSalePaymentPage = new PointOfSalePaymentPage();
