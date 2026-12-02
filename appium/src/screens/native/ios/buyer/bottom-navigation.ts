import { $ } from '@wdio/globals';
import { timeoutMs } from '@config/test-settings.ts';

class BuyerBottomBar {
  tab(name: 'Account') {
    return $(`//XCUIElementTypeButton[contains(@name," ${name}")]`);
  }

  async open(name: 'Account'): Promise<void> {
    await this.tab(name).waitForDisplayed({ timeout: timeoutMs.uiNavigation });
    await this.tab(name).click();
  }
}

export const buyerBottomBar = new BuyerBottomBar();
