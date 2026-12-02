const { describe, it } = require('@jest/globals');
const { preparePointOfSalePurchase } = require('@detox/point-of-sale.cjs');
const { projectModule } = require('@detox/project.cjs');

/** @type {typeof import('@purchase/run.ts')} */
const { runPointOfSalePurchase } = projectModule('@purchase/run.ts');
/** @type {typeof import('@config/test-settings.ts')} */
const { timeoutMs } = projectModule('@config/test-settings.ts');

describe('iPhone Point of sale', () => {
  it(
    'completes a Comic Con Adult ticket purchase using the Stripe test card after fresh Organizer sign-in',
    async () => {
      await runPointOfSalePurchase(preparePointOfSalePurchase);
    },
    timeoutMs.mochaPurchase,
  );
});
