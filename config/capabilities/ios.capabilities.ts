import { existsSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { requiredSetting } from '@config/local-env.ts';
import { appId, iosAppPath, target, appiumCommandTimeoutSeconds, timeoutMs } from '@config/test-settings.ts';
import { expectedIosAppBuild, verifyIosAppBuild } from '@config/ios-app-build.ts';

export function createIosCapabilities(): WebdriverIO.Capabilities {
  const udid = requiredSetting('IOS_UDID', target);
  console.log(`Selected iOS device: ${udid}.`);
  const app = process.env.REUSE_INSTALLED_APP === '1' ? undefined : resolve(iosAppPath);
  if (app && (!existsSync(app) || extname(app) !== '.app')) {
    throw new Error(`Provide an iOS simulator .app at ${app}.`);
  }
  if (appId !== expectedIosAppBuild.bundleId) {
    throw new Error(`APP_ID does not match the selected iOS build (${expectedIosAppBuild.bundleId}).`);
  }
  const build = verifyIosAppBuild({ udid, appPath: app });
  console.log(`iOS app verified: ${build.displayName ?? build.bundleId} ${build.version} (${build.build}).`);
  return {
    platformName: 'iOS',
    'appium:automationName': 'XCUITest',
    'appium:udid': udid,
    'appium:newCommandTimeout': appiumCommandTimeoutSeconds,
    'appium:wdaLaunchTimeout': timeoutMs.wdaLaunch,
    ...(app ? { 'appium:app': app, 'appium:enforceAppInstall': true } : {}),
    'appium:bundleId': appId,
    'appium:noReset': process.env.RESET_APP !== '1',
    'appium:fullReset': false,
    'appium:autoWebview': false,
    'appium:forceAppLaunch': true,
    // WKWebView's inspector may report a bundle ID different from the app ID.
    'appium:additionalWebviewBundleIds': ['*'],
  };
}
