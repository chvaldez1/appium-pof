import { browser, expect } from '@wdio/globals';
import { openOrganizerDashboard } from '@flows/organizer/ios/open-dashboard.ts';
import { organizerDashboardPage } from '@screens/native/ios/organizer/dashboard.ts';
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
      await expect(organizerDashboardPage.screen(destination)).toBeDisplayed({
        wait: timeoutMs.uiNavigation,
      });
      if (destination.content) {
        await expect(organizerDashboardPage.content(destination)).toBeDisplayed({ wait: timeoutMs.pageLoad });
      }
    }
  });
});
