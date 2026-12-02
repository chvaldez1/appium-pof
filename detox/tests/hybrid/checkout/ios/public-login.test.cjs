const { describe, it } = require('@jest/globals');
const { projectModule } = require('@detox/project.cjs');
const { preparePublicPurchase } = require('@detox/purchase.cjs');
/** @type {typeof import('@purchase/run.ts')} */
const { runPublicPurchase } = projectModule('@purchase/run.ts');
/** @type {typeof import('@config/test-settings.ts')} */
const { timeoutMs } = projectModule('@config/test-settings.ts');

describe('Public signed-in checkout', () => {
  it(
    'buys and verifies one Adult ticket in Beta test mode',
    async () => {
      await runPublicPurchase('login', preparePublicPurchase);
    },
    timeoutMs.mochaPurchase,
  );
});
