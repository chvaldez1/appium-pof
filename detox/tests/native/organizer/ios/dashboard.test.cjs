const { describe, it } = require('@jest/globals');
const { device } = require('detox');
const { projectModule } = require('@detox/project.cjs');
const { openSignedOutBuyerLogin, submitNativeLogin, visible } = require('@detox/native.cjs');
const {
  dashboard,
  organizations,
  dashboardEntry,
  openDashboard,
  openOrganizerDestination,
} = require('@detox/organizer.cjs');
/** @type {typeof import('@config/local-env.ts')} */
const { requiredSetting } = projectModule('@config/local-env.ts');
/** @type {typeof import('@config/test-settings.ts')} */
const { timeoutMs } = projectModule('@config/test-settings.ts');
/** @type {typeof import('@test-data/organizer-navigation.ts')} */
const { organizerDestinations } = projectModule('@test-data/organizer-navigation.ts');

describe('iPhone Organizer Dashboard', () => {
  it(
    'opens all eight Dashboard destinations',
    async () => {
      if (
        !(await visible(dashboard)) &&
        !(await visible(organizations)) &&
        !(await visible(dashboardEntry))
      ) {
        const email = requiredSetting('SHOWPASS_ORGANIZER_EMAIL', 'Dashboard navigation');
        const password = requiredSetting('SHOWPASS_ORGANIZER_PASSWORD', 'Dashboard navigation');
        await openSignedOutBuyerLogin();
        await submitNativeLogin(email, password);
      }
      for (const [index, destination] of organizerDestinations.entries()) {
        if (index > 0) await device.launchApp({ newInstance: true });
        await openDashboard();
        await openOrganizerDestination(destination);
      }
    },
    timeoutMs.mochaSmoke * organizerDestinations.length,
  );
});
