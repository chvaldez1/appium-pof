const { resolve } = require('node:path');
const { require: loadTypeScript } = require('tsx/cjs/api');

/** @type {typeof import('../config/environments.ts')} */
const { appEnvironment } = loadTypeScript('../config/environments.ts', __filename);
/** @type {typeof import('../config/local-env.ts')} */
const { requiredSetting } = loadTypeScript('../config/local-env.ts', __filename);
/** @type {typeof import('../config/test-settings.ts')} */
const { iosAppPath } = loadTypeScript('../config/test-settings.ts', __filename);
/** @type {typeof import('../config/ios-app-build.ts')} */
const { verifyIosAppBuild } = loadTypeScript('../config/ios-app-build.ts', __filename);

const udid = requiredSetting('IOS_UDID', 'Detox on iOS');
const binaryPath = resolve(__dirname, '..', iosAppPath);
verifyIosAppBuild({ udid, appPath: binaryPath });
verifyIosAppBuild({ udid });

/** @type {Detox.DetoxConfig} */
const config = {
  testRunner: { args: { $0: 'jest', config: 'jest.config.cjs' } },
  apps: { showpass: { type: 'ios.app', binaryPath } },
  devices: { iphone: { type: 'ios.simulator', device: { id: udid } } },
  configurations: { [`ios.${appEnvironment}`]: { app: 'showpass', device: 'iphone' } },
  behavior: { init: { exposeGlobals: false, reinstallApp: false } },
  logger: { level: 'fatal' },
  artifacts: {
    rootDir: resolve(__dirname, '../artifacts/detox', appEnvironment),
    plugins: { log: 'none', screenshot: 'none', video: 'none', uiHierarchy: 'disabled' },
  },
};

module.exports = config;
