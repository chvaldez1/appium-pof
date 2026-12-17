import { $, browser } from '@wdio/globals';
import { appId, applicationState, timeoutMs } from '@config/test-settings.ts';
import { enterIosText } from '@support/input/ios-text-input.ts';
import { xpathLiteral } from '@support/selectors/xpath-literal.ts';
import loginScreen from '@test-data/login-screen.json' with { type: 'json' };

class IosLoginPage {
  get welcome() {
    return $(`~${loginScreen.welcomeTitle}`);
  }

  get email() {
    return $(
      `//XCUIElementTypeTextField[contains(@name,"Email") or @value=${xpathLiteral(loginScreen.emailPlaceholder)}]`,
    );
  }

  get password() {
    return $('//XCUIElementTypeSecureTextField[contains(@name,"Password") or @value="Password"]');
  }

  get form() {
    return $('//XCUIElementTypeScrollView[.//XCUIElementTypeSecureTextField[contains(@name,"Password")]]');
  }

  get submit() {
    return $(`~${loginScreen.loginButton}`);
  }

  get keyboardGo() {
    return $('//XCUIElementTypeKeyboard//*[@name="Go" or @name="go" or @label="Go" or @label="go"]');
  }

  async waitForOpen(): Promise<void> {
    try {
      await this.email.waitForDisplayed({ timeout: timeoutMs.uiNavigation });
    } catch (error) {
      if ((await browser.queryAppState(appId)) !== applicationState.runningInForeground) {
        throw new Error(`${appId} exited after tapping Login, before the email form opened.`, {
          cause: error,
        });
      }
      throw error;
    }
  }

  async signIn(email: string, password: string): Promise<void> {
    await this.waitForOpen();
    await enterIosText(await this.email, email);
    await this.password.click();
    await this.password.setValue(password);
    const goUnavailable = 'The password keyboard did not expose Go.';
    const goDisplayed = await this.keyboardGo
      .waitForDisplayed({ timeout: timeoutMs.uiControl, timeoutMsg: goUnavailable })
      .catch((error: unknown) => {
        if (!(error instanceof Error) || error.message !== goUnavailable) throw error;
        return false;
      });
    if (goDisplayed) {
      console.log('Native login: tapping Go on the keyboard.');
      await this.keyboardGo.click();
      return;
    }
    const canTapLogin = async () =>
      (await this.submit.getAttribute('hittable')) === 'true' && (await this.submit.isEnabled());
    for (let swipe = 0; swipe < 3 && !(await canTapLogin()); swipe += 1) {
      const form = await this.form;
      await browser.execute('mobile: swipe', { direction: 'up', elementId: form.elementId });
    }
    await browser.waitUntil(canTapLogin, {
      timeout: timeoutMs.uiControl,
      timeoutMsg: 'The native Login button did not become tappable.',
    });
    console.log('Native login: tapping the Login button.');
    await this.submit.click();
  }
}

export const iosLoginPage = new IosLoginPage();
