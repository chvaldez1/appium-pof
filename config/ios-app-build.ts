import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { iosBuild, timeoutMs } from '@config/test-settings.ts';

export type IosAppBuild = { bundleId: string; version: string; build: string; displayName?: string };

export const expectedIosAppBuild: IosAppBuild = iosBuild;

export function assertIosAppBuild(actual: IosAppBuild): void {
  const expected = expectedIosAppBuild;
  if (
    actual.bundleId !== expected.bundleId ||
    actual.version !== expected.version ||
    actual.build !== expected.build ||
    (expected.displayName && actual.displayName && actual.displayName !== expected.displayName)
  ) {
    throw new Error(
      `iOS build mismatch: expected ${expected.version} (${expected.build}) ${expected.bundleId}${expected.displayName ? ` [${expected.displayName}]` : ''}, found ${actual.version} (${actual.build}) ${actual.bundleId}${actual.displayName ? ` [${actual.displayName}]` : ''}. Use the matching build before running tests.`,
    );
  }
}

function plistValue(plist: string, key: string): string {
  return execFileSync('/usr/libexec/PlistBuddy', ['-c', `Print :${key}`, plist], {
    encoding: 'utf8',
    timeout: timeoutMs.uiControl,
  }).trim();
}

export function appBuildAtPath(appPath: string): IosAppBuild {
  const plist = resolve(appPath, 'Info.plist');
  return {
    bundleId: plistValue(plist, 'CFBundleIdentifier'),
    version: plistValue(plist, 'CFBundleShortVersionString'),
    build: plistValue(plist, 'CFBundleVersion'),
    ...(expectedIosAppBuild.displayName ? { displayName: plistValue(plist, 'CFBundleDisplayName') } : {}),
  };
}

export function installedIosAppBuild(udid: string): IosAppBuild {
  const inventory = JSON.parse(
    execFileSync('xcrun', ['simctl', 'list', 'devices', '--json'], {
      encoding: 'utf8',
      timeout: timeoutMs.simulatorCommand,
    }),
  ) as { devices: Record<string, { udid: string; state: string; isAvailable: boolean }[]> };
  const simulator = Object.values(inventory.devices)
    .flat()
    .find((device) => device.udid === udid);
  if (simulator) {
    if (!simulator.isAvailable) throw new Error(`Simulator ${udid} is unavailable in the selected Xcode.`);
    if (simulator.state !== 'Booted') {
      execFileSync('xcrun', ['simctl', 'boot', udid], { timeout: timeoutMs.simulatorCommand });
    }
    execFileSync('xcrun', ['simctl', 'bootstatus', udid, '-b'], { timeout: timeoutMs.simulatorCommand });
    let appPath: string;
    try {
      appPath = execFileSync(
        'xcrun',
        ['simctl', 'get_app_container', udid, expectedIosAppBuild.bundleId, 'app'],
        {
          encoding: 'utf8',
          timeout: timeoutMs.simulatorCommand,
          stdio: ['ignore', 'pipe', 'pipe'],
        },
      ).trim();
    } catch {
      throw new Error(`${expectedIosAppBuild.bundleId} is not installed on simulator ${udid}.`);
    }
    return appBuildAtPath(appPath);
  }
  const temp = mkdtempSync(join(tmpdir(), 'showpass-ios-build-'));
  const resultFile = join(temp, 'apps.json');
  try {
    try {
      execFileSync(
        'xcrun',
        [
          'devicectl',
          'device',
          'info',
          'apps',
          '--device',
          udid,
          '--bundle-id',
          expectedIosAppBuild.bundleId,
          '--json-output',
          resultFile,
        ],
        { encoding: 'utf8', timeout: timeoutMs.simulatorCommand, stdio: ['ignore', 'pipe', 'pipe'] },
      );
    } catch (error) {
      throw new Error(`Could not inspect iPhone ${udid}. Connect, unlock, and trust the device in Xcode.`, {
        cause: error,
      });
    }
    const parsed = JSON.parse(readFileSync(resultFile, 'utf8')) as {
      result?: { apps?: { bundleIdentifier: string; version: string; bundleVersion: string }[] };
    };
    const app = parsed.result?.apps?.find((item) => item.bundleIdentifier === expectedIosAppBuild.bundleId);
    if (!app) throw new Error(`${expectedIosAppBuild.bundleId} is not installed on ${udid}.`);
    return { bundleId: app.bundleIdentifier, version: app.version, build: app.bundleVersion };
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

export function verifyIosAppBuild({ udid, appPath }: { udid: string; appPath?: string }): IosAppBuild {
  const actual = appPath ? appBuildAtPath(appPath) : installedIosAppBuild(udid);
  assertIosAppBuild(actual);
  return actual;
}
