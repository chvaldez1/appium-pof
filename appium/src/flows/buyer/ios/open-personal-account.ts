import assert from 'node:assert/strict';
import { browser } from '@wdio/globals';
import { appId, timeoutMs } from '@config/test-settings.ts';
import { iosLoginPage } from '@screens/native/ios/auth/login.ts';
import { buyerAccountPage } from '@screens/native/ios/buyer/account.ts';
import { buyerBottomBar } from '@screens/native/ios/buyer/bottom-navigation.ts';
import { mainMenuPage } from '@screens/native/ios/main-menu.ts';
import { organizationSelectionPage } from '@screens/native/ios/organizer/organization.ts';
import { dismissPresentIosSystemPrompt } from '@support/permissions/ios-system-prompts.ts';

async function openAccount(state: 'either' | 'signed-in' | 'signed-out'): Promise<void> {
  await browser.waitUntil(
    async () => {
      if (await dismissPresentIosSystemPrompt(browser)) return false;
      if (await buyerAccountPage.personalInfo.isDisplayed()) return state !== 'signed-out';
      if (await organizationSelectionPage.title.isDisplayed()) {
        await organizationSelectionPage.openMainMenu();
      } else if (await mainMenuPage.title.isDisplayed()) {
        await mainMenuPage.openExplore();
      } else if (await buyerBottomBar.tab('Account').isDisplayed()) {
        if (await buyerAccountPage.login.isDisplayed()) return state !== 'signed-in';
        await buyerBottomBar.open('Account');
      }
      return false;
    },
    {
      timeout: timeoutMs.customerLogin,
      timeoutMsg: `The app did not reach the buyer Account screen (expected ${state}).`,
    },
  );
}

export async function openSignedOutBuyerAccount(): Promise<void> {
  await browser.activateApp(appId);
  await openAccount('either');
  if (await buyerAccountPage.personalInfo.isDisplayed()) {
    await buyerAccountPage.signOut();
    await openAccount('signed-out');
  }
}

export async function openPersonalBuyerAccount({
  email,
  password,
  signOutFirst = false,
}: {
  email: string;
  password: string;
  signOutFirst?: boolean;
}): Promise<void> {
  await browser.activateApp(appId);
  await openAccount('either');
  if (signOutFirst && (await buyerAccountPage.personalInfo.isDisplayed())) {
    await buyerAccountPage.signOut();
    await openAccount('signed-out');
  }
  assert.ok(
    await buyerAccountPage.login.isDisplayed(),
    'Start signed out; use RESET_APP=1 to clear the previous simulator session.',
  );
  await buyerAccountPage.openLogin();
  await iosLoginPage.signIn(email, password);
  await openAccount('signed-in');
}
