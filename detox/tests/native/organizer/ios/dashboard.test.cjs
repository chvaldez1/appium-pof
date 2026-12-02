const { describe, it } = require('@jest/globals');
const { by, device, element, waitFor } = require('detox');
const { setTimeout: delay } = require('node:timers/promises');
const { projectModule } = require('@detox/project.cjs');
const {
  openSignedOutBuyerLogin,
  submitNativeLogin,
  tap,
  text,
  visible,
  fillPrivate,
  nativeField,
} = require('@detox/native.cjs');
/** @type {typeof import('@config/local-env.ts')} */
const { requiredSetting } = projectModule('@config/local-env.ts');
/** @type {typeof import('@config/test-settings.ts')} */
const { timeoutMs } = projectModule('@config/test-settings.ts');
/** @type {typeof import('@test-data/organizer-navigation.ts')} */
const { organizerDestinations } = projectModule('@test-data/organizer-navigation.ts');

const dashboard = text('What would you like to do?');
const organizations = text('Select organization');
const dashboardEntry = text('Dashboard');

async function openDashboard() {
  const deadline = Date.now() + timeoutMs.pageLoad;
  while (Date.now() < deadline) {
    if (await visible(dashboard)) return;
    if (await visible(organizations)) {
      const name = process.env.SHOWPASS_ORGANIZATION_NAME ?? 'Organization For System Gateway Payment Intent';
      const organization = element(by.id('list-item-avatar').and(by.label(name)));
      if (!(await visible(organization))) {
        const search = await nativeField('Search organization');
        await fillPrivate(search, name, 'the organization name');
        await search.tapReturnKey();
      }
      await tap(organization);
      await waitFor(dashboard).toBeVisible().withTimeout(timeoutMs.uiNavigation);
      return;
    }
    if (await visible(dashboardEntry)) await tap(dashboardEntry);
    else await delay(250);
  }
  throw new Error('The Organizer dashboard did not render.');
}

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
        const tile = text(destination.tile);
        if (!(await visible(tile))) {
          await waitFor(tile).toBeVisible().whileElement(by.type('UIScrollView')).scroll(280, 'down');
        }
        await tile.tap();
        await waitFor(text(destination.screen)).toBeVisible().withTimeout(timeoutMs.uiNavigation);
        if (destination.content) {
          await waitFor(text(destination.content)).toBeVisible().withTimeout(timeoutMs.pageLoad);
        }
      }
    },
    timeoutMs.mochaSmoke * organizerDestinations.length,
  );
});
