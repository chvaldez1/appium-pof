import { $, browser } from '@wdio/globals';
import { baseURL } from '@config/test-settings.ts';
import { switchToWebview } from '@support/contexts/switch-to-webview.ts';

class ManageEventsWebviewPage {
  get title() {
    return $('//h2[normalize-space(.)="Your events"]');
  }

  async waitForUpcomingEvents(): Promise<void> {
    const origin = new URL(baseURL).origin;
    try {
      await switchToWebview(browser, {
        matchesUrl: (url) =>
          url.origin === origin &&
          /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?manage\/events\/?$/i.test(url.pathname) &&
          url.searchParams.get('tab') === 'upcoming',
        isReady: () => this.title.isDisplayed(),
        description: 'the upcoming Manage events page',
      });
    } finally {
      await browser.switchContext('NATIVE_APP');
    }
  }
}

export const manageEventsWebviewPage = new ManageEventsWebviewPage();
