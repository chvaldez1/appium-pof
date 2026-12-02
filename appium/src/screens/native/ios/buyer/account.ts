import { $ } from '@wdio/globals';
import { timeoutMs } from '@config/test-settings.ts';

class BuyerAccountPage {
  get login() {
    return $('~Login');
  }

  get personalInfo() {
    return $('~Personal info');
  }

  get signOutAction() {
    return $('~Sign out');
  }

  async signOut(): Promise<void> {
    await this.signOutAction.scrollIntoView({ direction: 'down' });
    await this.signOutAction.click();
    await $('~Are you sure you want to logout of Showpass?').waitForDisplayed({
      timeout: timeoutMs.uiControl,
    });
    await this.signOutAction.click();
  }

  async openLogin(): Promise<void> {
    await this.login.waitForDisplayed({ timeout: timeoutMs.uiNavigation });
    await this.login.click();
  }
}

export const buyerAccountPage = new BuyerAccountPage();
