import { $ } from '@wdio/globals';
import { timeoutMs } from '@config/test-settings.ts';
import { xpathLiteral } from '@support/selectors/xpath-literal.ts';
import { enterIosText } from '@support/input/ios-text-input.ts';
import eventWebview from '@test-data/event-webview.json' with { type: 'json' };

class IosExplorePage {
  get searchButton() {
    return $(`~${eventWebview.searchPrompt}`);
  }
  get searchField() {
    return $(`//XCUIElementTypeTextField[@placeholderValue=${xpathLiteral(eventWebview.searchPrompt)}]`);
  }
  get searchSubmit() {
    return $('//XCUIElementTypeButton[@name="Search"]');
  }
  eventBanner(name: string) {
    return $(
      `//XCUIElementTypeOther[contains(@name,"banner") and contains(@name,${xpathLiteral(name)}) and @accessible="true"]`,
    );
  }
  async openSearch(): Promise<void> {
    await this.searchButton.waitForDisplayed({ timeout: timeoutMs.uiNavigation });
    await this.searchButton.click();
  }
  async enterEventName(name: string): Promise<void> {
    await enterIosText(await this.searchField, name);
  }
  async submitSearch(): Promise<void> {
    await this.searchSubmit.waitForDisplayed({ timeout: timeoutMs.uiNavigation });
    await this.searchSubmit.waitForEnabled({ timeout: timeoutMs.uiControl });
    await this.searchSubmit.click();
  }
  async openEventResult(name: string): Promise<void> {
    await this.eventBanner(name).waitForDisplayed({ timeout: timeoutMs.uiNavigation });
    await this.eventBanner(name).click();
  }
}

export const iosExplorePage = new IosExplorePage();
