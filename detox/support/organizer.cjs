const { by, element, waitFor } = require('detox');
const { setTimeout: delay } = require('node:timers/promises');
const { projectModule } = require('@detox/project.cjs');
const { fillPrivate, nativeField, tap, text, visible, waitForHittable } = require('@detox/native.cjs');

/** @type {typeof import('@config/test-settings.ts')} */
const { timeoutMs } = projectModule('@config/test-settings.ts');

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
      await waitForHittable(organization, 'The Organizer row');
      await organization.tap();
      await waitFor(dashboard).toBeVisible().withTimeout(timeoutMs.uiNavigation);
      return;
    }
    if (await visible(dashboardEntry)) await tap(dashboardEntry);
    else await delay(250);
  }
  throw new Error('The Organizer dashboard did not render.');
}

/** @param {import('@test-data/organizer-navigation.ts').OrganizerDestination} destination */
async function openOrganizerDestination(destination) {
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

module.exports = { dashboard, organizations, dashboardEntry, openDashboard, openOrganizerDestination };
