const { describe, it } = require('@jest/globals');
const { waitFor } = require('detox');
const { projectModule } = require('@detox/project.cjs');
const { openSignedOutBuyerLogin, submitNativeLogin, text } = require('@detox/native.cjs');
/** @type {typeof import('@config/local-env.ts')} */
const { requiredSetting } = projectModule('@config/local-env.ts');
/** @type {typeof import('@config/test-settings.ts')} */
const { timeoutMs } = projectModule('@config/test-settings.ts');

describe('Native buyer sign-in', () => {
  it(
    'submits credentials and opens the authenticated Account screen',
    async () => {
      const email = requiredSetting('SHOWPASS_CUSTOMER_EMAIL', 'native sign-in');
      const password = requiredSetting('SHOWPASS_CUSTOMER_PASSWORD', 'native sign-in');
      await openSignedOutBuyerLogin();
      await submitNativeLogin(email, password);
      await waitFor(text('Personal info')).toBeVisible().withTimeout(timeoutMs.customerLogin);
    },
    timeoutMs.mochaSmoke,
  );
});
