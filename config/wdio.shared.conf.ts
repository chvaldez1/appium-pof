import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { target, baseURL, timeoutMs } from '@config/test-settings.ts';
import { projectRoot } from '@config/project-paths.ts';
import { e2eSpecs } from '@config/specs.ts';
import { createSessionHooks } from '@setup/session-hooks.ts';

const purchaseRun = process.env.PURCHASE_RUN === '1';
const organizerNavigationRun = process.env.ORGANIZER_NAVIGATION_RUN === '1';
if (process.platform !== 'darwin') {
  throw new Error(`${target} requires macOS on the Appium host.`);
}

export function createSharedConfig(capabilities: WebdriverIO.Capabilities): WebdriverIO.Config {
  const output = resolve(
    process.env.APPIUM_SESSION_ARTIFACT_DIR ?? process.env.APPIUM_ARTIFACT_DIR ?? `artifacts/${target}`,
  );
  for (const folder of ['appium', 'wdio', 'junit']) {
    mkdirSync(resolve(output, folder), { recursive: true });
  }
  const serverArgs = {
    address: '127.0.0.1',
    useDrivers: 'xcuitest',
    // The service detects readiness from Appium's INFO listener message.
    logLevel: 'info',
    config: './config/appium-sensitive.json',
  };
  return {
    runner: 'local',
    rootDir: projectRoot,
    tsConfigPath: resolve(projectRoot, 'tsconfig.json'),
    hostname: '127.0.0.1',
    port: 4723,
    path: '/',
    maxInstances: 1,
    specs: [e2eSpecs.qaSignIn],
    exclude: [resolve(projectRoot, 'appium/tests/unit/**')],
    capabilities: [capabilities],
    baseUrl: baseURL,
    logLevel: 'silent',
    outputDir: resolve(output, 'wdio'),
    waitforTimeout: timeoutMs.uiNavigation,
    connectionRetryTimeout: timeoutMs.connectionRetry,
    connectionRetryCount: 0,
    framework: 'mocha',
    mochaOpts: { ui: 'bdd', timeout: purchaseRun ? timeoutMs.mochaPurchase : timeoutMs.mochaSmoke },
    services:
      process.env.APPIUM_SERVER === 'external'
        ? []
        : [
            [
              'appium',
              {
                logPath: resolve(output, 'appium'),
                appiumStartTimeout: timeoutMs.appiumStart,
                args: serverArgs,
              },
            ],
          ],
    reporters: [
      'spec',
      [
        'junit',
        {
          outputDir: resolve(output, 'junit'),
          outputFileFormat: ({ cid }) => `${target}-${cid}.xml`,
        },
      ],
    ],
    ...createSessionHooks({ target, output, deferSystemPrompts: organizerNavigationRun }),
  };
}
