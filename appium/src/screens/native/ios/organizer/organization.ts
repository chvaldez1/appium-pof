import { $, browser } from '@wdio/globals';
import { timeoutMs } from '@config/test-settings.ts';
import { enterIosText } from '@support/input/ios-text-input.ts';

class OrganizationSelectionPage {
  get title() {
    return $('~Select organization');
  }

  async openMainMenu(): Promise<void> {
    await $('~menu-icon-button').click();
  }

  get search() {
    return $(
      '//XCUIElementTypeTextField[contains(@name,"Search organization") or @value="Search organization"]',
    );
  }

  organization(name: string) {
    return $(`-ios predicate string:name == "list-item-avatar" AND label == ${JSON.stringify(name)}`);
  }

  async select(name: string, allowMissing = false): Promise<boolean> {
    await this.title.waitForDisplayed({ timeout: timeoutMs.uiNavigation });
    if (!(await this.organization(name).isDisplayed())) {
      await this.search.waitForDisplayed({ timeout: timeoutMs.uiNavigation });
      await enterIosText(await this.search, name);
      if (await browser.isKeyboardShown()) {
        await browser.execute('mobile: hideKeyboard', { keys: ['search', 'Search'] });
      }
    }
    const notFound = `The organization ${name} was not listed.`;
    const found = await this.organization(name)
      .waitForDisplayed({
        timeout: allowMissing ? timeoutMs.uiControl : timeoutMs.uiNavigation,
        timeoutMsg: notFound,
      })
      .catch((error: unknown) => {
        if (!allowMissing || !(error instanceof Error) || error.message !== notFound) throw error;
        return false;
      });
    if (!found) return false;
    await this.organization(name).click();
    return true;
  }
}

export const organizationSelectionPage = new OrganizationSelectionPage();
