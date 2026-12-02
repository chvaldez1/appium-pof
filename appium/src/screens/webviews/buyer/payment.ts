import assert from 'node:assert/strict';
import { $, $$, browser } from '@wdio/globals';
import { timeoutMs } from '@config/test-settings.ts';
import { expectedCardTotalText, type PurchaseScenario } from '@test-data/purchase-scenario.ts';
import {
  advanceToPayment,
  checkoutCardholder,
  checkoutCardMethod,
  checkoutContinue,
  checkoutProgress,
  checkoutStep,
  checkoutTermsCheckbox,
  checkoutTermsLink,
  refundProtectionOptOut,
  refundProtectionSection,
} from '@purchase/checkout.ts';

class PaymentWebviewPage {
  get termsLink() {
    return $(checkoutTermsLink);
  }

  get creditCardOption() {
    return $(
      `//*[self::button or self::label or @role="button"][normalize-space(.)="${checkoutCardMethod}"]`,
    );
  }

  get cardholderName() {
    return $(checkoutCardholder);
  }

  get manualAddress() {
    return $('//button[contains(normalize-space(.),"Enter address manually")]');
  }

  get completeTransactionButtons() {
    return $$('button[data-testid="checkout-summary-complete-transaction"]');
  }

  get orderStatus() {
    return $('[data-testid="order-status"]');
  }

  get transactionId() {
    return $('[data-testid="order-status-transaction-id"]');
  }

  async readConfirmedTransactionId(): Promise<string | undefined> {
    if (
      !(await this.orderStatus.isDisplayed()) ||
      !/order confirmed/i.test(await this.orderStatus.getText())
    ) {
      return undefined;
    }
    if (!(await this.transactionId.isDisplayed())) return undefined;
    return (await this.transactionId.getText()).trim() || undefined;
  }

  addressField(id: string) {
    return $(`#checkout_billing_address_form_info_home_address_${id}`);
  }

  async advanceToPayment(): Promise<void> {
    await advanceToPayment(
      async (previous) => {
        let step = previous;
        await browser.waitUntil(
          async () => {
            const active = checkoutStep(
              await browser.execute(
                (selector) => document.querySelector(selector)?.getAttribute('data-testid') ?? null,
                checkoutProgress,
              ),
            );
            if (active) step = active;
            return step !== previous;
          },
          { timeout: timeoutMs.customerLogin, timeoutMsg: `Checkout did not advance from ${previous}.` },
        );
        return step;
      },
      async () => {
        let button: WebdriverIO.Element | undefined;
        await browser.waitUntil(
          async () => {
            for (const item of await $$(checkoutContinue)) {
              if ((await item.isDisplayed()) && (await item.isEnabled())) {
                button = item;
                return true;
              }
            }
            return false;
          },
          { timeout: timeoutMs.uiNavigation, timeoutMsg: 'No enabled checkout Continue button.' },
        );
        assert.ok(button, 'No enabled checkout Continue button.');
        await button.click();
      },
    );
  }

  async chooseCreditCard(): Promise<void> {
    await this.termsLink.waitForDisplayed({ timeout: timeoutMs.uiNavigation });
    const termsCheckbox = $(checkoutTermsCheckbox);
    const termsLabel = await termsCheckbox.parentElement();
    await termsLabel.scrollIntoView();
    if (!(await termsCheckbox.isSelected())) {
      await termsLabel.click();
      await browser.waitUntil(() => termsCheckbox.isSelected(), {
        timeout: timeoutMs.uiControl,
        timeoutMsg: 'The event terms checkbox did not become selected.',
      });
    }

    const protectionSection = $(refundProtectionSection);
    if (await protectionSection.isDisplayed()) await protectionSection.scrollIntoView();

    let declineAvailable = false;
    try {
      await browser.waitUntil(
        async () => {
          if ((await this.cardholderName.isDisplayed()) || (await this.creditCardOption.isDisplayed())) {
            return true;
          }
          declineAvailable =
            (await browser.execute(refundProtectionOptOut, null, refundProtectionSection, false)) ===
            'available';
          return declineAvailable;
        },
        { timeout: timeoutMs.uiNavigation },
      );
    } catch (error) {
      const blocker = await browser.execute(() => {
        const section = document.querySelector('#checkout-section-payment');
        const text = section?.textContent ?? '';
        const pending = [
          'Complete your information to continue',
          'Complete Shipping Address to continue',
          'Complete Refund Protection to continue',
        ].find((message) => text.toLowerCase().includes(message.toLowerCase()));
        return pending ?? (section ? 'Payment section is present.' : 'Payment section is missing.');
      });
      throw new Error(`Credit card did not become available. ${blocker}`, { cause: error });
    }

    if (declineAvailable) {
      assert.equal(
        await browser.execute(refundProtectionOptOut, null, refundProtectionSection, true),
        'selected',
        'The Refund Protection decline option was no longer available.',
      );
    }
    if (!(await this.cardholderName.isDisplayed())) {
      await this.creditCardOption.waitForDisplayed({ timeout: timeoutMs.uiNavigation });
      await this.creditCardOption.scrollIntoView();
      await this.creditCardOption.click();
    }
    await this.cardholderName.waitForDisplayed({ timeout: timeoutMs.uiNavigation });
  }

  async prepare(scenario: PurchaseScenario) {
    await this.manualAddress.scrollIntoView();
    await this.manualAddress.click();
    const address = scenario.billingAddress;
    for (const [id, value] of [
      ['street_name', address.street],
      ['unit_number', address.unit],
      ['city', address.city],
    ] as const) {
      await this.addressField(id).waitForDisplayed({ timeout: timeoutMs.uiControl });
      await this.addressField(id).scrollIntoView();
      await this.addressField(id).setValue(value);
    }
    await this.addressField('country').selectByVisibleText(address.country);
    await this.addressField('province').selectByVisibleText(address.province);
    await this.addressField('postal').scrollIntoView();
    await this.addressField('postal').setValue(address.postal);

    const submitSelector = 'button[data-testid="checkout-summary-complete-transaction"]';
    const submitIndex = await browser.execute(
      (selector: string) =>
        [...document.querySelectorAll<HTMLButtonElement>(selector)].findIndex((button) => {
          const style = getComputedStyle(button);
          const rect = button.getBoundingClientRect();
          return (
            style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0
          );
        }),
      submitSelector,
    );
    assert.ok(submitIndex >= 0, 'The mobile Complete transaction button is missing.');
    const submit = (await this.completeTransactionButtons)[submitIndex];
    await submit.scrollIntoView();
    assert.ok(
      (await $('body').getText()).includes(`${expectedCardTotalText(scenario)} CAD`),
      'Review the final total before payment.',
    );
    await submit.waitForEnabled({ timeout: timeoutMs.uiControl });

    return {
      submitOnce: async (): Promise<void> => {
        const clicked = await browser.execute(
          (selector, index) => {
            const button = document.querySelectorAll<HTMLButtonElement>(selector)[index];
            if (!button || button.matches(':disabled, [aria-disabled="true"]')) return false;
            button.click();
            return true;
          },
          submitSelector,
          submitIndex,
        );
        assert.ok(clicked, 'Complete transaction was unavailable when the payment was submitted.');
      },
    };
  }
}

export const paymentWebviewPage = new PaymentWebviewPage();
