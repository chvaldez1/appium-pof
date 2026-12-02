import { expect } from '@wdio/globals';
import { requiredSetting } from '@config/local-env.ts';
import { openPersonalBuyerAccount } from '@flows/buyer/ios/open-personal-account.ts';
import { buyerAccountPage } from '@screens/native/ios/buyer/account.ts';

describe('Showpass buyer sign-in', () => {
  it('signs in and opens the authenticated Account screen', async () => {
    await openPersonalBuyerAccount({
      email: requiredSetting('SHOWPASS_CUSTOMER_EMAIL', 'buyer sign-in'),
      password: requiredSetting('SHOWPASS_CUSTOMER_PASSWORD', 'buyer sign-in'),
      signOutFirst: true,
    });
    await expect(buyerAccountPage.personalInfo).toBeDisplayed();
    await expect(buyerAccountPage.login).not.toBeDisplayed();
  });
});
