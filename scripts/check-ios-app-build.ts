import { resolve } from 'node:path';
import { verifyIosAppBuild } from '@config/ios-app-build.ts';
import { iosAppPath } from '@config/test-settings.ts';

const installed = process.argv.includes('--installed');
const udid = process.env.IOS_UDID ?? '';
if (installed && !udid) throw new Error('Set IOS_UDID to the connected iPhone or simulator identifier.');
const build = verifyIosAppBuild({ udid, appPath: installed ? undefined : resolve(iosAppPath) });
console.log(
  `${build.displayName ?? build.bundleId} ${build.version} (${build.build}) matches config/app-build.json.`,
);
