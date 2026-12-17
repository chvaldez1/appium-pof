import { $, browser } from '@wdio/globals';
import { timeoutMs } from '@config/test-settings.ts';
import { type OrganizerDestination } from '@test-data/organizer-navigation.ts';
import { dismissPresentIosSystemPrompt } from '@support/permissions/ios-system-prompts.ts';

const tileAccessibilityNames: Record<OrganizerDestination['tile'], string> = {
  'Check in': 'check-in-icon Check in',
  'Point of sale': 'box-office-icon Point of sale',
  'Manage events': 'manage-event-icon Manage events',
  'Event stats': 'event-stats-icon Event stats',
  Employees: 'employees-icon Employees',
  'My stats': 'my-stats-icon My stats',
  Guestlist: 'guestlist-icon Guestlist',
  'Product stats': 'product-stats-icon Product stats',
};

class OrganizerDashboardPage {
  get prompt() {
    return $('~What would you like to do?');
  }

  get webView() {
    return $('//XCUIElementTypeWebView');
  }

  tile(label: OrganizerDestination['tile']) {
    return $(`~${tileAccessibilityNames[label]}`);
  }

  screen(destination: OrganizerDestination) {
    return $(`~${destination.screen}`);
  }

  content(destination: OrganizerDestination) {
    if (!destination.content) throw new Error('This destination has no content marker.');
    return $(`~${destination.tile === 'Check in' ? 'Events Events' : destination.content}`);
  }

  async open(destination: OrganizerDestination): Promise<void> {
    await dismissPresentIosSystemPrompt(browser);
    for (let attempt = 0; attempt < 5 && !(await this.tile(destination.tile).isDisplayed()); attempt += 1) {
      await browser.execute('mobile: scroll', { direction: 'down' });
    }
    await this.tile(destination.tile).waitForDisplayed({ timeout: timeoutMs.uiControl });
    await this.tile(destination.neighbor).waitForDisplayed({ timeout: timeoutMs.uiControl });
    await this.tile(destination.tile).click();
    await browser.waitUntil(
      async () => {
        if (await dismissPresentIosSystemPrompt(browser)) return false;
        return (
          (await this.screen(destination).isDisplayed()) &&
          !(await this.tile(destination.neighbor).isDisplayed())
        );
      },
      {
        timeout: timeoutMs.uiNavigation,
        timeoutMsg: `Tapping ${destination.tile} did not open ${destination.screen}.`,
      },
    );
  }
}

export const organizerDashboardPage = new OrganizerDashboardPage();
