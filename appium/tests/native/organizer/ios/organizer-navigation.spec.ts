import { browser, expect } from '@wdio/globals';
import { openOrganizerDashboard } from '@flows/organizer/ios/open-dashboard.ts';
import { organizerDashboardPage } from '@screens/native/ios/organizer/dashboard.ts';
import { manageEventsWebviewPage } from '@screens/webviews/organizer/manage-events.ts';
import { organizerDestinations } from '@test-data/organizer-navigation.ts';
import { appId, timeoutMs } from '@config/test-settings.ts';

describe('iPhone organizer dashboard navigation', () => {
  it('opens all eight Dashboard destinations', async function () {
    this.timeout(timeoutMs.mochaSmoke * organizerDestinations.length);
    await openOrganizerDashboard({ allowLogin: true });
    for (const [index, destination] of organizerDestinations.entries()) {
      if (index > 0) {
        await browser.terminateApp(appId);
        await openOrganizerDashboard({ allowLogin: false });
      }
      console.log(`Checking Dashboard destination ${destination.tile}.`);
      await organizerDashboardPage.open(destination);
      if (destination.tile === 'Manage events') {
        // Beta can open the event list in native UI or in a WebView.
        const nativeContent = organizerDashboardPage.content(destination);
        await browser.waitUntil(
          async () =>
            (await nativeContent.isDisplayed()) || (await organizerDashboardPage.webView.isDisplayed()),
          {
            timeout: timeoutMs.pageLoad,
            timeoutMsg: 'Manage events did not show the native list or a WebView.',
          },
        );
        if (!(await nativeContent.isDisplayed())) await manageEventsWebviewPage.waitForUpcomingEvents();
      } else if (destination.content) {
        await expect(organizerDashboardPage.content(destination)).toBeDisplayed({ wait: timeoutMs.pageLoad });
      }
    }
  });
});
